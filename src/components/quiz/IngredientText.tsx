'use client';

import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

interface IngredientTextProps {
  description: string;
  ingredients: string[];
  // Pre-loaded from /api/recommend: { lowercased ingredient: explanation }.
  explanations: Record<string, string>;
}

const TOOLTIP_WIDTH = 288;

interface ActiveTip {
  label: string;
  text: string;
  left: number;
  top?: number;
  bottom?: number;
}

// Floating-chip tooltip rendered via a portal to <body>, so it is never nested
// inside the description <p> (that div-in-p was the hydration error) and never
// clipped by the card. Position flips above/below based on viewport space.
function Tooltip({ tip, onClose }: { tip: ActiveTip; onClose: () => void }) {
  useEffect(() => {
    const close = () => onClose();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    // Any scroll/resize invalidates the anchored position, so just dismiss.
    window.addEventListener('scroll', close, true);
    window.addEventListener('resize', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return createPortal(
    <>
      {/* click-catcher to dismiss on outside tap */}
      <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden />
      <div
        role="tooltip"
        className="fixed z-50 rounded-lg border border-line bg-cream-light p-3.5"
        style={{
          width: TOOLTIP_WIDTH,
          left: tip.left,
          top: tip.top,
          bottom: tip.bottom,
          boxShadow: 'var(--shadow-lift)',
        }}
      >
        <p className="mb-1 font-mono text-[10px] uppercase tracking-eyebrow text-terracotta">
          {tip.label}
        </p>
        <p className="font-body text-sm leading-relaxed text-bone">{tip.text}</p>
      </div>
    </>,
    document.body
  );
}

export function IngredientText({ description, ingredients, explanations }: IngredientTextProps) {
  const [tip, setTip] = useState<ActiveTip | null>(null);

  // Only ingredients we actually have an explanation for are tappable.
  const known = ingredients.filter((i) => explanations[i.trim().toLowerCase()]);

  if (!description || known.length === 0) {
    return <p className="font-body text-base leading-relaxed text-bone-soft">{description}</p>;
  }

  const pattern = new RegExp(
    `(${known.map((i) => i.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
    'gi'
  );
  const parts = description.split(pattern);

  function open(e: React.MouseEvent<HTMLButtonElement>, ingredient: string) {
    const text = explanations[ingredient.trim().toLowerCase()];
    if (!text) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = Math.min(Math.max(8, rect.left), vw - TOOLTIP_WIDTH - 8);
    // Flip above when there isn't comfortable room below.
    const placeAbove = vh - rect.bottom < 170 && rect.top > vh - rect.bottom;
    const pos = placeAbove
      ? { bottom: vh - rect.top + 8 }
      : { top: rect.bottom + 8 };
    setTip({ label: ingredient, text, left, ...pos });
  }

  return (
    <>
      <p className="font-body text-base leading-relaxed text-bone-soft">
        {parts.map((part, i) => {
          const matched = known.find((ing) => ing.toLowerCase() === part.toLowerCase());
          if (!matched) return <span key={i}>{part}</span>;
          return (
            <button
              key={i}
              type="button"
              onClick={(e) => open(e, matched)}
              aria-label={`What is ${matched}?`}
              className="cursor-pointer underline decoration-terracotta/40 decoration-1 underline-offset-2 transition-colors hover:decoration-terracotta"
            >
              {part}
            </button>
          );
        })}
      </p>
      {tip && <Tooltip tip={tip} onClose={() => setTip(null)} />}
    </>
  );
}
