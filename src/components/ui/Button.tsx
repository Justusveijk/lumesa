'use client';

import { type ButtonHTMLAttributes } from 'react';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

const variants = {
  // v6 ink pill: ink surface, cream-light label at weight 600, terracotta on hover.
  primary: 'bg-bone text-cream-light font-semibold hover:bg-terracotta',
  secondary:
    'bg-cream-light text-bone border border-line hover:border-line-strong',
  ghost: 'text-bone-soft hover:text-bone',
};

const sizes = {
  sm: 'px-4 py-2 text-sm',
  md: 'px-6 py-3 text-base',
  lg: 'px-8 py-4 text-lg',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      className={`font-body font-medium rounded-full transition-all duration-250 disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
