"use client"; // Necesario para la interactividad del formulario y el modal

import React, { useRef, useState } from "react";
import { FORM_TOKEN_FIELD, HONEYPOT_FIELD } from "@/lib/contact-antispam";
import { useContactFormToken } from "@/lib/use-contact-form-token";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

// Etiqueta visible de forma permanente arriba de cada campo
const visibleLabelClass =
  "block text-sm font-medium text-[var(--color-primary)] mb-1";

/**
 * Componente del Formulario con Lógica de Validación
 * Maneja su propio estado para los campos y los errores.
 */
const ContactForm = ({ onSuccess }: { onSuccess: () => void }) => {
  // Estado para los valores de los inputs
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
    privacyAccepted: false,
  });

  // Estado para los mensajes de error
  const [errors, setErrors] = useState({
    name: "",
    email: "",
    phone: "",
    message: "",
    privacyAccepted: "",
  });

  // Anti-spam: token firmado por el servidor y campo trampa.
  const { getToken } = useContactFormToken();
  const honeypotRef = useRef<HTMLInputElement>(null);

  // Estado para el proceso de envío
  const [status, setStatus] = useState("idle"); // 'idle' | 'sending' | 'success' | 'error'

  // Función para validar los campos del formulario
  const validate = () => {
    const newErrors = {
      name: "",
      email: "",
      phone: "",
      message: "",
      privacyAccepted: "",
    };
    let isValid = true;

    if (!formData.name.trim()) {
      newErrors.name = "Por favor, introduce tu nombre completo.";
      isValid = false;
    }
    if (!formData.email.trim()) {
      newErrors.email = "El correo electrónico es obligatorio.";
      isValid = false;
    }
    // Opcional: validación de formato de email
    else if (!/\S+@\S+\.\S+/.test(formData.email)) {
      newErrors.email = "El formato del correo no es válido.";
      isValid = false;
    }
    if (formData.phone.trim() && !/^[0-9+()\-\s]{7,15}$/.test(formData.phone.trim())) {
      newErrors.phone = "Ingresa un teléfono válido (7 a 15 dígitos).";
      isValid = false;
    }
    if (!formData.message.trim()) {
      newErrors.message = "No olvides escribir tu mensaje.";
      isValid = false;
    }
    if (!formData.privacyAccepted) {
      newErrors.privacyAccepted =
        "Debes aceptar el Aviso de Privacidad para enviar tu mensaje.";
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  // Maneja los cambios en los inputs
  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { id, value } = e.target;
    setFormData((prev) => ({ ...prev, [id]: value }));
  };

  // Maneja el envío del formulario de forma real
  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (validate()) {
      setStatus("sending");
      // console.log("Formulario válido, enviando al backend...", formData);

      try {
        // 0. Token firmado por el servidor (anti-spam)
        const formToken = await getToken();

        // 1. Enviamos una solicitud POST a nuestra API Route
        const response = await fetch("/api/contact", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          // 2. Convertimos los datos del formulario a formato JSON
          body: JSON.stringify({
            ...formData,
            [HONEYPOT_FIELD]: honeypotRef.current?.value ?? "",
            [FORM_TOKEN_FIELD]: formToken,
          }),
        });

        // 3. Si el servidor responde con un error, lo manejamos
        if (!response.ok) {
          // Obtenemos el mensaje de error del backend si existe
          const errorData = await response.json();
          throw new Error(
            errorData.message || "Algo salió mal en el servidor."
          );
        }

        // 4. Si todo sale bien
        console.log("Formulario enviado y procesado con éxito por el backend.");
        setStatus("success"); // Se muestra la confirmación; el usuario cierra el modal
      } catch (error) {
        // 5. Si hay un error de red o del servidor, lo mostramos
        console.error("Error al enviar el formulario:", error);
        setStatus("error");
        // Aquí podrías mostrar un mensaje de error al usuario en la UI
      }
    } else {
      console.error("La validación del formulario falló.", errors);
    }
  };

  // Confirmación visible tras el envío exitoso
  if (status === "success") {
    return (
      <div role="status" className="py-6 text-center space-y-4">
        <p className="text-2xl font-bold text-[#003F5F]">¡Mensaje enviado!</p>
        <p className="text-[#6E7073]">
          Gracias por escribirnos. Un asesor se comunicará contigo a la
          brevedad.
        </p>
        <Button
          type="button"
          onClick={onSuccess}
          className="bg-[#8B0E04] hover:bg-[#6F0B03] text-white font-bold">
          Cerrar
        </Button>
      </div>
    );
  }

  return (
    // 'noValidate' deshabilita los popups de validación del navegador
    <form onSubmit={handleSubmit} className="space-y-4 relative" noValidate>
      {/* Campo trampa anti-bots: invisible para personas y lectores de pantalla */}
      <div
        aria-hidden="true"
        style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}>
        <label htmlFor="modal-hp">No llenes este campo</label>
        <input
          ref={honeypotRef}
          id="modal-hp"
          name={HONEYPOT_FIELD}
          type="text"
          tabIndex={-1}
          autoComplete="off"
          defaultValue=""
        />
      </div>
      <div>
        <label htmlFor="name" className={visibleLabelClass}>
          Nombre completo
        </label>
        <Input
          id="name"
          placeholder="Ej. Ana López"
          value={formData.name}
          onChange={handleChange}
          aria-invalid={!!errors.name}
        />
        {/* Muestra el mensaje de error personalizado si existe */}
        {errors.name && (
          <p className="text-red-600 text-sm mt-1">{errors.name}</p>
        )}
      </div>
      <div>
        <label htmlFor="email" className={visibleLabelClass}>
          Correo electrónico
        </label>
        <Input
          id="email"
          type="email"
          placeholder="tucorreo@ejemplo.com"
          value={formData.email}
          onChange={handleChange}
          aria-invalid={!!errors.email}
        />
        {errors.email && (
          <p className="text-red-600 text-sm mt-1">{errors.email}</p>
        )}
      </div>
      <div>
        <label htmlFor="phone" className={visibleLabelClass}>
          Teléfono (opcional)
        </label>
        <Input
          id="phone"
          type="tel"
          placeholder="10 dígitos"
          value={formData.phone}
          onChange={handleChange}
          aria-invalid={!!errors.phone}
        />
        {errors.phone && (
          <p className="text-red-600 text-sm mt-1">{errors.phone}</p>
        )}
      </div>
      <div>
        <label htmlFor="message" className={visibleLabelClass}>
          Mensaje
        </label>
        <Textarea
          id="message"
          placeholder="¿En qué podemos ayudarte?"
          value={formData.message}
          onChange={handleChange}
          rows={5}
          aria-invalid={!!errors.message}
        />
        {errors.message && (
          <p className="text-red-600 text-sm mt-1">{errors.message}</p>
        )}
      </div>
      <div>
        <label
          htmlFor="privacyAccepted"
          className="flex items-start gap-2 text-sm text-[#6E7073]">
          <input
            id="privacyAccepted"
            type="checkbox"
            checked={formData.privacyAccepted}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                privacyAccepted: e.target.checked,
              }))
            }
            aria-invalid={!!errors.privacyAccepted}
            className="mt-1 h-4 w-4 accent-[#8B0E04]"
          />
          <span>
            He leído y acepto el{" "}
            <a
              href="/legal/aviso-de-privacidad"
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-[#003F5F]">
              Aviso de Privacidad
            </a>
            .
          </span>
        </label>
        {errors.privacyAccepted && (
          <p className="text-red-600 text-sm mt-1">{errors.privacyAccepted}</p>
        )}
      </div>
      {status === "error" && (
        <p role="alert" className="text-sm text-[#8B0E04]">
          No pudimos enviar tu mensaje. Por favor, inténtalo de nuevo en unos
          minutos.
        </p>
      )}
      <Button
        type="submit"
        disabled={status === "sending" || !formData.privacyAccepted}
        className="w-full bg-[var(--color-dark-red)] hover:bg-[var(--color-dark-red-hover)]/90 text-white font-bold">
        {status === "sending" ? "Enviando..." : "Enviar Mensaje"}
      </Button>
    </form>
  );
};

