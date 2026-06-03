import 'server-only';

import { NextResponse } from 'next/server';
import { devErrorSpread } from '@/lib/security';

/** Fallo rápido si Nest no está activo (evita bloquear la UI del front). */
const DEFAULT_TIMEOUT_MS = 5_000;

export function headersFromClientRequest(req?: Request): HeadersInit {
  const out: Record<string, string> = {
    accept: 'application/json',
  };
  if (!req) return out;
  const auth = req.headers.get('authorization');
  if (auth) out.Authorization = auth;
  return out;
}

export async function fetchBackend(
  target: string,
  init: RequestInit & { req?: Request } = {}
): Promise<Response> {
  const { req, headers: initHeaders, signal, ...rest } = init;
  const headers = {
    ...headersFromClientRequest(req),
    ...(initHeaders as Record<string, string> | undefined),
  };
  return fetch(target, {
    ...rest,
    headers,
    cache: 'no-store',
    signal: signal ?? AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
  });
}

/** GET con reintentos por URL y reenvío de Authorization del navegador. */
export async function proxyGetJson(
  req: Request,
  targets: string[],
  fallbackMessage: string
): Promise<NextResponse> {
  let lastStatus = 502;
  let lastBody: unknown = { message: fallbackMessage };

  for (const target of targets) {
    try {
      const res = await fetchBackend(target, { method: 'GET', req });
      const contentType = res.headers.get('content-type') || '';
      const body = contentType.includes('application/json')
        ? await res.json()
        : { message: await res.text() };

      if (res.status !== 404 || target === targets[targets.length - 1]) {
        return NextResponse.json(body, { status: res.status });
      }

      lastStatus = res.status;
      lastBody = body;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: fallbackMessage,
        ...devErrorSpread(err),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}

/** POST con reintentos por URL y reenvío de Authorization del navegador. */
export async function proxyPostJson(
  req: Request,
  targets: string[],
  body: unknown,
  fallbackMessage: string
): Promise<NextResponse> {
  let lastStatus = 502;
  let lastBody: unknown = { message: fallbackMessage };

  for (const target of targets) {
    try {
      const res = await fetchBackend(target, {
        method: 'POST',
        req,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const contentType = res.headers.get('content-type') || '';
      const parsed = contentType.includes('application/json')
        ? await res.json()
        : { message: await res.text() };

      if (res.status !== 404 || target === targets[targets.length - 1]) {
        return NextResponse.json(parsed, { status: res.status });
      }

      lastStatus = res.status;
      lastBody = parsed;
    } catch (err) {
      lastStatus = 502;
      lastBody = {
        message: fallbackMessage,
        ...devErrorSpread(err),
      };
    }
  }

  return NextResponse.json(lastBody, { status: lastStatus });
}
