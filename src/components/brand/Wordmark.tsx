'use client';

interface WordmarkProps {
  variant?: 'mesa' | 'mesai';
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const sizeMap = {
  sm: 'text-xl',
  md: 'text-3xl',
  lg: 'text-5xl',
};

export function Wordmark({ variant = 'mesa', size = 'md', className = '' }: WordmarkProps) {
  return (
    <span
      className={`font-display tracking-[-0.025em] font-medium select-none ${sizeMap[size]} ${className}`}
    >
      MESA
      {variant === 'mesai' && (
        <span className="text-terracotta italic font-light">i</span>
      )}
      <span className="inline-block w-[0.22em] h-[0.22em] rounded-full bg-terracotta ml-[0.08em] align-middle relative -top-[0.05em]" />
    </span>
  );
}
