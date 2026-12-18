import { useEffect, useState, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  ShieldCheck,
  Truck,
  Zap,
  Plus,
  Ruler,
  ArrowRight,
  Heart,
} from 'lucide-react';
import { ShoeItem } from '@/types/shoe';

export interface ShoeDetailModalProps {
  shoe: ShoeItem | null;
  isOpen: boolean;
  onClose: () => void;
  onAddToBag: (shoe: ShoeItem, size: string) => void;
  onOpenSizeGuide?: () => void;
  getRelatedShoes?: (currentShoe: ShoeItem | null | undefined) => ShoeItem[];
  onSelectRelatedShoe?: (shoe: ShoeItem) => void;
}

export function ShoeDetailModal({
  shoe,
  isOpen,
  onClose,
  onAddToBag,
  onOpenSizeGuide,
  getRelatedShoes,
  onSelectRelatedShoe,
}: ShoeDetailModalProps) {
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [confirmed, setConfirmed] = useState(false);
  const [currentShoe, setCurrentShoe] = useState<ShoeItem | null>(shoe ?? null);

  // Initialize selectedSize when shoe changes
  useEffect(() => {
    if (!shoe?.sizes?.length) return;
    const current = shoe;
    setSelectedSize(current.sizes[0]);
    setCurrentShoe(current);
  }, [shoe]);

  const DEFAULT_ACCENT = '#c8ff00';
  const accent = currentShoe?.accentColor || DEFAULT_ACCENT;

  // Store previous overflow to restore correctly
  const prevOverflowRef = useRef<string>('');

  // Close on Escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      prevOverflowRef.current = document.body.style.overflow;
      document.addEventListener('keydown', handleKey);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = prevOverflowRef.current || '';
    };
  }, [isOpen, onClose]);

  const handleAdd = () => {
    if (!currentShoe || !selectedSize) return;
    onAddToBag(currentShoe, selectedSize);
    setConfirmed(true);
    setTimeout(() => setConfirmed(false), 2000);
  };

  const relatedShoes = getRelatedShoes ? getRelatedShoes(currentShoe) : [];

  const switchToRelated = (s: ShoeItem) => {
    setCurrentShoe(s);
    setSelectedSize(s.sizes[0]);
    setConfirmed(false);
    onSelectRelatedShoe?.(s);
  };

  if (!isOpen || !currentShoe) return null;

  const s = currentShoe;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-6 sm:p-12"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          transition={{ type: 'spring', damping: 20, stiffness: 300 }}
          className="relative w-full max-w-5xl max-h-[90vh] rounded-3xl bg-surface border border-white/10 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col md:flex-row"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-6 right-6 z-30 w-10 h-10 rounded-full bg-white/10 backdrop-blur border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-all"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Wishlist heart (top-right of stage) */}
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={(e) => {
              e.stopPropagation();
            }}
            className="absolute top-6 left-6 z-40 w-10 h-10 rounded-full bg-white/10 backdrop-blur border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-all"
            aria-label="Bookmark shoe"
          >
            <Heart className="w-5 h-5" />
          </motion.button>

          {/* Left: shoe stage with ambient glow */}
          <div className="w-full md:w-1/2 h-64 md:h-auto flex items-center justify-center p-8 relative overflow-hidden">
            <div
              className="absolute inset-0 -z-10 blur-[100px] rounded-full"
              style={{
                background: `radial-gradient(circle at 50% 50%, ${accent} 0%, transparent 70%)`,
                opacity: 0.35,
              }}
            />
            <motion.img
              src={s.image}
              alt={`${s.brand} ${s.model ?? ''} ${s.colorway ?? ''}`}
              className="max-h-full max-w-full object-contain drop-shadow-2xl"
              loading="lazy"
              transition={{ duration: 0.4 }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
          </div>

          {/* Right: details */}
          <div className="w-full md:w-1/2 p-8 md:p-12 overflow-y-auto">
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <span className="text-[10px] font-bold tracking-widest text-white uppercase border-b border-white pb-1">
                {s.brand.toUpperCase()}
              </span>
              {s.sku && (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold text-white/50 border border-white/20">
                  SKU: {s.sku}
                </span>
              )}
              {s.badge && (
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badgeStyle(s.badge)}`}>
                  {s.badge}
                </span>
              )}
              {s.soldOut && (
                <span className="px-2 py-0.5 rounded text-[10px] font-bold border text-rose-400 border-rose-400/30 bg-rose-400/10">
                  SOLD OUT
                </span>
              )}
            </div>
            <h1 className="text-3xl md:text-5xl font-bold tracking-tighter text-white leading-tight mb-2">
              {s.model ?? ''}
            </h1>
            <p className="text-muted text-sm mb-6">
              {s.colorway} • <span className="tabular-nums">{s.releaseYear}</span>
            </p>

            {/* Fit note */}
            {s.fitNote && (
              <div className="mb-6 rounded-lg bg-white/5 border border-white/10 p-4 backdrop-blur">
                <div className="flex items-center gap-2 mb-2">
                  <span className="w-1 h-1 rounded-full" style={{ backgroundColor: accent }} />
                  <span className="text-xs font-bold tracking-widest text-white uppercase">Fit note</span>
                </div>
                <p className="text-sm text-muted/80 leading-relaxed">{s.fitNote}</p>
              </div>
            )}

            <div className="mb-8">
              <h3 className="text-xs font-bold tracking-widest text-white/70 uppercase mb-3">Design Story</h3>
              <p className="text-muted/80 leading-relaxed text-sm">{s.story}</p>
            </div>

            {/* Materials */}
            <div className="mb-8">
              <h3 className="text-xs font-bold tracking-widest text-white/70 uppercase mb-3">Materials</h3>
              <div className="flex flex-wrap gap-2">
                {s.materials.map((m) => (
                  <span
                    key={m}
                    className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/10 text-sm text-muted"
                  >
                    {m}
                  </span>
                ))}
              </div>
            </div>

            {/* Size selector grid */}
            <div className="mb-8">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-bold tracking-widest text-white/70 uppercase">Select Size</h3>
                {onOpenSizeGuide && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenSizeGuide();
                    }}
                    className="flex items-center gap-1.5 text-xs font-medium text-white hover:text-white/80 transition-colors"
                  >
                    <Ruler className="w-3 h-3" />
                    Size Guide
                  </button>
                )}
              </div>
              <div className="grid grid-cols-5 gap-3">
                {s.sizes.map((size) => {
                  const selected = selectedSize === size;
                  return (
                    <button
                      key={size}
                      disabled={s.soldOut}
                      onClick={() => setSelectedSize(size)}
                      className={`aspect-square rounded-xl flex flex-col items-center justify-center gap-1 text-xs font-medium transition-all border ${
                        selected
                          ? `bg-white text-ink-900 border-white shadow-[0_0_20px_rgba(255,255,255,0.4)]`
                          : 'bg-white/5 border-white/20 text-white hover:bg-white/10 hover:border-white/40'
                      }`}
                    >
                      {size}
                      {selected && (
                        <motion.div
                          animate={{ scale: [0, 1, 0] }}
                          transition={{ duration: 0.6, repeat: Infinity }}
                          className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-current"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
              {selectedSize && (
                <p className="mt-3 text-xs text-white/50 flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3" style={{ color: accent }} />
                  <span style={{ color: accent }}>Size {selectedSize} selected</span>
                </p>
              )}
            </div>

            {/* Price + Add to bag */}
            <div className="flex items-center justify-between mb-6 pt-6 border-t border-white/10">
              <span className="text-2xl font-bold text-white tabular-nums">${s.price}</span>
              <div className="flex items-center gap-2 text-xs text-muted">
                <Truck className="w-3 h-3" />
                <span>Free archive shipping</span>
              </div>
            </div>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleAdd}
              disabled={!selectedSize || s.soldOut}
              className={`w-full py-4 rounded-xl font-semibold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg ${
                s.soldOut
                  ? 'bg-white/10 text-white/40 border border-white/20 cursor-not-allowed'
                  : confirmed
                  ? 'bg-emerald-500 text-ink-900 shadow-[0_0_30px_rgba(16,185,129,0.5)]'
                  : 'bg-white text-ink-900 shadow-[0_0_20px_rgba(255,255,255,0.3)] hover:shadow-[0_0_30px_rgba(255,255,255,0.5)]'
              }`}
            >
              {s.soldOut ? (
                <>
                  <span className="w-4 h-4" />
                  <span>SOLD OUT</span>
                </>
              ) : confirmed ? (
                <>
                  <Zap className="w-4 h-4" />
                  <span>Added to Vault Bag</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Add to Vault Bag</span>
                </>
              )}
            </motion.button>

            {/* Complete the Rotation */}
            {relatedShoes.length > 0 && (
              <div className="mt-10">
                <div className="flex items-center justify-between mb-5">
                  <h3 className="text-xs font-bold tracking-widest text-white/70 uppercase">
                    Complete the Rotation
                  </h3>
                  <span className="text-[10px] font-bold tracking-widest text-white/40 uppercase">
                    {relatedShoes.length} styles
                  </span>
                </div>
                <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
                  {relatedShoes.map((rs) => {
                    const isCurrent = rs.id === s.id;
                    return (
                      <motion.div
                        key={rs.id}
                        whileHover={{ scale: 1.05 }}
                        onClick={(e) => {
                          e.stopPropagation();
                          switchToRelated(rs);
                        }}
                        className="flex-shrink-0 w-48 cursor-pointer group"
                      >
                        <div
                          className={`rounded-2xl overflow-hidden border transition-all duration-300 ${
                            isCurrent
                              ? 'border-white/40 shadow-[0_0_0_2px_rgba(255,255,255,0.6)]'
                              : 'border-white/10 hover:border-white/30'
                          }`}
                        >
                          <img
                            src={rs.image}
                            alt={rs.model ?? ''}
                            className="w-48 h-32 object-cover bg-surface"
                            loading="lazy"
                          />
                          <div className="p-3">
                            <div className="text-[10px] font-bold tracking-wider text-white/50 uppercase mb-1">
                              {rs.brand}
                            </div>
                            <div className="text-sm font-semibold text-white truncate">{rs.model ?? ''}</div>
                            <div className="text-xs text-white/50 mt-1">${rs.price}</div>
                            {!isCurrent && (
                              <div className="mt-3 flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                                <ArrowRight className="w-3 h-3" />
                                <span>View details</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function badgeStyle(badge: string): string {
  const styles: Record<string, string> = {
    GRAIL: 'text-yellow-400 border-yellow-400/30 bg-yellow-400/10',
    LIMITED: 'text-pink-400 border-pink-400/30 bg-pink-400/10',
    ARCHIVE: 'text-cyan-400 border-cyan-400/30 bg-cyan-400/10',
    'NEW DROP': 'text-emerald-400 border-emerald-400/30 bg-emerald-400/10',
  };
  return styles[badge] || 'text-white border-white/20 bg-white/10';
}
