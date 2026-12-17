import { useState, useMemo, useEffect } from 'react';
import { AnimatePresence, motion, useSpring, useMotionValue, useTransform } from 'framer-motion';
import {
  X,
  Trash2,
  Plus,
  Minus,
  CheckCircle,
  Mail,
  Clock,
  Copy,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { BagItem } from '@/types/shoe';
import { ServerOrderReceipt } from '@/services/shoeService';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';

export interface VaultBagDrawerProps {
  items: BagItem[];
  isOpen: boolean;
  onClose: () => void;
  onRemove: (item: BagItem) => void;
  onQuantityChange: (item: BagItem, delta: number) => void;
  onReserve: () => void;
  /** Server-returned receipt to display after a successful checkout. */
  checkoutReceipt?: ServerOrderReceipt | null;
  /** Inline error message from a failed /api/orders submission (4xx/5xx). */
  checkoutError?: string | null;
  /** Whether a checkout submission is in flight. */
  isSubmitting?: boolean;
  /** Called when the user taps Done on the receipt view (clears the bag). */
  onDone?: () => void;
}

export function VaultBagDrawer({
  items,
  isOpen,
  onClose,
  onRemove,
  onQuantityChange,
  onReserve,
  checkoutReceipt,
  checkoutError,
  isSubmitting = false,
  onDone,
}: VaultBagDrawerProps) {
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

  const handleCopyRef = () => {
    if (!checkoutReceipt?.orderRef) return;
    navigator.clipboard.writeText(checkoutReceipt.orderRef);
  };

  return (
    <AnimatePresence>
      {isOpen && (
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
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onClose();
                  }}
                  className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-white/60 hover:bg-white/20 transition-all focus:outline-none focus:ring-2 focus:ring-white/30"
                  aria-label="Close Vault Bag"
                >
                  <X className="w-4 h-4" />
                </button>
                <h2 className="text-xl font-bold tracking-tighter text-white">
                  {checkoutReceipt ? 'Order Confirmed' : 'Vault Bag'}
                </h2>
              </div>
              <span className="text-xs font-bold tracking-widest text-white/50 uppercase">
                {checkoutReceipt ? 'Pending' : `${itemCount} item${itemCount !== 1 ? 's' : ''}`}
              </span>
            </div>

            {/* Inline error from server (4xx/5xx) */}
            {checkoutError && (
              <div className="px-8 py-3">
                <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
                  <AlertCircle className="w-4 h-4" />
                  <span>{checkoutError}</span>
                </div>
              </div>
            )}

            <div className="flex-1 overflow-y-auto px-8 pb-6">
              {/* Receipt view (post-checkout) */}
              {checkoutReceipt && (
                <div className="space-y-6">
                  <div className="flex flex-col items-center justify-center py-6 text-center">
                    <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mb-4 backdrop-blur">
                      <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                    </div>
                    <h3 className="text-lg font-bold text-white mb-1">Order Placed</h3>
                    <p className="text-xs text-muted">Your archive order has been received.</p>
                  </div>

                  <div className="rounded-2xl bg-white/5 border border-white/10 p-5 backdrop-blur">
                    <div className="flex items-center justify-between mb-4">
                      <span className="text-xs font-bold tracking-widest text-white/50 uppercase">
                        Order Reference
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-mono font-bold text-white">{checkoutReceipt.orderRef}</span>
                        <button
                          onClick={handleCopyRef}
                          className="w-8 h-8 rounded-full bg-white/10 border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-all"
                          title="Copy reference"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="space-y-3 mb-4">
                      {checkoutReceipt.items.map((item) => (
                        <div key={`${item.id}-${item.size}`} className="flex items-center justify-between text-sm">
                          <span className="text-white/70">{item.id} • {item.size}</span>
                          <span className="text-white font-medium">× {item.quantity}</span>
                        </div>
                      ))}
                    </div>
                    <div className="border-t border-white/10 pt-4 flex justify-between text-base font-bold text-white">
                      <span>Total (verified)</span>
                      <span>${checkoutReceipt.total.toFixed(2)}</span>
                    </div>
                    <div className="mt-3 flex items-center gap-2 text-xs">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                          checkoutReceipt.status === 'delivered'
                            ? 'text-emerald-400 border-emerald-400/20 bg-emerald-400/10'
                            : checkoutReceipt.status === 'shipped'
                            ? 'text-blue-400 border-blue-400/20 bg-blue-400/10'
                            : 'text-amber-400 border-amber-400/20 bg-amber-400/10'
                        }`}
                      >
                        {checkoutReceipt.status.charAt(0).toUpperCase() + checkoutReceipt.status.slice(1)}
                      </span>
                      <span className="text-muted">Placed {new Date(checkoutReceipt.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full"
                    onClick={() => onDone?.()}
                  >
                    Done
                  </Button>
                </div>
              )}

              {/* Bag view (pre-checkout) */}
              {!checkoutReceipt && (
                <>
                  {items.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                      <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-6 backdrop-blur">
                        <Mail className="w-8 h-8 text-white/40" />
                      </div>
                      <h3 className="text-lg font-bold text-white mb-2">Your vault is empty</h3>
                      <p className="text-muted max-w-xs mx-auto mb-8">
                        Add sneakers from the archive to reserve them here.
                      </p>
                      <Button variant="primary" size="md" onClick={onClose}>
                        Continue Browsing
                      </Button>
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
                            alt={`${item.shoe.brand} ${item.shoe.model ?? ''}`}
                            className="w-16 h-16 rounded-xl object-cover bg-surface border border-white/10"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-1">
                              <Badge variant={item.shoe.badge as any} className="text-[10px]">
                                {item.shoe.brand}
                              </Badge>
                              <span className="text-[10px] font-bold text-white/60 uppercase">{item.size}</span>
                            </div>
                            <h4 className="text-sm font-semibold text-white truncate">{item.shoe.model ?? ''}</h4>
                            <p className="text-xs text-muted">{item.shoe.colorway}</p>
                          </div>
                          <div className="flex flex-col items-end gap-3">
                            <span className="text-sm font-bold text-white">${item.shoe.price * item.quantity}</span>
                            <div className="flex items-center gap-1.5">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="w-7 h-7 p-0"
                                onClick={() => onQuantityChange(item, -1)}
                                disabled={item.quantity <= 1}
                                aria-label="Decrease quantity"
                              >
                                <Minus className="w-3 h-3" />
                              </Button>
                              <span className="w-6 text-center text-xs font-mono text-white">{item.quantity}</span>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="w-7 h-7 p-0"
                                onClick={() => onQuantityChange(item, 1)}
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-3 h-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="w-7 h-7 p-0 text-white/50 hover:text-red-400 hover:bg-red-400/10"
                                onClick={() => onRemove(item)}
                                aria-label="Remove item"
                              >
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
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
                    <Button
                      variant="primary"
                      size="lg"
                      className="w-full"
                      onClick={handleReserve}
                      disabled={items.length === 0}
                      loading={reserved || isSubmitting}
                    >
                      {reserved ? (
                        <>
                          <CheckCircle className="w-4 h-4 mr-2" />
                          <span>Order Reserved</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-4 h-4 mr-2" />
                          <span>Reserve Archive Order</span>
                        </>
                      )}
                    </Button>
                  </div>
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default VaultBagDrawer;
