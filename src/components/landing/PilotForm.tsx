'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';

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

      if (res.ok && data.success) {
        setDone(true);
      } else {
        toast.error(data.error ?? 'Something went wrong. Please try again.');
      }
    } catch {
      toast.error('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="border-t border-line pt-8 text-center">
        <p className="font-display text-2xl italic tracking-display text-terracotta">
          You are on the list.
        </p>
        <p className="mt-3 font-body text-bone-soft">
          We will be in touch as pilot places open in Amsterdam.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
      <label htmlFor="pilot-email" className="sr-only">
        Email address
      </label>
      <input
        id="pilot-email"
        name="email"
        type="email"
        required
        autoComplete="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="you@restaurant.com"
        className="w-full flex-1 rounded-full border border-line bg-cream-light px-5 py-3 font-body text-bone placeholder:text-bone-mid/60 focus:border-line-strong focus:outline-none"
      />
      <Button type="submit" size="md" disabled={loading} className="shrink-0">
        {loading ? 'Sending' : 'Request a place'}
      </Button>
    </form>
  );
}
