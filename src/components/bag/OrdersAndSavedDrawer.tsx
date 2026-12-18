import { useState, useMemo, useEffect, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  Package,
  Trash2,
  RefreshCw,
  Heart,
  HeartOff,
  ShoppingBag,
} from 'lucide-react';
import { ShoeItem } from '@/types/shoe';
import { Order, OrderStatus } from '@/types/checkout';

const STORAGE_KEY = 'vault_order_history';

export interface OrdersAndSavedDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  savedItems: ShoeItem[];
  onMoveToBag: (shoe: ShoeItem) => void;
  onRemoveFromSaved: (shoe: ShoeItem) => void;
  onReorderOrder?: (order: Order) => void;
}

const ORDER_STATUS: Record<OrderStatus, { label: string; color: string }> = {
  pending: { label: 'Pending', color: 'text-amber-400 border-amber-400/20 bg-amber-400/10' },
  confirmed: { label: 'Confirmed', color: 'text-blue-400 border-blue-400/20 bg-blue-400/10' },
  shipped: { label: 'Shipped', color: 'text-cyan-400 border-cyan-400/20 bg-cyan-400/10' },
  delivered: { label: 'Delivered', color: 'text-emerald-400 border-emerald-400/20 bg-emerald-400/10' },
  cancelled: { label: 'Cancelled', color: 'text-rose-400 border-rose-400/20 bg-rose-400/10' },
};

function loadOrdersFromStorage(): Order[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const history = raw ? (JSON.parse(raw) as Order[]) : [];
    history.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    return history;
  } catch {
    return [];
  }
}

