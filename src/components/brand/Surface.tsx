// Layered surface (v6): cream-light panel, hairline border, 6px radius, long soft
// shadow, optional slight rotation, optional offset ghost surface behind it.
export function Surface({
  children,
  rotate = 0,
  ghost = false,
  className = '',
}: {
  children: React.ReactNode;
  rotate?: number;
  ghost?: boolean;
  className?: string;
}) {
  return (
    <div className="relative">
      {ghost && (
        <div
          aria-hidden
          className="absolute inset-0 rounded-md border border-line bg-cream-light opacity-55"
          style={{ transform: `rotate(${rotate + 5}deg) translate(14px, 10px)` }}
        />
      )}
      <div
        className={`relative rounded-md border border-line bg-cream-light ${className}`}
        style={{
          transform: rotate ? `rotate(${rotate}deg)` : undefined,
          boxShadow: 'var(--shadow-lift)',
        }}
      >
        {children}
      </div>
    </div>
  );
}
