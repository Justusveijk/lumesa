import { Resend } from 'resend';

// Server-only. RESEND_API_KEY never leaves the server (spec §3).
// numinalabs.app is a verified sending domain; send from justus@numinalabs.app
// (not the resend.dev sandbox) per spec §0.
const FROM = 'MESA <justus@numinalabs.app>';
export const OPS_INBOX = 'justus@numinalabs.app';

let _resend: Resend | null = null;
function client(): Resend {
  if (!_resend) _resend = new Resend(process.env.RESEND_API_KEY);
  return _resend;
}

export async function sendEmail(opts: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ ok: boolean }> {
  try {
    await client().emails.send({
      from: FROM,
      to: opts.to,
      subject: opts.subject,
      text: opts.text,
    });
    return { ok: true };
  } catch (err) {
    // Never let a mail failure break the user's flow; log and continue.
    console.error('Resend send failed:', err);
    return { ok: false };
  }
}
