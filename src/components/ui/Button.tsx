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
    'bg-[var(--sx-accent)] text-white hover:bg-[var(--sx-accent-hover)] border border-transparent shadow-[0_6px_16px_-6px_rgba(79,70,229,0.55)] hover:-translate-y-px',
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
  sm: 'min-h-[38px] px-3.5 py-1.5 text-sm rounded-xl gap-1.5',
  md: 'min-h-[44px] px-4.5 py-2 text-sm rounded-2xl gap-2',
  lg: 'min-h-[50px] px-6 py-2.5 text-base rounded-2xl gap-2',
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
      className={`inline-flex items-center justify-center font-semibold transition-all duration-150 cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed whitespace-nowrap active:scale-[0.98] ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
