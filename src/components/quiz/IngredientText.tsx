'use client';

import { useState, useRef, useEffect } from 'react';

interface IngredientTextProps {
  description: string;
  ingredients: string[];
  restaurantId: string;
}

function IngredientTooltip({
  ingredient,
  restaurantId,
  onClose,
  anchorRef,
}: {
  ingredient: string;
  restaurantId: string;
  onClose: () => void;
  anchorRef: React.RefObject<HTMLButtonElement | null>;
}) {
  const [definition, setDefinition] = useState<string | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/ingredient/define', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ingredient, restaurantId }),
        });
        const data = await res.json();
        if (active) setDefinition(data.definition || 'No description available.');
      } catch {
        if (active) setDefinition('Description unavailable.');
      }
    })();
    return () => {
      active = false;
    };
  }, [ingredient, restaurantId]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        tooltipRef.current &&
        !tooltipRef.current.contains(e.target as Node) &&
        anchorRef.current &&
        !anchorRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [onClose, anchorRef]);

  return (
    <div
      ref={tooltipRef}
      role="tooltip"
      className="absolute left-0 top-full z-30 mt-1.5 max-w-[280px] rounded-lg border border-line bg-cream-light p-3 shadow-sm"
    >
      <div className="absolute -top-1.5 left-4 h-3 w-3 rotate-45 border-l border-t border-line bg-cream-light" />
      <p className="font-body text-sm leading-relaxed text-bone">
        {definition ?? <span className="animate-pulse text-bone-mid">Reading…</span>}
      </p>
    </div>
  );
}

// Highlights known ingredients in a description; tapping one explains it (spec
// §10). Keyboard accessible. Falls back to plain text when nothing to highlight.
export function IngredientText({ description, ingredients, restaurantId }: IngredientTextProps) {
  const [active, setActive] = useState<string | null>(null);
  // The currently-open button element, captured on click (not read during render).
  const anchorRef = useRef<HTMLButtonElement | null>(null);

  if (!description || ingredients.length === 0) {
    return <p className="font-body text-base leading-relaxed text-bone-soft">{description}</p>;
  }

  const pattern = new RegExp(
    `(${ingredients.map((i) => i.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
    'gi'
  );
  const parts = description.split(pattern);

  return (
    <p className="relative font-body text-base leading-relaxed text-bone-soft">
      {parts.map((part, i) => {
        const matched = ingredients.find((ing) => ing.toLowerCase() === part.toLowerCase());
        if (!matched) return <span key={i}>{part}</span>;
        return (
          <span key={i} className="relative inline-block">
            <button
              type="button"
              onClick={(e) => {
                anchorRef.current = e.currentTarget;
                setActive(active === matched ? null : matched);
              }}
              aria-expanded={active === matched}
              className="cursor-pointer underline decoration-terracotta/40 decoration-1 underline-offset-2 transition-colors hover:decoration-terracotta"
            >
              {part}
            </button>
            {active === matched && (
              <IngredientTooltip
                ingredient={matched}
                restaurantId={restaurantId}
                onClose={() => setActive(null)}
                anchorRef={anchorRef}
              />
            )}
          </span>
        );
      })}
    </p>
  );
}
