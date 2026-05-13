'use client';

import { motion } from 'framer-motion';
import type { Recommendation } from '@/types/db';
import { IngredientText } from './IngredientText';

interface RecommendationCardProps {
  recommendation: Recommendation;
  index: number;
}

export function RecommendationCard({ recommendation, index }: RecommendationCardProps) {
  const { dish, reasoning, paired_drink } = recommendation;

  return (
    <motion.div
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 1,
        delay: 0.2 + index * 0.15,
        ease: [0.2, 0.8, 0.2, 1],
      }}
      className="bg-cream-light border border-line rounded-xl p-6"
    >
      <div className="flex items-start justify-between mb-3">
        <h3 className="font-display font-medium text-[28px] tracking-display text-bone leading-tight">
          {dish.name}
        </h3>
        {dish.price && (
          <span className="font-body text-lg text-bone-mid tabular-nums ml-4 shrink-0">
            &euro;{dish.price.toFixed(2)}
          </span>
        )}
      </div>

      <IngredientText
        description={dish.description || ''}
        ingredients={dish.ingredients}
      />

      {paired_drink && (
        <p className="mt-4 font-display italic font-light text-base text-bone-mid">
          Pairs with {paired_drink.name}
          {paired_drink.price && (
            <span className="font-body not-italic text-sm ml-2">
              &euro;{paired_drink.price.toFixed(2)}
            </span>
          )}
        </p>
      )}

      {reasoning && (
        <p className="mt-3 font-display italic font-light text-sm text-terracotta-soft leading-relaxed">
          {reasoning}
        </p>
      )}
    </motion.div>
  );
}
