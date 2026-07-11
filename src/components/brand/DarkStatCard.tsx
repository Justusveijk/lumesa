// Dark stat card (v6 MESAi): #2B241D surface, light hairline border, mono
// terracotta-soft label, a huge Fraunces numeral, then hairline rows beneath.
export interface DarkStatRow {
  label: string;
  value: string;
}

export function DarkStatCard({
  label,
  value,
  sub,
  rows = [],
  rotate = 0,
  className = '',
}: {
  label: string;
  value: string;
  sub?: string;
  rows?: DarkStatRow[];
  rotate?: number;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border p-7 text-cream-light ${className}`}
      style={{
        background: 'var(--surface-dark)',
        borderColor: 'var(--line-light)',
        boxShadow: '0 34px 80px -36px rgba(0,0,0,.7)',
        transform: rotate ? `rotate(${rotate}deg)` : undefined,
      }}
    >
      <span className="font-mono text-[11px] uppercase tracking-eyebrow text-terracotta-soft">
        {label}
      </span>
      <div className="mt-2.5 font-display text-6xl font-medium leading-none text-cream-light">
        {value}
      </div>
      {sub && <p className="mt-1 text-sm text-cream-light/60">{sub}</p>}

      {rows.length > 0 && (
        <div className="mt-6 border-t" style={{ borderColor: 'var(--line-light)' }}>
          {rows.map((r) => (
            <div
              key={r.label}
              className="flex items-baseline justify-between py-3 text-sm text-cream-light/75"
              style={{ borderBottom: '1px solid var(--line-light)' }}
            >
              <span>{r.label}</span>
              <span className="font-display text-lg text-cream-light">{r.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
