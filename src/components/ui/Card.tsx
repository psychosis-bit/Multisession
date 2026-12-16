import * as React from 'react';

export type CardPadding = 'none' | 'sm' | 'md' | 'lg';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  hoverable?: boolean;
  spotlight?: boolean;
  accentColor?: string; // hex color, used for spotlight glow
  padding?: CardPadding;
}

const paddingClasses: Record<CardPadding, string> = {
  none: '',
  sm: 'p-3',
  md: 'p-4',
  lg: 'p-6',
};

const baseClasses =
  'relative bg-surface border border-white/5 rounded-2xl transition-all duration-300 outline-none';

function Card(
  {
    className,
    hoverable = false,
    spotlight = false,
    accentColor,
    padding = 'md',
    children,
    ...props
  }: CardProps,
) {
  const classes = [
    baseClasses,
    paddingClasses[padding],
    hoverable
      ? 'hover:border-white/10 hover:shadow-[0_0_40px_rgba(255,255,255,0.03)] hover:-translate-y-1 cursor-pointer group'
      : '',
    spotlight ? 'ring-1 ring-transparent' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ')
    .trim();

  const style: React.CSSProperties = {};
  if (spotlight && accentColor) {
    style.boxShadow = `0 0 40px ${accentColor}0d`;
  }

  return (
    <div className={classes} style={style} {...props}>
      {children}
    </div>
  );
}

export default Card;
