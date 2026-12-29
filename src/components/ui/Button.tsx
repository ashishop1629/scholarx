import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft';
type Size = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<Variant, string> = {
  primary:
    'bg-[var(--sx-accent)] text-white hover:bg-[var(--sx-accent-hover)] border border-transparent shadow-sm',
  soft:
    'bg-[var(--sx-accent-soft)] text-[var(--sx-accent-text)] hover:brightness-95 border border-transparent',
  secondary:
    'bg-[var(--sx-surface)] text-[var(--sx-text)] border border-[var(--sx-border-strong)] hover:bg-[var(--sx-surface-subtle)]',
  ghost:
    'bg-transparent text-[var(--sx-text-secondary)] hover:bg-[var(--sx-surface-subtle)] hover:text-[var(--sx-text)] border border-transparent',
  danger:
    'bg-[var(--sx-danger-soft)] text-[var(--sx-danger)] hover:brightness-95 border border-transparent',
};

const SIZE_CLASSES: Record<Size, string> = {
  sm: 'min-h-[36px] px-3 py-1.5 text-sm rounded-lg gap-1.5',
  md: 'min-h-[42px] px-4 py-2 text-sm rounded-xl gap-2',
  lg: 'min-h-[48px] px-5 py-2.5 text-base rounded-xl gap-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  disabled,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled}
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
