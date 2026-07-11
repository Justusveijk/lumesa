'use client';

import { useState } from 'react';

interface Tier {
  name: string;
  who: string;
  price: string;
  per: string;
  features: string[]; // leading **bold** fragment marked with a leading '*'
}

// Exact tiers + copy from mesa-landing-v6.html.
const TIERS: Tier[] = [
  {
    name: 'Starter',
    who: 'For the single restaurant that wants MESA on its tables.',
    price: '€199',
    per: 'per month, per location',
    features: [
      '*Diner recommendations, the full tap-to-dish experience',
      '*Tags for every table in your choice of material',
      '*Menu dashboard with live editing',
      '*Allergen audit trail, chef-confirmed and timestamped',
      '*Monthly report on dishes and pairings',
    ],
  },
  {
    name: 'Pro',
    who: 'For the restaurant that wants to run the menu on evidence.',
    price: '€349',
    per: 'per month, per location',
    features: [
      '*Everything in Starter',
      '*Weekly reports instead of monthly',
      "*Demand insights: what guests asked for that you don't serve",
      '*Drink pairing analytics to grow beverage attach',
      '*Quarterly menu re-ingestion done for you',
      '*Priority support, same-day response',
    ],
  },
  {
    name: 'Flagship',
    who: 'For groups and hotels that want one view across every room.',
    price: '€599',
    per: 'per month, up to four locations',
    features: [
      '*Everything in Pro',
      '*Multi-location under one account',
      '*Consolidated reporting across venues',
      '*Dedicated onboarding, on site',
      '*Custom tag finish matched to your interiors',
    ],
  },
];

// Renders a feature line with its leading fragment (before the first comma or
// colon) bold, matching v6's <strong> emphasis.
function Feature({ text }: { text: string }) {
  const body = text.replace(/^\*/, '');
  const m = body.match(/^([^,:]+)([,:].*)?$/);
  const bold = m?.[1] ?? body;
  const rest = m?.[2] ?? '';
  return (
    <li>
      <strong>{bold}</strong>
      {rest}
    </li>
  );
}

export function PricingTiers() {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <div className="tier-list">
      {TIERS.map((tier, i) => (
        <div
          key={tier.name}
          className={`tier${open === i ? ' open' : ''}`}
          tabIndex={0}
          onClick={() => setOpen(open === i ? null : i)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setOpen(open === i ? null : i);
            }
          }}
          aria-expanded={open === i}
        >
          <div className="tier-row">
            <span className="k">{tier.name}</span>
            <p className="who">{tier.who}</p>
            <div className="price-wrap">
              <div className="price">{tier.price}</div>
              <div className="per">{tier.per}</div>
            </div>
            <span className="plus" aria-hidden="true">
              +
            </span>
          </div>
          <div className="tier-details">
            <div className="tier-details-inner">
              <ul>
                {tier.features.map((f, j) => (
                  <Feature key={j} text={f} />
                ))}
              </ul>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
