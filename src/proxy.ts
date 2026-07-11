import type { NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/proxy';

// Next 16 renamed `middleware` to `proxy` (node_modules/next/dist/docs
// .../file-conventions/proxy.md). Same idea: runs before routes render.
export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  // Refresh sessions on app routes; skip static assets, images and the favicon.
  // Auth API callbacks (/api/auth/*) are excluded so cookie writes are not
  // intercepted; the gate itself is enforced inside updateSession.
  matcher: ['/dashboard/:path*', '/onboarding/:path*'],
};
