import { Variants } from 'framer-motion';

/**
 * Shared Framer Motion variants for the Footwear Archive.
 * All sessions import from here to maintain consistent motion language.
 */

// ============================================
// Entrance / Reveal Variants
// ============================================

export const fadeInUp: Variants = {
  hidden: { opacity: 0, y: 30 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', damping: 22, stiffness: 180, duration: 0.6 } },
};

export const fadeInUpStagger: Variants = {
  hidden: { opacity: 0, y: 30 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { type: 'spring', damping: 22, stiffness: 180, delay: i * 0.08, duration: 0.6 },
  }),
};

export const scaleFadeIn: Variants = {
  hidden: { opacity: 0, scale: 0.92 },
  show: { opacity: 1, scale: 1, transition: { type: 'spring', damping: 20, stiffness: 250 } },
};

export const slideInFromRight: Variants = {
  hidden: { opacity: 0, x: 50 },
  show: { opacity: 1, x: 0, transition: { type: 'spring', damping: 22, stiffness: 180 } },
};

export const slideInFromLeft: Variants = {
  hidden: { opacity: 0, x: -50 },
  show: { opacity: 1, x: 0, transition: { type: 'spring', damping: 22, stiffness: 180 } },
};

// ============================================
// Page / Layout Transition Variants
// ============================================

export const pageTransition: Variants = {
  initial: { opacity: 0, y: 20 },
  enter: { opacity: 1, y: 0, transition: { type: 'spring', damping: 25, stiffness: 200 } },
  exit: { opacity: 0, y: -20, transition: { duration: 0.2 } },
};

export const modalBackdrop: Variants = {
  initial: { opacity: 0 },
  enter: { opacity: 1, transition: { duration: 0.25 } },
  exit: { opacity: 0, transition: { duration: 0.2 } },
};

export const modalContent: Variants = {
  initial: { opacity: 0, scale: 0.92, y: 20 },
  enter: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', damping: 22, stiffness: 300 } },
  exit: { opacity: 0, scale: 0.92, y: 20, transition: { duration: 0.2 } },
};

export const drawerSlide: Variants = {
  initial: { x: '100%' },
  enter: { x: 0, transition: { type: 'spring', damping: 25, stiffness: 400 } },
  exit: { x: '100%', transition: { type: 'spring', damping: 25, stiffness: 400 } },
};

// ============================================
// Interaction Variants (Hover, Tap, Focus)
// ============================================

// Variants objects (for use with `variants` prop on parent)
export const hoverLiftVariants: Variants = {
  rest: { scale: 1, y: 0 },
  hover: { scale: 1.02, y: -4, transition: { type: 'spring', damping: 18, stiffness: 300 } },
};

export const hoverGlowVariants: Variants = {
  rest: { boxShadow: '0 0 0 transparent' },
  hover: { boxShadow: '0 0 30px rgba(255,255,255,0.3)', transition: { duration: 0.3 } },
};

export const tapScaleVariants: Variants = {
  rest: { scale: 1 },
  tap: { scale: 0.97, transition: { duration: 0.1 } },
};

export const focusRingVariants: Variants = {
  rest: { boxShadow: '0 0 0 transparent' },
  focus: { boxShadow: '0 0 0 3px rgba(255,255,255,0.4)', transition: { duration: 0.15 } },
};

// Target objects (for use with `whileHover`, `whileTap`, `whileFocus` props)
export const hoverLift = { scale: 1.02, y: -4, transition: { type: 'spring', damping: 18, stiffness: 300 } };
export const hoverGlow = { boxShadow: '0 0 30px rgba(255,255,255,0.3)', transition: { duration: 0.3 } };
export const tapScale = { scale: 0.97, transition: { duration: 0.1 } };
export const focusRing = { boxShadow: '0 0 0 3px rgba(255,255,255,0.4)', transition: { duration: 0.15 } };

// Variant labels for use with parent `variants` + `whileHover="hover"`
export const HOVER_VARIANT_LABEL = 'hover' as const;
export const TAP_VARIANT_LABEL = 'tap' as const;
export const FOCUS_VARIANT_LABEL = 'focus' as const;

// ============================================
// Hero-Specific Variants
// ============================================

export const heroTitle: Variants = {
  hidden: { opacity: 0, y: 40, scale: 0.95 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', damping: 20, stiffness: 150, duration: 0.9 } },
};

export const heroSubtitle: Variants = {
  hidden: { opacity: 0, y: 30 },
  show: { opacity: 1, y: 0, transition: { type: 'spring', damping: 22, stiffness: 180, delay: 0.15, duration: 0.7 } },
};

export const heroCTA: Variants = {
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: 'spring', damping: 20, stiffness: 200, delay: 0.3 } },
};

export const heroScrollIndicator: Variants = {
  animate: {
    y: [0, 10, 0],
    opacity: [0.6, 1, 0.6],
    transition: { duration: 2, repeat: Infinity, ease: 'easeInOut' },
  },
};

// ============================================
// Stagger Container Variant
// ============================================

export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: { staggerChildren: 0.06, delayChildren: 0.1 },
  },
};

// ============================================
// Reduced Motion Helpers
// ============================================

/**
 * Returns simplified variants that respect `prefers-reduced-motion`.
 * Usage: `const variants = useReducedMotion ? reduced(fadeInUp) : fadeInUp;`
 */
export function reduced<T extends Variants>(variants: T): T {
  const reducedVariants = { ...variants };
  Object.keys(reducedVariants).forEach((key) => {
    const variant = reducedVariants[key];
    if (typeof variant === 'object' && variant !== null) {
      const v = variant as Record<string, unknown>;
      if ('transition' in v) {
        v.transition = { duration: 0.01 };
      }
      if ('y' in v) v.y = 0;
      if ('x' in v) v.x = 0;
      if ('scale' in v) v.scale = 1;
      if ('opacity' in v && v.opacity === 0) v.opacity = 1;
    }
  });
  return reducedVariants;
}

/**
 * Framer Motion `whileHover` prop for cards with 3D tilt.
 * Usage: `<motion.div whileHover={hover3D} />`
 */
export const hover3D = {
  scale: 1.02,
  rotateX: 0,
  rotateY: 0,
  transition: { type: 'spring', damping: 18, stiffness: 120 },
};

/**
 * Framer Motion `whileTap` prop for press feedback.
 */
export const tapScaleDown = { scale: 0.98, transition: { duration: 0.08 } };

// ============================================
// Spring Presets
// ============================================

export const springPresets = {
  gentle: { type: 'spring', damping: 25, stiffness: 120 },
  snappy: { type: 'spring', damping: 18, stiffness: 250 },
  bouncy: { type: 'spring', damping: 12, stiffness: 180 },
  stiff: { type: 'spring', damping: 30, stiffness: 400 },
} as const;

// ============================================
// Scroll-Reveal (Intersection Observer) Variants
// ============================================

export const scrollReveal: Variants = {
  hidden: { opacity: 0, y: 40 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { type: 'spring', damping: 22, stiffness: 150, delay: i * 0.06 },
  }),
};

export const scrollRevealHorizontal: Variants = {
  hidden: { opacity: 0, x: -40 },
  visible: (i: number) => ({
    opacity: 1,
    x: 0,
    transition: { type: 'spring', damping: 22, stiffness: 150, delay: i * 0.06 },
  }),
};