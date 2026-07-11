'use client';

import { useState } from 'react';

interface Tier {
  name: string;
  price: string;
  features: string[];
}

const TIERS: Tier[] = [
  {
    name: 'Table',
    price: '39',
    features: [
      'One NFC tag, more on request',
      'AI menu onboarding',
      'Three ranked dishes per diner',
      'Allergen confirmation',
      'Weekly demand summary',
    ],
  },
  {
    name: 'House',
    price: '89',
    features: [
      'Everything in Table',
      'Up to ten tables',
      'Drink pairing intelligence',
      'Live dish performance',
      'Priority allergen review',
      'Email and chat support',
    ],
  },
  {
    name: 'Estate',
    price: '189',
    features: [
      'Everything in House',
      'Unlimited tables',
      'Multi-site dashboard',
      'Custom tag materials',
      'Dedicated onboarding',
      'API access',
    ],
  },
];

export function PricingLedger() {
  const [hovered, setHovered] = useState<number | null>(null);
  const [toggled, setToggled] = useState<number | null>(null);

  const isOpen = (i: number) => hovered === i || toggled === i;

  return (
    <div className="border-b border-line">
      {TIERS.map((tier, i) => {
        const open = isOpen(i);
        return (
          <div key={tier.name} className="border-t border-line">
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setToggled((prev) => (prev === i ? null : i))}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
              onFocus={() => setHovered(i)}
              onBlur={() => setHovered(null)}
              className="w-full text-left"
            >
              <div className="flex items-baseline justify-between gap-6 py-7">
                <span
                  className={`font-mono text-sm uppercase tracking-eyebrow transition-colors duration-300 ${
                    open ? 'text-terracotta' : 'text-bone'
                  }`}
                >
                  {tier.name}
                </span>

                <div className="flex items-baseline gap-4">
                  <span className="font-display tracking-display text-bone">
                    <span className="align-baseline text-xl text-bone-mid">&euro;</span>
                    <span className="text-3xl md:text-4xl">{tier.price}</span>
                    <span className="font-body text-sm text-bone-mid"> /mo</span>
                  </span>
                  <span
                    className={`font-display text-2xl leading-none transition-colors duration-300 ${
                      open ? 'text-terracotta' : 'text-bone-mid'
                    }`}
                    aria-hidden
                  >
                    +
                  </span>
                </div>
              </div>

              <div
                className="grid transition-[grid-template-rows] duration-[550ms] ease-[cubic-bezier(0.2,0.8,0.2,1)]"
                style={{ gridTemplateRows: open ? '1fr' : '0fr' }}
              >
                <div className="overflow-hidden">
                  <div className="grid grid-cols-1 gap-x-12 gap-y-2.5 pb-8 sm:grid-cols-2">
                    {tier.features.map((f) => (
                      <div
                        key={f}
                        className="flex items-baseline gap-2.5 font-body text-sm text-bone-soft"
                      >
                        <span className="text-terracotta/70" aria-hidden>
                          &middot;
                        </span>
                        {f}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </button>
          </div>
        );
      })}
    </div>
  );
}
