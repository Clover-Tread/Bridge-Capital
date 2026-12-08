// src/lib/contact-antispam.ts
// Utilidades compartidas entre los formularios y la API de contacto.
// Este archivo se importa también desde el navegador: no pongas secretos aquí.

/**
 * Nombre del campo trampa (honeypot). Los humanos no lo ven; los bots lo llenan.
 * Usa un nombre sin significado: los navegadores autocompletan campos llamados
 * "website", "url", "company", etc., y eso haría que se descarten envíos reales.
 */
export const HONEYPOT_FIELD = "bc_hp_field";

/** Campo con el token firmado por el servidor (marca de tiempo + firma HMAC). */
export const FORM_TOKEN_FIELD = "formToken";

/** Endpoint que entrega un token nuevo al abrir el formulario. */
export const FORM_TOKEN_ENDPOINT = "/api/contact/token";

/** Tiempo mínimo (ms) entre que se carga el formulario y se envía. */
export const MIN_FILL_TIME_MS = 3000;

/** Tiempo máximo (ms) que se acepta un formulario abierto (2 h). */
export const MAX_FILL_TIME_MS = 2 * 60 * 60 * 1000;

/** Escapa texto para insertarlo de forma segura en el HTML del correo. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
