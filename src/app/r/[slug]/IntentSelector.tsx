'use client';

import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Wine, UtensilsCrossed, Sparkles } from 'lucide-react';

interface IntentSelectorProps {
  slug: string;
  restaurantId: string;
}

const intents = [
  { value: 'drinks', label: 'Drinks', icon: Wine },
  { value: 'dinner', label: 'Dinner', icon: UtensilsCrossed },
  { value: 'both', label: 'Both', icon: Sparkles },
];

export function IntentSelector({ slug, restaurantId }: IntentSelectorProps) {
  const router = useRouter();

  function handleSelect(intent: string) {
    const params = new URLSearchParams({
      intent,
      rid: restaurantId,
    });
    router.push(`/r/${slug}/quiz?${params.toString()}`);
  }

  return (
    <div className="space-y-3 w-full max-w-sm mx-auto">
      <p className="font-display text-xl tracking-display text-bone mb-6">
        What are we doing today?
      </p>

      {intents.map((intent, i) => (
        <motion.button
          key={intent.value}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.6,
            delay: 0.3 + i * 0.1,
            ease: [0.2, 0.8, 0.2, 1],
          }}
          onClick={() => handleSelect(intent.value)}
          className="w-full min-h-[56px] px-6 py-4 rounded-xl border border-line-strong text-left font-body text-base text-bone-soft hover:border-terracotta hover:text-bone transition-all duration-250 flex items-center gap-3"
        >
          <intent.icon className="w-5 h-5 text-terracotta" strokeWidth={1.5} />
          {intent.label}
        </motion.button>
      ))}
    </div>
  );
}
