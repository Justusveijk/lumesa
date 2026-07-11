'use client';

import {
  MOOD_FITS,
  PORTIONS,
  TEXTURES,
  type FlavourTags,
} from '@/lib/constants';

interface FlavourChipsProps {
  value: FlavourTags;
  onChange: (next: FlavourTags) => void;
}

function Chip({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full border px-3 py-1 font-body text-xs transition-colors ${
        active
          ? 'border-terracotta bg-terracotta/10 text-terracotta'
          : 'border-line text-bone-mid hover:border-bone-soft hover:text-bone-soft'
      }`}
    >
      {children}
    </button>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-20 shrink-0 font-mono text-[10px] uppercase tracking-eyebrow text-bone-mid">
        {label}
      </span>
      {children}
    </div>
  );
}

// Inline flavour-tag editing over the controlled vocab (spec §9).
export function FlavourChips({ value, onChange }: FlavourChipsProps) {
  const set = (patch: Partial<FlavourTags>) => onChange({ ...value, ...patch });

  return (
    <div className="space-y-2">
      <Row label="Mood">
        {MOOD_FITS.map((m) => (
          <Chip
            key={m}
            active={value.mood_fit === m}
            onClick={() => set({ mood_fit: value.mood_fit === m ? undefined : m })}
          >
            {m}
          </Chip>
        ))}
      </Row>
      <Row label="Richness">
        {([1, 2, 3] as const).map((n) => (
          <Chip
            key={n}
            active={value.richness === n}
            onClick={() => set({ richness: value.richness === n ? undefined : n })}
          >
            {n}
          </Chip>
        ))}
      </Row>
      <Row label="Spice">
        {([0, 1, 2, 3] as const).map((n) => (
          <Chip
            key={n}
            active={value.spice === n}
            onClick={() => set({ spice: value.spice === n ? undefined : n })}
          >
            {n}
          </Chip>
        ))}
      </Row>
      <Row label="Portion">
        {PORTIONS.map((p) => (
          <Chip
            key={p}
            active={value.portion === p}
            onClick={() => set({ portion: value.portion === p ? undefined : p })}
          >
            {p}
          </Chip>
        ))}
      </Row>
      <Row label="Texture">
        {TEXTURES.map((t) => (
          <Chip
            key={t}
            active={value.texture === t}
            onClick={() => set({ texture: value.texture === t ? undefined : t })}
          >
            {t}
          </Chip>
        ))}
      </Row>
      <Row label="Shareable">
        <Chip active={value.shareable === true} onClick={() => set({ shareable: !value.shareable })}>
          {value.shareable ? 'Yes' : 'No'}
        </Chip>
      </Row>
    </div>
  );
}
