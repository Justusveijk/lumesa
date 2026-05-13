'use client';

import { useState, useRef, useEffect } from 'react';

interface IngredientTextProps {
  description: string;
  ingredients: string[];
}

function IngredientTooltip({
  ingredient,
  onClose,
  anchorRef,
}: {
  ingredient: string;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLSpanElement | null>;
}) {
  const [definition, setDefinition] = useState<string | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function fetchDefinition() {
      try {
        const res = await fetch('/api/ingredient/define', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ingredient }),
        });
        const data = await res.json();
        setDefinition(data.definition);
      } catch {
        setDefinition('Definition unavailable.');
      }
    }
    fetchDefinition();
  }, [ingredient]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (
        tooltipRef.current &&
        !tooltipRef.current.contains(e.target as Node) &&
        anchorRef.current &&
        !anchorRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [onClose, anchorRef]);

  return (
    <div
      ref={tooltipRef}
      className="absolute left-0 top-full mt-1.5 z-30 bg-cream-light border border-line rounded-lg p-3 max-w-[280px] shadow-sm"
    >
      <div className="absolute -top-1.5 left-4 w-3 h-3 bg-cream-light border-l border-t border-line rotate-45" />
      <p className="text-sm font-body text-bone leading-relaxed">
        {definition || (
          <span className="text-bone-mid animate-pulse">Loading...</span>
        )}
      </p>
    </div>
  );
}

export function IngredientText({ description, ingredients }: IngredientTextProps) {
  const [activeIngredient, setActiveIngredient] = useState<string | null>(null);
  const spanRefs = useRef<Map<string, HTMLSpanElement | null>>(new Map());

  if (!description || ingredients.length === 0) {
    return <p className="text-bone-soft font-body text-base leading-relaxed">{description}</p>;
  }

  const pattern = new RegExp(
    `(${ingredients.map((i) => i.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
    'gi'
  );
  const parts = description.split(pattern);

  return (
    <p className="text-bone-soft font-body text-base leading-relaxed relative">
      {parts.map((part, i) => {
        const matchedIngredient = ingredients.find(
          (ing) => ing.toLowerCase() === part.toLowerCase()
        );

        if (matchedIngredient) {
          return (
            <span key={i} className="relative inline-block">
              <span
                ref={(el) => { spanRefs.current.set(matchedIngredient, el); }}
                onClick={() =>
                  setActiveIngredient(
                    activeIngredient === matchedIngredient ? null : matchedIngredient
                  )
                }
                className="cursor-pointer underline decoration-terracotta/40 decoration-1 underline-offset-2 hover:decoration-terracotta transition-colors duration-250"
              >
                {part}
              </span>
              {activeIngredient === matchedIngredient && (
                <IngredientTooltip
                  ingredient={matchedIngredient}
                  onClose={() => setActiveIngredient(null)}
                  anchorRef={{ current: spanRefs.current.get(matchedIngredient) || null }}
                />
              )}
            </span>
          );
        }

        return <span key={i}>{part}</span>;
      })}
    </p>
  );
}
