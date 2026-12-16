import { useState, useMemo, useEffect } from 'react';
import { AnimatePresence, motion, useSpring, useMotionValue, useTransform } from 'framer-motion';
import { X, Trash2, Plus, Minus, CheckCircle, Mail, Clock } from 'lucide-react';
import { BagItem } from '@/types/shoe';

export interface VaultBagDrawerProps {
  items: BagItem[];
  isOpen: boolean;
  onClose: () => void;
  onRemove: (item: BagItem) => void;
  onQuantityChange: (item: BagItem, delta: number) => void;
  onReserve: () => void;
}

export function VaultBagDrawer({ items, onClose, onRemove, onQuantityChange, onReserve }: VaultBagDrawerProps) {
  const subtotal = useMemo(() => items.reduce((sum, item) => sum + item.shoe.price * item.quantity, 0), [items]);
  const itemCount = useMemo(() => items.reduce((sum, item) => sum + item.quantity, 0), [items]);
  const [reserved, setReserved] = useState(false);

  // Animated subtotal - animate a scale transform on change
  const subtotalValue = useMotionValue(0);
  const subtotalSpring = useSpring(subtotalValue, { damping: 15, stiffness: 300 });
  const subtotalScale = useTransform(subtotalSpring, [0, 100, 1000, 10000], [1, 1.05, 1.1, 1.15]);

  // Update motion value when subtotal changes
  useEffect(() => {
    subtotalValue.set(subtotal);
  }, [subtotal, subtotalValue]);

  const handleReserve = () => {
    onReserve();
    setReserved(true);
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center sm:justify-end p-4 sm:p-0"
        onClick={onClose}
      >
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 400 }}
          className="relative w-full sm:w-[420px] h-full bg-surface border-l border-white/10 backdrop-blur-xl shadow-2xl flex flex-col z-50"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-8 py-6 border-b border-white/10">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center">
                <X className="w-4 h-4 text-white/60" />
              </div>
              <h2 className="text-xl font-bold tracking-tighter text-white">Vault Bag</h2>
            </div>
            <span className="text-xs font-bold tracking-widest text-white/50 uppercase">
              {itemCount} item{itemCount !== 1 ? 's' : ''}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto px-8 pb-6">
            {items.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center">
                <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-6 backdrop-blur">
                  <Mail className="w-8 h-8 text-white/40" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">Your vault is empty</h3>
                <p className="text-muted max-w-xs mx-auto mb-8">
                  Add sneakers from the archive to reserve them here.
                </p>
                <button
                  onClick={onClose}
                  className="px-6 py-3 rounded-xl bg-white text-ink-900 font-semibold text-sm uppercase tracking-wider hover:bg-white/90 transition-colors"
                >
                  Continue Browsing
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {items.map((item) => (
                  <motion.div
                    key={`${item.shoe.id}-${item.size}`}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.3 }}
                    className="flex items-center gap-5 p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur"
                  >
                    <img
                      src={item.shoe.image}
                      alt={`${item.shoe.brand} ${item.shoe.model}`}
                      className="w-16 h-16 rounded-xl object-cover bg-surface border border-white/10"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1">
                        <span className="text-[10px] font-bold tracking-wider text-white uppercase">{item.shoe.brand}</span>
                        <span className="w-1 h-1 rounded-full bg-white/30" />
                        <span className="text-[10px] font-bold text-white/60 uppercase">{item.size}</span>
                      </div>
                      <h4 className="text-sm font-semibold text-white truncate">{item.shoe.model}</h4>
                      <p className="text-xs text-muted">{item.shoe.colorway}</p>
                    </div>
                    <div className="flex flex-col items-end gap-3">
                      <span className="text-sm font-bold text-white">${item.shoe.price * item.quantity}</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => onQuantityChange(item, -1)}
                          disabled={item.quantity <= 1}
                          className="w-7 h-7 rounded-lg flex items-center justify-center bg-white/5 border border-white/10 text-white hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-6 text-center text-xs font-mono text-white">{item.quantity}</span>
                        <button
                          onClick={() => onQuantityChange(item, 1)}
                          className="w-7 h-7 rounded-lg flex items-center justify-center bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-all"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          onClick={() => onRemove(item)}
                          className="w-7 h-7 rounded-lg flex items-center justify-center bg-white/5 border border-white/10 text-white/50 hover:text-red-400 hover:bg-red-400/10 transition-all"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            )}
          </div>

          {/* Footer with subtotal + reserve */}
          <div className="px-8 py-6 border-t border-white/10 bg-surface/80 backdrop-blur">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-medium text-white">Subtotal</span>
              <motion.span
                className="text-xl font-bold text-white"
                style={{ transform: subtotalScale }}
              >
                ${subtotal.toFixed(2)}
              </motion.span>
            </div>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleReserve}
              disabled={items.length === 0}
              className={`w-full py-4 rounded-xl font-semibold text-sm uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg ${
                reserved
                  ? 'bg-emerald-500 text-ink-900 shadow-[0_0_30px_rgba(16,185,129,0.5)]'
                  : 'bg-white text-ink-900 shadow-[0_0_20px_rgba(255,255,255,0.3)] hover:shadow-[0_0_30px_rgba(255,255,255,0.5)]'
              }`}
            >
              {reserved ? (
                <>
                  <CheckCircle className="w-4 h-4" />
                  <span>Order Reserved</span>
                </>
              ) : (
                <>
                  <Clock className="w-4 h-4" />
                  <span>Reserve Archive Order</span>
                </>
              )}
            </motion.button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
