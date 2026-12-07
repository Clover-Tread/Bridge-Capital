// src/lib/contact-antispam.ts
// Utilidades compartidas entre los formularios y la API de contacto.

/** Nombre del campo trampa (honeypot). Los humanos no lo ven; los bots lo llenan. */
export const HONEYPOT_FIELD = "website";

/** Tiempo mínimo (ms) entre que se carga el formulario y se envía. */
export const MIN_FILL_TIME_MS = 3000;

/** Tiempo máximo (ms) que se acepta un formulario abierto (24 h). */
export const MAX_FILL_TIME_MS = 24 * 60 * 60 * 1000;

/** Escapa texto para insertarlo de forma segura en el HTML del correo. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
