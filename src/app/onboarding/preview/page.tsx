'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Wordmark } from '@/components/brand/Wordmark';
import { Button } from '@/components/ui/Button';

export default function PreviewPage() {
  const router = useRouter();
  const [slug, setSlug] = useState('');

  useEffect(() => {
    const stored = sessionStorage.getItem('mesa_onboarding');
    if (stored) {
      const data = JSON.parse(stored);
      setSlug(data.slug || '');
    }
  }, []);

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 py-12">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
        className="text-center max-w-md"
      >
        <Wordmark size="md" className="mb-8" />

        <h1 className="font-display font-normal text-3xl tracking-display text-bone mb-4">
          Try your own quiz.
        </h1>

        <p className="font-body text-bone-soft mb-8">
          Experience what your diners will see. Take the quiz on your own menu.
        </p>

        {slug ? (
          <div className="space-y-4">
            <a href={`/r/${slug}`}>
              <Button size="lg" className="w-full">
                Take the quiz
              </Button>
            </a>
            <p className="font-body text-sm text-bone-mid">
              Looks right? You are live.
            </p>
          </div>
        ) : (
          <p className="font-body text-bone-mid">
            No restaurant found. Please start onboarding again.
          </p>
        )}
      </motion.div>
    </div>
  );
}
