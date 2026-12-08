// src/app/api/contact/token/route.ts
// Entrega un token firmado cuando se abre un formulario de contacto.
import { NextResponse } from "next/server";
import { createFormToken } from "@/lib/contact-token";

export const dynamic = "force-dynamic";

export async function GET() {
  const token = createFormToken();
  if (!token) {
    console.error("[contacto] No se pudo firmar el token: falta CONTACT_FORM_SECRET y RESEND_API_KEY.");
    return NextResponse.json(
      { message: "Error de configuración del servidor." },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
  return NextResponse.json({ token }, { headers: { "Cache-Control": "no-store" } });
}
