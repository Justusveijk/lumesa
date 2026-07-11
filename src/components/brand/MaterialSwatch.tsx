import type { TagMaterial } from '@/lib/constants';

// The three tag-material swatch discs from v6 (gradients + soft shadow).
// Keys map to the schema's tag_material values; "recycled" uses the neutral
// recycled-resin finish.
const GRADIENTS: Record<TagMaterial, string> = {
  steel:
    'conic-gradient(from 210deg,#c9c9c6,#f0f0ee 18%,#b4b4b1 38%,#e6e6e3 55%,#a9a9a6 74%,#dcdcd9 90%,#c9c9c6)',
  wood: 'repeating-linear-gradient(84deg,rgba(0,0,0,.16) 0 1.5px,transparent 1.5px 5px),linear-gradient(150deg,#4a3223,#2e1e13 60%,#3b2718)',
  recycled:
    'radial-gradient(circle at 32% 28%,rgba(255,255,255,.28),transparent 46%),linear-gradient(150deg,#B7AE9C,#9B937F)',
};

export function MaterialSwatch({
  material,
  size = 52,
  className = '',
}: {
  material: TagMaterial;
  size?: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden
      className={`inline-block rounded-full ${className}`}
      style={{
        width: size,
        height: size,
        background: GRADIENTS[material],
        boxShadow:
          '0 3px 5px rgba(26,22,18,.22),0 14px 24px -14px rgba(26,22,18,.4),inset 0 1px 1px rgba(255,255,255,.3)',
      }}
    />
  );
}
