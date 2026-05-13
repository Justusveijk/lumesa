'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { RecommendationCard } from '@/components/quiz/RecommendationCard';
import { Button } from '@/components/ui/Button';
import { Wordmark } from '@/components/brand/Wordmark';
import type { Recommendation } from '@/types/db';
import { toast } from 'sonner';
import { HandHelping } from 'lucide-react';

export default function ResultsPage() {
  const [recommendations, setRecommendations] = useState<Recommendation[]>([]);
  const [restaurantId, setRestaurantId] = useState('');
  const [signalSent, setSignalSent] = useState(false);

  useEffect(() => {
    const stored = sessionStorage.getItem('mesa_recommendations');
    if (stored) {
      const data = JSON.parse(stored);
      setRecommendations(data.recommendations || []);
      setRestaurantId(data.restaurantId || '');
    }
  }, []);

  async function handleCallWaiter() {
    try {
      await fetch('/api/waiter-signal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restaurantId }),
      });
      setSignalSent(true);
      toast.success('Your waiter has been notified.');
    } catch {
      toast.error('Could not notify the waiter. Please wave.');
    }
  }

  if (recommendations.length === 0) {
    return (
      <div className="min-h-dvh flex items-center justify-center px-6">
        <div className="text-center">
          <Wordmark size="md" className="mb-6" />
          <p className="font-body text-bone-soft">No recommendations found. Please try again.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh px-6 py-12 pb-28">
      <div className="max-w-lg mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
          className="text-center mb-10"
        >
          <Wordmark size="sm" className="mb-6" />
          <h1 className="font-display font-normal text-3xl tracking-display text-bone">
            Your{' '}
            <span className="italic font-light text-terracotta">perfect</span>{' '}
            order.
          </h1>
        </motion.div>

        <div className="space-y-4">
          {recommendations.map((rec, i) => (
            <RecommendationCard key={rec.dish.id} recommendation={rec} index={i} />
          ))}
        </div>
      </div>

      {/* Floating CTA */}
      <div className="fixed bottom-0 inset-x-0 p-4 bg-cream/90 backdrop-blur-md border-t border-line z-30">
        <div className="max-w-lg mx-auto">
          <Button
            size="lg"
            className="w-full flex items-center justify-center gap-2"
            onClick={handleCallWaiter}
            disabled={signalSent}
          >
            <HandHelping className="w-5 h-5" />
            {signalSent ? 'Waiter notified' : 'Call your waiter'}
          </Button>
        </div>
      </div>
    </div>
  );
}
