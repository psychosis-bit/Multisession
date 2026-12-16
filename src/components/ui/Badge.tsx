import * as React from 'react';

export type BadgeVariant =
  | 'GRAIL'
  | 'LIMITED'
  | 'ARCHIVE'
  | 'NEW DROP'
  | 'neutral'
  | 'accent';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  accentColor?: string; // hex color, used when variant === 'accent'
}

const variantClasses: Record<BadgeVariant, string> = {
  GRAIL:
    'bg-amber-500/10 text-amber-400 border border-amber-500/30',
  LIMITED:
    'bg-rose-500/10 text-rose-400 border border-rose-500/30',
  ARCHIVE:
    'bg-violet-500/10 text-violet-400 border border-violet-500/30',
  'NEW DROP':
    'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30',
  neutral:
    'bg-ink-700 text-muted border border-ink-600/50',
  accent:
    'bg-transparent text-white border border-white/20',
};

const baseClasses =
  'inline-flex items-center rounded-lg border font-medium text-[10px] uppercase tracking-wider transition-colors duration-200';

function Badge(
  { className, variant = 'neutral', accentColor, children, ...props }: BadgeProps,
) {
  const isAccent = variant === 'accent' && accentColor;
  const classes = `${baseClasses} ${variantClasses[variant]} ${className ?? ''}`.trim();

  const style: React.CSSProperties = {};
  if (isAccent) {
    style.backgroundColor = `${accentColor}1a`; // 10% opacity alpha
    style.color = accentColor;
    style.borderColor = `${accentColor}4d`; // ~30% opacity alpha
  }

  return (
    <span className={classes} style={style} {...props}>
      {children}
    </span>
  );
}

export default Badge;
