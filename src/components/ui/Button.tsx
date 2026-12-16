import * as React from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'outline';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'size'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-6 py-3 text-base',
};

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-white text-ink-900 hover:bg-ink-600/5 active:bg-ink-600/10 border border-transparent',
  secondary:
    'bg-ink-700 text-white hover:bg-ink-600 active:bg-ink-800 border border-ink-600/50',
  ghost:
    'bg-transparent text-white hover:bg-white/5 active:bg-white/10 border border-transparent',
  outline:
    'bg-transparent text-white hover:bg-white/5 active:bg-white/10 border border-white/20',
};

const baseClasses =
  'inline-flex items-center justify-center rounded-xl font-medium transition-all duration-200 outline-none focus-visible:ring-2 focus-visible:ring-white/20 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-900 disabled:opacity-40 disabled:pointer-events-none disabled:select-none';

function Button(
  { className, variant = 'primary', size = 'md', loading = false, disabled, children, ...props }: ButtonProps,
  ref: React.ForwardedRef<HTMLButtonElement>,
) {
  const classes = `${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className ?? ''}`.trim();

  return (
    <button
      ref={ref}
      className={classes}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && (
        <span
          className="flex h-4 w-4 -ml-1 mr-2"
          aria-hidden="true"
        >
          <span
            className="animate-spin h-4 w-4 border-2 border-current border-t-transparent rounded-full"
            style={{ color: 'currentColor' }}
          />
        </span>
      )}
      {children}
    </button>
  );
}

export default React.forwardRef<HTMLButtonElement, ButtonProps>(Button);
