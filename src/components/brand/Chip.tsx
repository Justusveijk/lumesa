// Floating chip (v6): pill, cream-light, hairline border, terracotta dot, a soft
// float shadow and a slight rotation. Use `float` for the absolute-positioned
// hero/dashboard style; omit it for an inline chip (e.g. login confirmation).
export function Chip({
  children,
  rotate = 0,
  float = false,
  className = '',
}: {
  children: React.ReactNode;
  rotate?: number;
  float?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-2.5 whitespace-nowrap rounded-full border border-line bg-cream-light px-4 py-2.5 text-sm text-bone-soft ${className}`}
      style={{
        transform: rotate ? `rotate(${rotate}deg)` : undefined,
        boxShadow: float ? 'var(--shadow-float)' : undefined,
      }}
    >
      <span className="h-2 w-2 shrink-0 rounded-full bg-terracotta" aria-hidden />
      <span>{children}</span>
    </span>
  );
}
