'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { QuizQuestion } from '@/components/quiz/QuizQuestion';
import { Button } from '@/components/ui/Button';
import type { DinerIntent } from '@/types/db';

interface QuizStep {
  question: string;
  options: string[];
  key: string;
  multiSelect?: boolean;
  maxSelect?: number;
}

function getDinnerSteps(): QuizStep[] {
  return [
    {
      question: 'How hungry are you?',
      options: ['Light bite', 'Proper meal', 'Really hungry'],
      key: 'hunger',
    },
    {
      question: 'What vibe today?',
      options: ['Comfort', 'Adventurous', 'Fresh and light', 'Indulgent', 'Smoky', 'Spicy'],
      key: 'vibe',
      multiSelect: true,
      maxSelect: 2,
    },
    {
      question: 'Anything to avoid?',
      options: ['Vegetarian', 'Vegan', 'Gluten-free', 'No dairy', 'No pork', 'No seafood', 'No alcohol'],
      key: 'avoid',
      multiSelect: true,
    },
  ];
}

function getDrinksSteps(): QuizStep[] {
  return [
    {
      question: 'What style?',
      options: ['Refreshing', 'Indulgent', 'Classic', 'Adventurous'],
      key: 'drink_style',
    },
    {
      question: 'Alcohol?',
      options: ['Anything', 'Wine', 'Cocktails', 'Spirits', 'No alcohol'],
      key: 'alcohol_pref',
    },
  ];
}

export default function QuizPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const slug = typeof window !== 'undefined' ? window.location.pathname.split('/')[2] : '';
  const intent = (searchParams.get('intent') || 'both') as DinerIntent;
  const restaurantId = searchParams.get('rid') || '';

  const steps =
    intent === 'drinks'
      ? getDrinksSteps()
      : [...getDinnerSteps()];

  const [currentStep, setCurrentStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(false);

  const step = steps[currentStep];
  const selected = answers[step.key] || [];
  const canProceed = selected.length > 0;
  const isLast = currentStep === steps.length - 1;

  function handleSelect(value: string[]) {
    setAnswers({ ...answers, [step.key]: value });
  }

  async function handleNext() {
    if (!isLast) {
      setCurrentStep(currentStep + 1);
      return;
    }

    setLoading(true);
    try {
      const quizAnswers = {
        intent,
        hunger: answers.hunger?.[0],
        vibe: answers.vibe,
        avoid: answers.avoid,
        drink_style: answers.drink_style?.[0],
        alcohol_pref: answers.alcohol_pref?.[0],
      };

      const res = await fetch('/api/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restaurantId, answers: quizAnswers }),
      });

      const data = await res.json();

      // Store recommendations in sessionStorage for the results page
      sessionStorage.setItem(
        'mesa_recommendations',
        JSON.stringify({
          recommendations: data.recommendations,
          restaurantId,
        })
      );

      router.push(`/r/${slug}/results`);
    } catch {
      setLoading(false);
    }
  }

  function handleSkip() {
    if (!isLast) {
      setCurrentStep(currentStep + 1);
    } else {
      handleNext();
    }
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 py-12">
      {/* Progress dots */}
      <div className="flex gap-2 mb-12">
        {steps.map((_, i) => (
          <div
            key={i}
            className={`w-2 h-2 rounded-full transition-colors duration-300 ${
              i === currentStep
                ? 'bg-terracotta'
                : i < currentStep
                  ? 'bg-terracotta/40'
                  : 'bg-line-strong'
            }`}
          />
        ))}
      </div>

      <motion.div
        key={currentStep}
        initial={{ opacity: 0, x: 40 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -40 }}
        transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}
        className="w-full max-w-md"
      >
        <QuizQuestion
          question={step.question}
          options={step.options}
          selected={selected}
          multiSelect={step.multiSelect}
          maxSelect={step.maxSelect}
          onSelect={handleSelect}
        />
      </motion.div>

      <div className="mt-10 flex flex-col items-center gap-3 w-full max-w-sm">
        <Button
          size="lg"
          className="w-full"
          disabled={!canProceed || loading}
          onClick={handleNext}
        >
          {loading ? 'Finding your dishes...' : isLast ? 'Get recommendations' : 'Next'}
        </Button>

        {step.multiSelect && (
          <button
            onClick={handleSkip}
            className="font-body text-sm text-bone-mid hover:text-bone transition-colors"
          >
            Skip this question
          </button>
        )}
      </div>
    </div>
  );
}
