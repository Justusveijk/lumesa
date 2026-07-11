'use client';

import { useState } from 'react';

interface Material {
  id: 'steel' | 'wood' | 'recycled';
  label: string;
  name: string;
  caption: string;
  swatch: string;
  accent: string;
}

const MATERIALS: Material[] = [
  {
    id: 'steel',
    label: 'Steel',
    name: 'Brushed steel',
    caption: 'Cool to the touch, quietly premium.',
    swatch: 'linear-gradient(135deg, #d3d7db 0%, #9aa0a6 52%, #dee1e4 100%)',
    accent: '#8b8f93',
  },
  {
    id: 'wood',
    label: 'Wood',
    name: 'Dark oak',
    caption: 'Warm grain, oiled and tactile.',
    swatch: 'linear-gradient(135deg, #4a3524 0%, #2c1e12 58%, #5a3f2a 100%)',
    accent: '#7a5230',
  },
  {
    id: 'recycled',
    label: 'Recycled',
    name: 'Recycled composite',
    caption: 'Matte, earthy, low impact.',
    swatch: 'linear-gradient(135deg, #dccbb0 0%, #c2ab8b 58%, #e2d5bf 100%)',
    accent: '#a08a5e',
  },
];

export function MaterialPicker() {
  const [selected, setSelected] = useState<Material['id']>('steel');
  const active = MATERIALS.find((m) => m.id === selected) ?? MATERIALS[0];

  return (
    <div className="w-full max-w-[460px]">
      <p className="font-mono text-[0.7rem] uppercase tracking-eyebrow text-bone-mid mb-4">
        Choose the tag
      </p>

      <div className="flex items-center gap-3" role="group" aria-label="Tag material">
        {MATERIALS.map((m) => {
          const isActive = m.id === selected;
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={isActive}
              aria-label={m.name}
              onClick={() => setSelected(m.id)}
              className="group flex flex-col items-center gap-2"
            >
              <span
                className={`block h-11 w-11 rounded-md transition-transform duration-250 ${
                  isActive
                    ? 'ring-2 ring-terracotta ring-offset-2 ring-offset-cream'
                    : 'ring-1 ring-line group-hover:-translate-y-0.5'
                }`}
                style={{ backgroundImage: m.swatch }}
              />
              <span
                className={`font-mono text-[0.65rem] uppercase tracking-eyebrow transition-colors duration-250 ${
                  isActive ? 'text-bone' : 'text-bone-mid'
                }`}
              >
                {m.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex items-center gap-3 border-t border-line pt-5">
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: active.accent }}
          aria-hidden
        />
        <p className="font-body text-sm text-bone-soft">
          <span className="text-bone">{active.name}.</span> {active.caption}
        </p>
      </div>
    </div>
  );
}
