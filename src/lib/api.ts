import { NextResponse } from 'next/server';

// Standard JSON error for route handlers. Always logs the full error server-side.
// In development the response also carries the underlying cause (message + code)
// so failures are diagnosable from the client toast; production stays generic.
export function jsonError(
  publicMessage: string,
  status: number,
  cause?: unknown,
  context?: string
) {
  if (cause) console.error(`[${context ?? 'api'}]`, cause);

  const isDev = process.env.NODE_ENV !== 'production';
  const detail = extractDetail(cause);

  return NextResponse.json(
    {
      error: isDev && detail ? `${publicMessage} — ${detail}` : publicMessage,
      ...(isDev && detail ? { detail } : {}),
    },
    { status }
  );
}

function extractDetail(cause: unknown): string | null {
  if (!cause) return null;
  const e = cause as { message?: string; code?: string; details?: string; hint?: string };
  const parts = [e.message, e.code && `code ${e.code}`, e.hint].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}
