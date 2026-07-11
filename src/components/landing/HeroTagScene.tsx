'use client';

import { useState } from 'react';
import type { TagMaterial } from '@/lib/constants';

const OPTIONS: { key: TagMaterial; label: string }[] = [
  { key: 'steel', label: 'Steel' },
  { key: 'wood', label: 'Dark wood' },
  { key: 'recycled', label: 'Recycled' },
];

// Hero tag scene from v6: stacked surfaces, the material-switching NFC tag with
// pulsing rings, two floating confirmation chips, and the material picker.
export function HeroTagScene() {
  const [material, setMaterial] = useState<TagMaterial>('steel');

  return (
    <div className="tag-stage">
      <div className="scene" aria-hidden="true">
        <div className="surface-behind" />
        <div className="table-surface">
          <div className="nfc-tag" data-material={material}>
            <div className="pulse">
              <span />
              <span />
              <span />
            </div>
            <div className="tag-mark">
              MESA<span className="dot" />
            </div>
          </div>
        </div>
        <div className="chip">
          <span className="tick" />
          <span>
            <strong>No nuts</strong> · chef confirmed
          </span>
        </div>
        <div className="chip two">
          <span className="tick" />
          <span>
            Recommendation in <strong>27s</strong>
          </span>
        </div>
      </div>
      <div className="material-picker" role="group" aria-label="Choose tag material">
        {OPTIONS.map((o) => (
          <button
            key={o.key}
            type="button"
            aria-pressed={material === o.key}
            onClick={() => setMaterial(o.key)}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
