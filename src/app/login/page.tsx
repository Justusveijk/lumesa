'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Wordmark } from '@/components/brand/Wordmark';
import { Button } from '@/components/ui/Button';
import { createClient } from '@/lib/supabase/client';
import { toast } from 'sonner';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/dashboard`,
      },
    });

    if (error) {
      toast.error('Could not send magic link. Try again.');
    } else {
      setSent(true);
    }
    setLoading(false);
  }

  return (
    <div className="min-h-dvh flex items-center justify-center px-6">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
        className="w-full max-w-sm text-center"
      >
        <Wordmark size="md" className="mb-8" />

        {sent ? (
          <div>
            <h1 className="font-display text-2xl tracking-display text-bone mb-3">
              Check your email.
            </h1>
            <p className="font-body text-bone-soft">
              We sent a magic link to <strong>{email}</strong>. Click it to sign in.
            </p>
          </div>
        ) : (
          <>
            <h1 className="font-display text-2xl tracking-display text-bone mb-8">
              Sign in to your dashboard.
            </h1>
            <form onSubmit={handleSubmit} className="space-y-4">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="your@email.com"
                className="w-full px-4 py-3 rounded-xl bg-cream-light border border-line font-body text-bone placeholder:text-bone-mid/50 focus:outline-none focus:border-terracotta transition-colors"
              />
              <Button type="submit" size="lg" className="w-full" disabled={loading}>
                {loading ? 'Sending...' : 'Send magic link'}
              </Button>
            </form>
          </>
        )}
      </motion.div>
    </div>
  );
}
