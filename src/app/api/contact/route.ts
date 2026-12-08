// src/app/api/contact/route.ts
import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import * as z from "zod";
import { checkBotId } from 'botid/server';
import {
  HONEYPOT_FIELD,
  FORM_TOKEN_FIELD,
  escapeHtml,
} from '@/lib/contact-antispam';
import { verifyFormToken } from '@/lib/contact-token';

// 1. Define el esquema de validación (debe coincidir con el del frontend)
const formSchema = z.object({
  name: z.string().min(1, "El nombre es requerido.").max(50, "El nombre es muy largo."),
  email: z.string().email("Correo electrónico inválido."),
  phone: z.string().max(15, "El teléfono es muy largo.").optional().or(z.literal('')), // Coincide con el frontend
  message: z.string().min(1, "El mensaje es requerido.").max(500, "El mensaje es muy largo."),
  // El Aviso de Privacidad debe aceptarse; se valida aquí además del frontend.
  privacyAccepted: z.literal(true, {
    errorMap: () => ({ message: "Debes aceptar el Aviso de Privacidad." }),
  }),
  // Anti-spam: campo trampa (debe venir vacío) y token firmado por el servidor
  // con el momento en que se abrió el formulario.
  [HONEYPOT_FIELD]: z.string().max(200).optional(),
  [FORM_TOKEN_FIELD]: z.string().max(200).optional(),
});

// Respuesta "exitosa" falsa para bots: no les damos pistas de que fueron detectados.
// El prefijo [contacto:descartado] permite filtrar estos casos en los logs de Vercel.
function fakeSuccess(reason: string) {
  console.warn(`[contacto:descartado] ${reason}`);
  return NextResponse.json({ message: '¡Mensaje enviado con éxito!' }, { status: 200 });
}

// 2. Inicializa Resend con tu API key desde las variables de entorno
const resendApiKey = process.env.RESEND_API_KEY;
if (!resendApiKey) {
  console.error("RESEND_API_KEY no está definida en las variables de entorno.");
  // En un caso real, podrías querer manejar esto de forma más robusta
}
const resend = new Resend(resendApiKey);

// 3. Define el email receptor y el remitente (idealmente desde variables de entorno)
const toEmail = process.env.TO_EMAIL;
const fromEmail = process.env.FROM_EMAIL;

if (!toEmail || !fromEmail) {
  console.error("COMPANY_CONTACT_EMAIL o RESEND_FROM_EMAIL no están definidos.");
}

export async function POST(request: Request) {
  // Verifica si las variables de entorno clave están cargadas
  if (!resendApiKey) {
    return NextResponse.json({ message: 'Error de configuración del servidor: RESEND_API_KEY faltante.' }, { status: 500 });
  }
  if (!toEmail || !fromEmail) {
    return NextResponse.json({ message: 'Error de configuración del servidor: Email de contacto o remitente faltante.' }, { status: 500 });
  }

  // 0. BotID: verifica que el envío venga de un navegador real que cargó el sitio.
  const { isBot } = await checkBotId();
  if (isBot) {
    console.warn('[contacto:bloqueado] BotID');
    return NextResponse.json({ message: 'No pudimos verificar tu solicitud.' }, { status: 403 });
  }

  try {
    const body = await request.json();

    // 4. Valida los datos del formulario usando Zod
    const validationResult = formSchema.safeParse(body);

    if (!validationResult.success) {
      console.error("Datos de formulario inválidos:", validationResult.error.flatten().fieldErrors);
      return NextResponse.json(
        { 
          message: 'Datos de formulario inválidos.', 
          errors: validationResult.error.flatten().fieldErrors 
        }, 
        { status: 400 }
      );
    }

    const data = validationResult.data;

    // 4.1 Honeypot: si el campo oculto trae algo, es un bot.
    if (data[HONEYPOT_FIELD]) {
      return fakeSuccess('honeypot');
    }

    // 4.2 Token firmado: valida la firma y el tiempo de llenado (entre 3 s y 2 h).
    const tokenCheck = verifyFormToken(data[FORM_TOKEN_FIELD]);
    if (!tokenCheck.ok) {
      return fakeSuccess(tokenCheck.reason);
    }

    // 4.3 Escapa todo lo que viene del usuario antes de meterlo al HTML del correo.
    const name = escapeHtml(data.name.trim());
    const email = data.email.trim();
    const safeEmail = escapeHtml(email);
    const phone = data.phone ? escapeHtml(data.phone.trim()) : '';
    const message = escapeHtml(data.message.trim());

    // 5. Prepara el contenido del email
    const subject = `Nuevo Mensaje de Contacto de: ${data.name.trim().replace(/[\r\n]+/g, ' ')}`;
    const emailHtmlContent = `
      <html>
        <body style="font-family: Arial, sans-serif; line-height: 1.6;">
          <h2 style="color: #003F5F;">Nuevo Mensaje de Contacto desde el Sitio Web</h2>
          <p><strong>Nombre:</strong> ${name}</p>
          <p><strong>Correo Electrónico:</strong> <a href="mailto:${safeEmail}">${safeEmail}</a></p>
          ${phone ? `<p><strong>Teléfono:</strong> ${phone}</p>` : ''}
          <p><strong>Aviso de Privacidad:</strong> aceptado por el usuario al enviar el formulario.</p>
          <hr style="border: 0; border-top: 1px solid #eee; margin: 20px 0;">
          <p><strong>Mensaje:</strong></p>
          <div style="padding: 10px; border: 1px solid #ddd; border-radius: 5px; background-color: #FFFFFF;">
            ${message.replace(/\n/g, '<br>')}
          </div>
          <p style="margin-top: 30px; font-size: 0.9em; color: #777;">
            Este mensaje fue enviado desde el formulario de contacto del sitio web de Bridge Capital.
          </p>
        </body>
      </html>
    `;

    // 6. Envía el email usando Resend
    const { data: sendData, error: sendError } = await resend.emails.send({
      from: fromEmail,       // Ej: 'Bridge Capital Web <contacto@tudominioverificado.com>'
      to: [toEmail],         // Ej: 'tuCorreoReceptor@tuempresa.com'
      subject: subject,
      html: emailHtmlContent,
      replyTo: email,        // Para que al responder, le respondas al usuario
    });

    if (sendError) {
      console.error('Error al enviar email con Resend:', sendError);
      return NextResponse.json({ message: 'Error al enviar el mensaje.' }, { status: 500 });
    }

    console.log('[contacto:enviado]', sendData?.id);
    return NextResponse.json({ message: '¡Mensaje enviado con éxito!' }, { status: 200 });

  } catch (error: unknown) {
    // El detalle se queda en los logs; al cliente no se le exponen errores internos.
    console.error('Error en la API Route /api/contact:', error);
    return NextResponse.json({ message: 'Error interno del servidor.' }, { status: 500 });
  }
}