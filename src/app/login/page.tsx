'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { Wordmark } from '@/components/brand/Wordmark';
import { Button } from '@/components/ui/Button';
import { Surface } from '@/components/brand/Surface';
import { Chip } from '@/components/brand/Chip';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';

function LoginForm() {
  const searchParams = useSearchParams();
  const next = searchParams.get('next') || '/dashboard';
  const linkError = searchParams.get('error') === 'link';

  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const supabase = createClient();
    const redirect = new URL('/auth/callback', window.location.origin);
    redirect.searchParams.set('next', next);

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirect.toString() },
    });

    if (error) {
      toast.error('Could not send the link. Please try again.');
    } else {
      setSent(true);
    }
    setLoading(false);
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
      className="w-full max-w-sm"
    >
      <div className="mb-8 text-center">
        <Link href="/" className="inline-block">
          <Wordmark size="md" />
        </Link>
      </div>

      <Surface className="p-8">
        {sent ? (
          <div className="text-center">
            <h1 className="mb-5 font-display text-3xl tracking-display text-bone">
              Check your <span className="italic text-terracotta">inbox</span>.
            </h1>
            <div className="flex justify-center">
              <Chip>
                Link sent · check your inbox
              </Chip>
            </div>
            <p className="mt-5 font-body text-sm text-bone-soft">
              We sent it to {email}. Open it on this device to sign in.
            </p>
          </div>
        ) : (
          <>
            <h1 className="font-display text-3xl tracking-display text-bone">
              Sign in to <span className="italic text-terracotta">MESAi</span>.
            </h1>
            <p className="mb-7 mt-2 font-mono text-[11px] uppercase tracking-eyebrow text-bone-mid">
              No password. We send you a link.
            </p>

            {linkError && (
              <p className="mb-4 font-body text-sm text-terracotta-deep">
                That link expired or was already used. Request a fresh one.
              </p>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                placeholder="you@yourrestaurant.nl"
                aria-label="Email address"
                className="w-full rounded-full border border-line bg-cream px-5 py-3 font-body text-bone placeholder:text-bone-mid/60 focus:border-terracotta"
              />
              <Button type="submit" size="lg" className="w-full" disabled={loading}>
                {loading ? 'Sending…' : 'Send me a link'}
              </Button>
            </form>
          </>
        )}
      </Surface>
    </motion.div>
  );
}

export default function LoginPage() {
  return (
    <div className="min-h-dvh flex items-center justify-center px-6">
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </div>
  );
}
