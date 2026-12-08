// src/lib/contact-token.ts
// Token del formulario de contacto: el servidor firma el momento en que se abrió
// el formulario, así un bot no puede inventar un `startedAt` falso.
// Solo servidor: usa el secreto de firma. No lo importes desde componentes "use client".
import { createHmac, timingSafeEqual } from "node:crypto";
import { MAX_FILL_TIME_MS, MIN_FILL_TIME_MS } from "@/lib/contact-antispam";

function getSigningKey(): string | null {
  // CONTACT_FORM_SECRET es lo recomendado. Si aún no existe, se deriva una llave
  // de RESEND_API_KEY para no romper el formulario en producción mientras se configura.
  const base = process.env.CONTACT_FORM_SECRET || process.env.RESEND_API_KEY;
  if (!base) return null;
  return createHmac("sha256", base).update("bridge-capital:contact-form-token:v1").digest("hex");
}

function sign(payload: string, key: string): string {
  return createHmac("sha256", key).update(payload).digest("base64url");
}

/** Crea un token `<timestamp>.<firma>` con la hora actual del servidor. */
export function createFormToken(): string | null {
  const key = getSigningKey();
  if (!key) return null;
  const issuedAt = Date.now().toString();
  return `${issuedAt}.${sign(issuedAt, key)}`;
}

export type FormTokenCheck =
  | { ok: true; elapsedMs: number }
  | { ok: false; reason: string };

/** Verifica la firma y que el tiempo de llenado esté dentro del rango permitido. */
export function verifyFormToken(token: string | undefined): FormTokenCheck {
  if (!token) return { ok: false, reason: "token ausente" };

  const key = getSigningKey();
  if (!key) return { ok: false, reason: "sin llave de firma configurada" };

  const [issuedAt, signature, ...rest] = token.split(".");
  if (!issuedAt || !signature || rest.length > 0 || !/^\d{10,16}$/.test(issuedAt)) {
    return { ok: false, reason: "token con formato inválido" };
  }

  const expected = Buffer.from(sign(issuedAt, key));
  const received = Buffer.from(signature);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return { ok: false, reason: "firma inválida" };
  }

  const elapsedMs = Date.now() - Number(issuedAt);
  if (elapsedMs < MIN_FILL_TIME_MS) {
    return { ok: false, reason: `enviado muy rápido: ${elapsedMs} ms` };
  }
  if (elapsedMs > MAX_FILL_TIME_MS) {
    return { ok: false, reason: `token vencido: ${elapsedMs} ms` };
  }
  return { ok: true, elapsedMs };
}
