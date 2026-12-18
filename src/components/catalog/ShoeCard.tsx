import { useRef, useState } from 'react';
import { motion, useMotionValue, useSpring, useReducedMotion } from 'framer-motion';
import { ArrowRight, Eye, Plus, ShieldCheck, Heart } from 'lucide-react';
import { ShoeItem } from '@/types/shoe';

export interface ShoeCardProps {
  shoe: ShoeItem;
  onAddToBag: (shoe: ShoeItem) => void;
  onViewDetail?: (shoe: ShoeItem) => void;
  isWishlisted?: boolean;
  onToggleWishlist?: (shoe: ShoeItem) => void;
}

const BADGE_CONFIG: Record<string, { label: string; color: string }> = {
  GRAIL: { label: 'GRAIL', color: 'text-yellow-400 border-yellow-400/20 bg-yellow-400/10' },
  LIMITED: { label: 'LIMITED', color: 'text-pink-400 border-pink-400/20 bg-pink-400/10' },
  ARCHIVE: { label: 'ARCHIVE', color: 'text-cyan-400 border-cyan-400/20 bg-cyan-400/10' },
  'NEW DROP': { label: 'NEW DROP', color: 'text-emerald-400 border-emerald-400/20 bg-emerald-400/10' },
};

export function ShoeCard({
  shoe,
  onAddToBag,
  onViewDetail,
  isWishlisted = false,
  onToggleWishlist,
}: ShoeCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const isReducedMotion = useReducedMotion();
  const [hovered, setHovered] = useState(false);

  // 3D tilt motion values
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const rotateX = useSpring(x, { damping: 18, stiffness: 120 });
  const rotateY = useSpring(y, { damping: 18, stiffness: 120 });

  // Spotlight glare position follows cursor
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isReducedMotion || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    const nx = (e.clientX - centerX) / (rect.width / 2); // -1 to 1
    const ny = (e.clientY - centerY) / (rect.height / 2); // -1 to 1
    x.set(nx * 12); // max tilt degrees
    y.set(ny * 12);
    glareX.set(((e.clientX - rect.left) / rect.width) * 100);
    glareY.set(((e.clientY - rect.top) / rect.height) * 100);
  };

  const handleMouseLeave = () => {
    if (isReducedMotion) return;
    x.set(0);
    y.set(0);
    glareX.set(50);
    glareY.set(50);
    setHovered(false);
  };

  const badge = shoe.badge ? BADGE_CONFIG[shoe.badge] : null;
  const DEFAULT_ACCENT = '#c8ff00';
  const accent = shoe.accentColor || DEFAULT_ACCENT;

  // Parse hex color for RGB values (handles #RRGGBB and #RGB formats)
  const accentRgb = (() => {
    const hex = accent.replace('#', '');
    if (hex.length === 3) {
      return {
        r: parseInt(hex[0] + hex[0], 16),
        g: parseInt(hex[1] + hex[1], 16),
        b: parseInt(hex[2] + hex[2], 16),
      };
    }
    if (hex.length === 6) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
      };
    }
    // Fallback for invalid hex
    return { r: 200, g: 255, b: 0 };
  })();

  return (
    <motion.div
      ref={cardRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onMouseEnter={() => setHovered(true)}
      onClick={() => onViewDetail?.(shoe)}
      className="relative group w-full cursor-pointer"
    >
      {/* Card surface: obsidian glass */}
      <motion.div
        className="relative rounded-3xl bg-surface/60 border border-white/10 backdrop-blur-xl overflow-hidden shadow-2xl transition-all duration-300"
        style={{
          transform: isReducedMotion
            ? undefined
            : `perspective(1000px) rotateX(${rotateY.get()}deg) rotateY(${-rotateX.get()}deg)`,
        }}
      >
        {/* Ambient accent glow behind card - use inline style for dynamic color */}
        <div
          className="absolute inset-0 -z-10 opacity-0 blur-3xl transition-opacity duration-500 group-hover:opacity-20"
          style={{ backgroundColor: accent }}
        />

        {/* Image stage */}
        <div className="relative h-56 sm:h-64 overflow-hidden bg-surface">
          <motion.div
            initial={{ y: 0, scale: 1, rotate: 0 }}
            animate={hovered ? { y: -10, scale: 1.07, rotate: -3 } : { y: 0, scale: 1, rotate: 0 }}
            transition={hovered ? { type: 'spring', damping: 18, stiffness: 200 } : { duration: 0.3 }}
            className="absolute inset-0"
          >
            <img
              src={shoe.image}
              alt={`${shoe.brand} ${shoe.model ?? ''} ${shoe.colorway ?? ''}`}
              className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              loading="lazy"
            />
            {/* Dynamic specular spotlight glare following cursor */}
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `radial-gradient(600px circle at ${glareX.get()}% ${glareY.get()}%, rgba(${accentRgb.r}, ${accentRgb.g}, ${accentRgb.b}) 0%, transparent 60%)`,
                mixBlendMode: 'screen',
                opacity: hovered ? 0.35 : 0,
                transition: 'opacity 0.4s ease',
              }}
            />
          </motion.div>

          {/* Badge */}
          {badge && (
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className={`absolute top-3 left-3 z-20 flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold tracking-wider uppercase border ${badge.color}`}
            >
              <div className="w-1 h-1.5 rounded-full bg-current opacity-80" />
              <span>{badge.label}</span>
            </motion.div>
          )}

          {/* Sold Out Badge */}
          {shoe.soldOut && (
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="absolute top-3 left-3 z-20 flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] sm:text-[10px] font-bold tracking-wider uppercase border text-rose-400 border-rose-400/30 bg-rose-400/10"
            >
              <div className="w-1 h-1.5 rounded-full bg-current opacity-80" />
              <span>SOLD OUT</span>
            </motion.div>
          )}

          {/* Wishlist heart button (top-right) */}
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={(e) => {
              e.stopPropagation();
              onToggleWishlist?.(shoe);
            }}
            className={`absolute top-3 right-3 z-40 w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center transition-all ${
              isWishlisted
                ? 'bg-white text-ink-900 shadow-[0_0_20px_rgba(255,255,255,0.35)]'
                : 'bg-white/10 border border-white/20 text-white hover:bg-white/20'
            }`}
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          >
            <Heart
              className={`w-4 h-4 sm:w-5 sm:h-5 transition-colors ${
                isWishlisted ? 'text-ink-900' : 'text-white/90'
              }`}
            />
          </motion.button>

          {/* Quick-inspect + view detail overlay (appears on hover) */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={hovered ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
            transition={hovered ? { type: 'spring', damping: 20 } : { duration: 0.2 }}
            className="absolute inset-0 z-30 flex flex-col justify-between p-3 sm:p-4"
          >
            <div className="flex justify-between items-start">
              {onViewDetail && (
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  onClick={(e) => { e.stopPropagation(); onViewDetail!(shoe); }}
                  className="p-2 sm:p-2.5 rounded-xl bg-white/10 backdrop-blur border border-white/20 text-white hover:bg-white/20 transition-all"
                >
                  <Eye className="w-4 h-4 sm:w-5 sm:h-5" />
                </motion.button>
              )}
              <ShieldCheck className="w-3 h-3 sm:w-4 sm:h-4 text-emerald-400/70" />
            </div>
            <motion.button
              whileHover={{ scale: 1.05 }}
              onClick={(e) => { e.stopPropagation(); onAddToBag(shoe); }}
              disabled={shoe.soldOut}
              className={`mt-3 w-full py-2.5 sm:py-3 rounded-xl font-semibold text-[11px] sm:text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all ${
                shoe.soldOut
                  ? 'bg-white/10 text-white/40 border border-white/20 cursor-not-allowed'
                  : 'bg-white text-ink-900 shadow-[0_0_20px_rgba(255,255,255,0.25)] hover:shadow-[0_0_30px_rgba(255,255,255,0.4)]'
              }`}
            >
              {shoe.soldOut ? (
                <>
                  <span className="w-3 h-3 sm:w-4 sm:h-4" />
                  <span>SOLD OUT</span>
                </>
              ) : (
                <>
                  <Plus className="w-3 h-3 sm:w-4 sm:h-4" />
                  <span>Add to Vault</span>
                </>
              )}
            </motion.button>
          </motion.div>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5">
          <div className="flex items-center gap-2 mb-1">
            <span className="text-[9px] sm:text-[10px] font-semibold tracking-wider text-accent uppercase">{shoe.brand}</span>
            <span className="w-1 h-1 rounded-full bg-white/30" />
            <span className="text-[10px] sm:text-xs font-medium text-white">{shoe.category}</span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-white leading-tight">{shoe.model ?? ''}</h3>
          <p className="text-[11px] sm:text-sm text-muted mt-1">{shoe.colorway} • <span className="tabular-nums">{shoe.releaseYear}</span></p>

          {/* Material tags (slide in on hover) */}
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={hovered ? { height: 'auto', opacity: 1 } : { height: 0, opacity: 0 }}
            transition={hovered ? { type: 'spring', damping: 20 } : { duration: 0.2 }}
            className="mt-3 flex flex-wrap gap-1.5 overflow-hidden max-h-6"
          >
            {shoe.materials.slice(0, 3).map((m) => (
              <span key={m} className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[9px] sm:text-[10px] text-muted/80">
                {m}
              </span>
            ))}
          </motion.div>

          <div className="mt-4 flex items-center justify-between">
            <span className="text-lg sm:text-xl font-bold text-white tabular-nums">${shoe.price}</span>
            <ArrowRight className="w-3 h-3 sm:w-4 sm:h-4 text-muted/60 group-hover:text-white transition-colors" />
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
