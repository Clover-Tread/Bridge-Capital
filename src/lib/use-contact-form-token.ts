"use client";
// src/lib/use-contact-form-token.ts
// Pide al servidor un token firmado al montar el formulario y lo renueva
// cuando hace falta (después de enviar, o si el formulario lleva mucho tiempo abierto).
import { useCallback, useEffect, useRef } from "react";
import {
  FORM_TOKEN_ENDPOINT,
  MAX_FILL_TIME_MS,
  MIN_FILL_TIME_MS,
} from "@/lib/contact-antispam";

// Renueva el token un poco antes de que venza en el servidor.
const REFRESH_MARGIN_MS = 5 * 60 * 1000;

type StoredToken = { value: string; fetchedAt: number };

async function fetchToken(): Promise<StoredToken> {
  const response = await fetch(FORM_TOKEN_ENDPOINT, { cache: "no-store" });
  if (!response.ok) throw new Error("No se pudo obtener el token del formulario.");
  const data: { token?: string } = await response.json();
  if (!data.token) throw new Error("Respuesta de token inválida.");
  return { value: data.token, fetchedAt: Date.now() };
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function useContactFormToken() {
  const tokenRef = useRef<StoredToken | null>(null);
  const pendingRef = useRef<Promise<StoredToken> | null>(null);

  const load = useCallback(() => {
    if (!pendingRef.current) {
      pendingRef.current = fetchToken()
        .then((token) => {
          tokenRef.current = token;
          return token;
        })
        .finally(() => {
          pendingRef.current = null;
        });
    }
    return pendingRef.current;
  }, []);

  useEffect(() => {
    load().catch(() => {
      // Se reintenta al enviar.
    });
  }, [load]);

  /**
   * Devuelve un token válido para enviar. Si hubo que pedir uno nuevo en este momento,
   * espera el tiempo mínimo de llenado para que el servidor no descarte un envío real.
   * Lanza un error si no se pudo obtener (el formulario debe mostrarlo al usuario).
   */
  const getToken = useCallback(async (): Promise<string> => {
    if (pendingRef.current) await pendingRef.current.catch(() => null);

    let token = tokenRef.current;
    const isStale = !token || Date.now() - token.fetchedAt > MAX_FILL_TIME_MS - REFRESH_MARGIN_MS;
    if (isStale) {
      token = await load();
    }

    const age = Date.now() - token!.fetchedAt;
    if (age < MIN_FILL_TIME_MS) {
      await wait(MIN_FILL_TIME_MS - age + 250);
    }
    return token!.value;
  }, [load]);

  /** Descarta el token usado y pide uno nuevo (llamar después de un envío exitoso). */
  const refresh = useCallback(() => {
    tokenRef.current = null;
    load().catch(() => {});
  }, [load]);

  return { getToken, refresh };
}
