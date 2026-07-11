// Ledger row (v6): full-width, hairline separated, mono label left, Fraunces
// value right. `Ledger` wraps a set of rows with a shared top hairline.
export function Ledger({ children }: { children: React.ReactNode }) {
  return <div className="border-t border-line">{children}</div>;
}

export function LedgerRow({
  label,
  value,
  muted = false,
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  muted?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-line py-4">
      <span className="font-mono text-[11px] uppercase tracking-eyebrow text-bone-mid">
        {label}
      </span>
      <span
        className={`font-display text-lg ${muted ? 'text-bone-mid' : 'text-bone'}`}
      >
        {value}
      </span>
    </div>
  );
}
