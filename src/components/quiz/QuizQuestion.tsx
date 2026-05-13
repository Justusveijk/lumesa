'use client';

import { motion } from 'framer-motion';

interface QuizQuestionProps {
  question: string;
  options: string[];
  selected: string[];
  multiSelect?: boolean;
  maxSelect?: number;
  onSelect: (value: string[]) => void;
}

export function QuizQuestion({
  question,
  options,
  selected,
  multiSelect = false,
  maxSelect,
  onSelect,
}: QuizQuestionProps) {
  function handleSelect(option: string) {
    if (multiSelect) {
      if (selected.includes(option)) {
        onSelect(selected.filter((s) => s !== option));
      } else if (!maxSelect || selected.length < maxSelect) {
        onSelect([...selected, option]);
      }
    } else {
      onSelect([option]);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 28 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }}
      className="flex flex-col items-center px-6"
    >
      <h2 className="font-display font-normal text-3xl md:text-4xl tracking-display text-bone text-center mb-10 max-w-md leading-snug">
        {question}
      </h2>

      <div className="w-full max-w-sm flex flex-col gap-3">
        {options.map((option) => {
          const isSelected = selected.includes(option);
          return (
            <button
              key={option}
              onClick={() => handleSelect(option)}
              className={`w-full min-h-[56px] px-6 py-4 rounded-xl border text-left font-body text-base transition-all duration-250 ${
                isSelected
                  ? 'border-terracotta bg-terracotta/8 text-bone'
                  : 'border-line-strong text-bone-soft hover:border-bone-mid'
              }`}
            >
              {option}
            </button>
          );
        })}
      </div>

      {multiSelect && (
        <p className="mt-4 text-sm text-bone-mid font-body">
          Select up to {maxSelect || 'any number'}
        </p>
      )}
    </motion.div>
  );
}