/**
 * Componente que actúa como el disparador del Modal (el botón).
 * Se exporta para poder usarlo en PreContactCTASection.tsx
 */
export const ContactModalTrigger = () => {
  return (
    <DialogTrigger asChild>
      <Button
        size="lg"
        className=" bg-[var(--color-dark-red)] hover:bg-[var(--color-dark-red-hover)]/90 text-white font-bold text-lg px-8 py-6">
        Contacta a un asesor
      </Button>
    </DialogTrigger>
  );
};

/**
 * Componente principal que une el Modal y el Formulario.
 * Recibe 'children', que será el botón disparador (ContactModalTrigger)
 * envuelto en la sección visible de la página (PreContactCTASection).
 */
export const ContactModal = ({ children }: { children: React.ReactNode }) => {
  const [isOpen, setIsOpen] = useState(false);

  const handleSuccess = () => {
    // Cierra el modal después de un envío exitoso
    setTimeout(() => {
      setIsOpen(false);
    }, 500);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {children} {/* Aquí se renderizará el componente que contiene el botón */}
      <DialogContent className="sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="text-2xl font-bold text-[var(--color-primary-blue)]">
            Contacta a un Experto
          </DialogTitle>
          <DialogDescription className="pt-2">
            Completa tus datos y un miembro de nuestro equipo se comunicará
            contigo a la brevedad.
          </DialogDescription>
        </DialogHeader>
        <div className="py-4">
          <ContactForm onSuccess={handleSuccess} />
        </div>
      </DialogContent>
    </Dialog>
  );
};
