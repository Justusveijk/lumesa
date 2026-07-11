'use client';

import { useState } from 'react';
import { toast } from 'sonner';

// v6 pilot form: pill input + solid ink pill button, with a chip-style
// confirmation on success.
export function PilotForm() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      const res = await fetch('/api/pilot-application', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
      };
      if (res.ok && data.success) setDone(true);
      else toast.error(data.error ?? 'Something went wrong. Please try again.');
    } catch {
      toast.error('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div
        className="pilot-form"
        style={{ marginTop: 28 }}
        role="status"
        aria-live="polite"
      >
        <span
          className="inline-flex items-center gap-2.5 rounded-full border border-line bg-cream px-5 py-3"
          style={{ boxShadow: 'var(--shadow-float)' }}
        >
          <span className="h-2 w-2 rounded-full bg-terracotta" aria-hidden />
          <span className="text-[15px]" style={{ color: 'var(--bone)' }}>
            You are on the list. We will be in touch.
          </span>
        </span>
      </div>
    );
  }

  return (
    <form className="pilot-form" onSubmit={handleSubmit}>
      <input
        type="email"
        name="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@yourrestaurant.nl"
        aria-label="Your email address"
        autoComplete="email"
        required
      />
      <button className="btn btn-primary" type="submit" disabled={loading}>
        {loading ? 'Sending…' : 'Apply for the pilot'}
      </button>
    </form>
  );
}
