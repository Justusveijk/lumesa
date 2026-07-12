'use client';

import { motion } from 'framer-motion';
import type { Recommendation } from '@/types/db';
import { IngredientText } from './IngredientText';

// Rank labels match the v6 phone mock exactly (the public promise).
const RANK_LABELS: Record<1 | 2 | 3, string> = {
  1: 'Nº1 — Best match',
  2: 'Nº2 — Close second',
  3: 'Nº3 — The wildcard',
};

export function RecommendationCard({
  recommendation,
  index,
  explanations,
}: {
  recommendation: Recommendation;
  index: number;
  explanations: Record<string, string>;
}) {
  const { rank, dish, reasoning, pairing } = recommendation;

  return (
    <motion.div
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.9, delay: 0.15 + index * 0.15, ease: [0.2, 0.8, 0.2, 1] }}
      className="rounded-lg border border-line bg-cream-light p-6"
    >
      <p className="mb-3 font-mono text-[10px] uppercase tracking-eyebrow text-terracotta">
        {RANK_LABELS[rank]}
      </p>

      <div className="mb-3 flex items-start justify-between gap-4">
        <h3 className="font-display text-[28px] font-medium leading-tight tracking-display text-bone">
          {dish.name}
        </h3>
        {dish.price != null && (
          <span className="shrink-0 font-body text-lg tabular-nums text-bone-mid">
            €{dish.price.toFixed(2)}
          </span>
        )}
      </div>

      <IngredientText
        description={dish.description ?? ''}
        ingredients={dish.ingredients ?? []}
        explanations={explanations}
      />

      {reasoning && (
        <p className="mt-3 font-display text-sm font-light italic leading-relaxed text-bone-soft">
          {reasoning}
        </p>
      )}

      {pairing && (
        <div className="mt-4 border-t border-line pt-4">
          <p className="font-display text-base font-light italic text-bone-mid">
            Pairs with {pairing.dish.name}
            {pairing.dish.price != null && (
              <span className="ml-2 font-body text-sm not-italic">
                €{pairing.dish.price.toFixed(2)}
              </span>
            )}
          </p>
          {pairing.note && (
            <p className="mt-1 font-body text-sm text-bone-soft">{pairing.note}</p>
          )}
        </div>
      )}
    </motion.div>
  );
}
