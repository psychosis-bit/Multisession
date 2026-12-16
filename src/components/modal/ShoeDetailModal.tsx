import { useEffect, useState, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, ShieldCheck, Truck, Zap, Plus } from 'lucide-react';
import { ShoeItem } from '@/types/shoe';

export interface ShoeDetailModalProps {
  shoe: ShoeItem | null;
  isOpen: boolean;
  onClose: () => void;
  onAddToBag: (shoe: ShoeItem, size: string) => void;
}

export function ShoeDetailModal({ shoe, isOpen, onClose, onAddToBag }: ShoeDetailModalProps) {
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [confirmed, setConfirmed] = useState(false);

  // Initialize selectedSize when shoe changes
  useEffect(() => {
    if (shoe?.sizes?.length) {
      setSelectedSize(shoe.sizes[0]);
    }
  }, [shoe]);

  const accent = shoe?.accentColor || '#ffffff';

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
    if (!shoe || !selectedSize) return;
    onAddToBag(shoe, selectedSize);
    setConfirmed(true);
    setTimeout(() => setConfirmed(false), 2000);
  };

  if (!isOpen || !shoe) return null;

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

          {/* Left: shoe stage with ambient glow */}
          <div className="w-full md:w-1/2 h-64 md:h-auto flex items-center justify-center p-8 relative overflow-hidden">
            <div
              className="absolute inset-0 -z-10 blur-[100px] rounded-full"
              style={{
                background: `radial-gradient(circle at 50% 50%, ${accent} 0%, transparent 70%)`,
                opacity: 0.35,
              }}
            />
            <img
              src={shoe.image}
              alt={`${shoe.brand} ${shoe.model} ${shoe.colorway}`}
              className="max-h-full max-w-full object-contain drop-shadow-2xl"
              loading="lazy"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
          </div>

          {/* Right: details */}
          <div className="w-full md:w-1/2 p-8 md:p-12 overflow-y-auto">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-[10px] font-bold tracking-widest text-white uppercase border-b border-white pb-1">
                {shoe.brand.toUpperCase()}
              </span>
              {shoe.badge && (
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badgeStyle(shoe.badge)}`}>
                  {shoe.badge}
                </span>
              )}
            </div>
            <h1 className="text-3xl md:text-5xl font-bold tracking-tighter text-white leading-tight mb-2">
              {shoe.model}
            </h1>
            <p className="text-muted text-sm mb-6">{shoe.colorway} • {shoe.releaseYear}</p>

            <div className="mb-8">
              <h3 className="text-xs font-bold tracking-widest text-white/70 uppercase mb-3">Design Story</h3>
              <p className="text-muted/80 leading-relaxed text-sm">{shoe.story}</p>
            </div>

            {/* Materials */}
            <div className="mb-8">
              <h3 className="text-xs font-bold tracking-widest text-white/70 uppercase mb-3">Materials</h3>
              <div className="flex flex-wrap gap-2">
                {shoe.materials.map((m) => (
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
              <h3 className="text-xs font-bold tracking-widest text-white/70 uppercase mb-4">Select Size</h3>
              <div className="grid grid-cols-5 gap-3">
                {shoe.sizes?.map((size) => {
                  const selected = selectedSize === size;
                  return (
                    <button
                      key={size}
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
              <span className="text-2xl font-bold text-white">${shoe.price}</span>
              <div className="flex items-center gap-2 text-xs text-muted">
                <Truck className="w-3 h-3" />
                <span>Free archive shipping</span>
              </div>
            </div>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleAdd}
              disabled={!selectedSize}
              className={`w-full py-4 rounded-xl font-semibold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg ${
                confirmed
                  ? 'bg-emerald-500 text-ink-900 shadow-[0_0_30px_rgba(16,185,129,0.5)]'
                  : 'bg-white text-ink-900 shadow-[0_0_20px_rgba(255,255,255,0.3)] hover:shadow-[0_0_30px_rgba(255,255,255,0.5)]'
              }`}
            >
              {confirmed ? (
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
