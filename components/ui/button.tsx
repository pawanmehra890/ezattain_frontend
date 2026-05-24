import React from 'react';
import cx from 'clsx';

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'outline';
  size?: 'sm' | 'md';
};

export function Button({ children, className = '', variant = 'default', size = 'md', ...props }: ButtonProps) {
  const base = 'inline-flex items-center justify-center rounded-md font-medium transition';
  const variants: Record<string, string> = {
    default: 'bg-primary text-white hover:opacity-95',
    outline: 'border border-border bg-transparent text-foreground hover:bg-muted-foreground/5',
  };
  const sizes: Record<string, string> = {
    sm: 'px-3 py-1.5 text-sm',
    md: 'px-4 py-2 text-sm',
  };
  return (
    <button {...props} className={cx(base, variants[variant], sizes[size], className)}>
      {children}
    </button>
  );
}