export function OrdersAndSavedDrawer({
  isOpen,
  onClose,
  savedItems,
  onMoveToBag,
  onRemoveFromSaved,
  onReorderOrder,
}: OrdersAndSavedDrawerProps) {
  const [activeTab, setActiveTab] = useState<'orders' | 'saved'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);

  // Load orders from localStorage
  const loadOrders = useCallback(() => {
    setOrders(loadOrdersFromStorage());
  }, []);

  // Load orders on mount
  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  // Listen for storage changes from other tabs/windows (or same tab via App.handleOrderComplete)
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        loadOrders();
      }
    };
    // Also listen for a custom event we'll dispatch from App.tsx
    const handleCustomStorageChange = () => {
      loadOrders();
    };
    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('vault-order-history-updated', handleCustomStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('vault-order-history-updated', handleCustomStorageChange);
    };
  }, [loadOrders]);

  const ordersAnimated = useMemo(
    () =>
      orders.map((o, i) => ({
        ...o,
        _animDelay: i * 0.05,
      })),
    [orders],
  );

  const saveCount = savedItems.length;

  const handleReorder = (order: Order) => {
    onReorderOrder?.(order);
    onClose();
  };

  const handleRemoveFromSaved = (shoe: ShoeItem) => {
    onRemoveFromSaved(shoe);
  };

  const handleMoveToBag = (shoe: ShoeItem) => {
    onMoveToBag(shoe);
    setActiveTab('orders');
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
            className="relative w-full sm:w-[460px] h-full bg-surface border-l border-white/10 backdrop-blur-xl shadow-2xl flex flex-col z-50"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-8 py-6 border-b border-white/10">
              <h2 className="text-xl font-bold tracking-tighter text-white">
                Vault Archive
              </h2>
              <button
                onClick={onClose}
                className="w-9 h-9 rounded-full bg-white/10 backdrop-blur border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex px-8 py-4 border-b border-white/10 bg-surface/50">
              {(['orders', 'saved'] as const).map((tab) => {
                const active = activeTab === tab;
                const label = tab === 'orders' ? 'Order History' : 'Saved Pairs';
                const icon = tab === 'orders' ? <Package className="w-4 h-4" /> : <Heart className="w-4 h-4" />;
                const count = tab === 'orders' ? orders.length : saveCount;
                return (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`flex items-center gap-2 px-4 py-3 text-sm font-medium transition-all ${
                      active
                        ? 'bg-white text-ink-900 border-b-2 border-white shadow-[0_0_20px_rgba(255,255,255,0.25)]'
                        : 'text-white/50 hover:text-white hover:bg-white/5 border-b-2 border-transparent'
                    }`}
                  >
                    {icon}
                    <span>{label}</span>
                    {count > 0 && (
                      <span className="ml-auto w-6 h-6 rounded-full bg-white/20 flex items-center justify-center text-[10px] font-bold text-white">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto px-8 pb-8">
              {/* Order History Tab */}
              {activeTab === 'orders' && (
                <div className="space-y-4">
                  {orders.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                      <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-6 backdrop-blur">
                        <Package className="w-8 h-8 text-white/40" />
                      </div>
                      <h3 className="text-lg font-bold text-white mb-2">No orders yet</h3>
                      <p className="text-muted max-w-xs mx-auto">
                        Your completed archive orders will appear here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {ordersAnimated.map((order) => (
                        <motion.div
                          key={order.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.3, delay: order._animDelay }}
                          exit={{ opacity: 0, x: -10 }}
                          className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur"
                        >
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-sm font-bold text-white">{order.id}</span>
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${ORDER_STATUS[(order.status ?? 'pending').toLowerCase() as OrderStatus]?.color || ORDER_STATUS.pending.color}`}>
                                {ORDER_STATUS[(order.status ?? 'pending').toLowerCase() as OrderStatus]?.label || ORDER_STATUS.pending.label}
                              </span>
                            </div>
                            <p className="text-xs text-muted mb-2">
                              {(() => {
                                try {
                                  return new Date(order.createdAt).toLocaleDateString(undefined, {
                                    year: 'numeric',
                                    month: 'short',
                                    day: 'numeric',
                                  });
                                } catch {
                                  return 'Unknown date';
                                }
                              })()}
                            </p>
                            <div className="flex gap-2 overflow-hidden">
                              {order.items.slice(0, 3).map((item) => (
                                <img
                                  key={`${item.shoe.id}-${item.size}`}
                                  src={item.shoe.image ?? ''}
                                  alt={item.shoe.model ?? ''}
                                  className="w-8 h-8 rounded-lg object-cover bg-surface border border-white/10"
                                />
                              ))}
                              {order.items.length > 3 && (
                                <span className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center text-[10px] font-bold text-white/50 border border-white/10">
                                  +{order.items.length - 3}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-2">
                            <span className="text-sm font-bold text-white">${(order.total ?? 0).toFixed(2)}</span>
                            {onReorderOrder && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleReorder(order);
                                }}
                                className="flex items-center gap-1 text-[10px] font-bold text-emerald-400 hover:text-emerald-300 transition-colors"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>Reorder</span>
                              </button>
                            )}
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Saved Pairs Tab */}
              {activeTab === 'saved' && (
                <div className="space-y-4">
                  {savedItems.length === 0 ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center">
                      <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-6 backdrop-blur">
                        <HeartOff className="w-8 h-8 text-white/40" />
                      </div>
                      <h3 className="text-lg font-bold text-white mb-2">No saved pairs</h3>
                      <p className="text-muted max-w-xs mx-auto">
                        Bookmark shoes from the catalog to save them here.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {savedItems.map((shoe) => (
                        <motion.div
                          key={shoe.id}
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.3, delay: shoe.id.length * 0.01 }}
                          exit={{ opacity: 0, x: -10 }}
                          className="flex items-center gap-4 p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur"
                        >
                          <img
                            src={shoe.image ?? ''}
                            alt={shoe.model ?? ''}
                            className="w-14 h-14 rounded-xl object-cover bg-surface border border-white/10"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-bold tracking-wider text-white/70 uppercase mb-0.5">
                              {shoe.brand}
                            </div>
                            <h4 className="text-sm font-semibold text-white truncate">{shoe.model ?? ''}</h4>
                            <p className="text-xs text-muted">{shoe.colorway}</p>
                          </div>
                          <span className="text-sm font-bold text-white">${shoe.price}</span>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveToBag(shoe);
                              }}
                              className="w-8 h-8 rounded-full bg-white/10 border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-all"
                              title="Move to bag"
                            >
                              <ShoppingBag className="w-4 h-4" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveFromSaved(shoe);
                              }}
                              className="w-8 h-8 rounded-full bg-white/10 border border-white/20 text-white/50 hover:text-rose-400 hover:bg-rose-400/10 transition-all"
                              title="Remove"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default OrdersAndSavedDrawer;