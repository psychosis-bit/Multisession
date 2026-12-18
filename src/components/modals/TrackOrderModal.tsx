import { useState, useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  Package,
  Search,
  CheckCircle2,
  AlertCircle,
  Clock,
  Truck,
  Mail,
  MapPin,
  Image as ImageIcon,
} from 'lucide-react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Badge from '@/components/ui/Badge';
import { modalContent } from '@/styles/motion';
import { trackCustomerOrder } from '@/services/shoeService';
import type { ShoeItem } from '@/types/shoe';
import { SHOES as LOCAL_SHOES } from '@/data/shoes';

/** Mapped order for display in the modal */
interface TrackOrderResult {
  orderRef: string;
  status: 'PENDING' | 'PROCESSING' | 'SHIPPED' | 'DELIVERED' | 'CANCELLED';
  items: Array<{
    shoe: ShoeItem;
    size: string;
    quantity: number;
    price: number;
  }>;
  total: number;
  subtotal: number;
  createdAt: string;
  shippingAddress?: string;
  customerEmail?: string;
  customerPhone?: string;
  trackingNumber?: string;
  estimatedDelivery?: string;
}

/** Local catalog lookup for client-side fallback with case-insensitive slug matching */
function findShoeLocal(shoeId: string): ShoeItem | undefined {
  // Try exact id match first
  let localShoe = LOCAL_SHOES.find(s => s.id === shoeId);
  if (localShoe) return localShoe;
  
  // Fallback: case-insensitive slug match on model or id
  function slugify(str: string): string {
    return str.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  }
  const targetSlug = slugify(shoeId);
  return LOCAL_SHOES.find(s => slugify(s.model) === targetSlug || slugify(s.id) === targetSlug);
}

/** Normalize a shoe ID/slug for matching - handles variations like extra hyphens, prefixes */
function normalizeShoeKey(key: string): string {
  return key
    .toLowerCase()
    .replace(/^product-|^shoe-|^item-/, '') // strip common prefixes
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Hydrate an API item with full shoe metadata (API first, local fallback with case-insensitive slug matching) */
function hydrateItem(apiItem: { 
  id?: string; 
  shoeId?: string; 
  slug?: string; 
  productId?: string;
  size: string; 
  quantity: number; 
  price?: number; 
  brand?: string; 
  model?: string; 
  colorway?: string; 
  image?: string; 
  accentColor?: string 
}): { shoe: ShoeItem; size: string; quantity: number; price: number } {
  // Try multiple possible keys for matching
  const candidateKeys = [
    apiItem.id,
    apiItem.shoeId,
    apiItem.slug,
    apiItem.productId,
  ].filter(Boolean) as string[];
  
  let localShoe: ShoeItem | undefined;
  for (const key of candidateKeys) {
    localShoe = findShoeLocal(key);
    if (localShoe) break;
  }
  
  // If still not found, try normalized matching against all shoes
  if (!localShoe && candidateKeys.length > 0) {
    const normalizedKeys = candidateKeys.map(normalizeShoeKey);
    for (const shoe of LOCAL_SHOES) {
      const shoeIdNorm = normalizeShoeKey(shoe.id);
      const shoeModelNorm = normalizeShoeKey(shoe.model);
      if (normalizedKeys.some(k => k === shoeIdNorm || k === shoeModelNorm || k.includes(shoeIdNorm) || shoeIdNorm.includes(k))) {
        localShoe = shoe;
        break;
      }
    }
  }
  
  const brand = apiItem.brand ?? localShoe?.brand ?? 'Unknown';
  const model = apiItem.model ?? localShoe?.model ?? candidateKeys[0] ?? 'Unknown';
  const colorway = apiItem.colorway ?? localShoe?.colorway ?? '';
  const image = apiItem.image ?? localShoe?.image ?? '';
  const accentColor = apiItem.accentColor ?? localShoe?.accentColor ?? '#c8ff00';
  const price = typeof apiItem.price === 'number' ? apiItem.price : (localShoe?.price ?? 0);
  
  const shoe: ShoeItem = {
    id: candidateKeys[0] ?? 'unknown',
    brand,
    model,
    colorway,
    category: localShoe?.category ?? 'Sneakers',
    releaseYear: localShoe?.releaseYear ?? new Date().getFullYear(),
    price,
    image,
    accentColor,
    sizes: localShoe?.sizes ?? [],
    materials: localShoe?.materials ?? [],
    story: localShoe?.story ?? '',
    badge: localShoe?.badge,
    sku: localShoe?.sku,
    fitNote: localShoe?.fitNote,
  };
  
  return {
    shoe,
    size: apiItem.size ?? '',
    quantity: typeof apiItem.quantity === 'number' ? apiItem.quantity : 1,
    price,
  };
}

interface TrackOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const STATUS_CONFIG: Record<TrackOrderResult['status'], { label: string; color: string; icon: React.ReactNode }> = {
  PENDING: { label: 'Pending', color: 'text-amber-400 border-amber-400/20 bg-amber-400/10', icon: <Clock className="w-3 h-3" /> },
  PROCESSING: { label: 'Processing', color: 'text-blue-400 border-blue-400/20 bg-blue-400/10', icon: <Package className="w-3 h-3" /> },
  SHIPPED: { label: 'Shipped', color: 'text-cyan-400 border-cyan-400/20 bg-cyan-400/10', icon: <Truck className="w-3 h-3" /> },
  DELIVERED: { label: 'Delivered', color: 'text-emerald-400 border-emerald-400/20 bg-emerald-400/10', icon: <CheckCircle2 className="w-3 h-3" /> },
  CANCELLED: { label: 'Cancelled', color: 'text-rose-400 border-rose-400/20 bg-rose-400/10', icon: <AlertCircle className="w-3 h-3" /> },
};

function safeParseDate(dateString: string): Date | null {
  try {
    const d = new Date(dateString);
    return isNaN(d.getTime()) ? null : d;
  } catch {
    return null;
  }
}

function formatDateSafe(dateString: string): string {
  const d = safeParseDate(dateString);
  if (!d) return 'Unknown date';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

function formatDateShortSafe(dateString: string): string {
  const d = safeParseDate(dateString);
  if (!d) return 'Unknown date';
  return d.toLocaleDateString();
}

function toNumber(value: number | string | undefined): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Number(value) || 0;
  return 0;
}

export function TrackOrderModal({ isOpen, onClose }: TrackOrderModalProps) {
  const [orderRef, setOrderRef] = useState('');
  const [contact, setContact] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [result, setResult] = useState<TrackOrderResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Close on Escape
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKey);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [isOpen, onClose]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const ref = orderRef.trim();
    const con = contact.trim();
    if (!ref || !con) return;

    setIsSearching(true);
    setError(null);
    setResult(null);

    try {
      const data = await trackCustomerOrder(ref, con);
      if (data) {
        // Hydrate items with full shoe metadata (API returns hydrated data, but we have local fallback)
        const items = (data.items as Array<{ id: string; size: string; quantity: number; price?: number; brand?: string; model?: string; colorway?: string; image?: string; accentColor?: string }> || [])
          .map(hydrateItem);
        
        setResult({
          ...data,
          status: (data.status?.toUpperCase() ?? 'PENDING') as TrackOrderResult['status'],
          items,
          total: toNumber(data.total),
          subtotal: toNumber(data.subtotal ?? data.total),
          createdAt: data.createdAt ?? new Date().toISOString(),
        } as TrackOrderResult);
      } else {
        setError('Order not found. Please check your order reference and contact details.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order not found. Please check your reference and contact details.');
    } finally {
      setIsSearching(false);
    }
  };

  const resetSearch = () => {
    setOrderRef('');
    setContact('');
    setResult(null);
    setError(null);
  };

  if (!isOpen) return null;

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
          variants={modalContent}
          initial="initial"
          animate="enter"
          exit="exit"
          className="relative w-full max-w-3xl max-h-[90vh] rounded-3xl bg-surface border border-white/10 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-6 right-6 z-30 w-10 h-10 rounded-full bg-white/10 backdrop-blur border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-all"
          >
            <X className="w-5 h-5" />
          </button>

          {/* Header */}
          <div className="p-8 md:p-12 border-b border-white/5">
            <div className="flex items-center gap-2 mb-3">
              <Badge variant="neutral" className="px-3 py-1">
                TRACK ORDER
              </Badge>
              <span className="text-xs font-bold tracking-widest text-white uppercase">
                Vault Order Lookup
              </span>
            </div>
            <h2 className="text-3xl font-bold tracking-tighter text-white mb-2">
              Track Your Archive Order
            </h2>
            <p className="text-muted text-sm">
              Enter your order reference and contact details to view real-time status.
            </p>
          </div>

          {/* Search Form */}
          <form onSubmit={handleSearch} className="p-8 md:p-12 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-medium text-white">
                  <Package className="w-4 h-4 text-white/50" /> Order Reference
                </label>
                <input
                  type="text"
                  value={orderRef}
                  onChange={(e) => setOrderRef(e.target.value.toUpperCase())}
                  placeholder="e.g. KV-2026-ABC123"
                  className="w-full pl-4 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white focus:ring-1 focus:ring-white/20 placeholder:text-white/30 transition-all"
                  disabled={isSearching}
                  required
                />
              </div>
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm font-medium text-white">
                  <Mail className="w-4 h-4 text-white/50" /> Email or Phone
                </label>
                <input
                  type="text"
                  value={contact}
                  onChange={(e) => setContact(e.target.value)}
                  placeholder="you@example.com or +1 555 0123"
                  className="w-full pl-4 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white focus:ring-1 focus:ring-white/20 placeholder:text-white/30 transition-all"
                  disabled={isSearching}
                  required
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm animate-shake">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={isSearching}
              className="w-full bg-white text-ink-900 hover:bg-white/90 disabled:bg-white/15 disabled:text-ink-900/50"
              disabled={isSearching}
            >
              <Search className="w-4 h-4 mr-2" />
              {isSearching ? 'Searching...' : 'Track Order'}
            </Button>

            {result && (
              <OrderDetailsCard order={result} onNewSearch={resetSearch} />
            )}
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

function OrderDetailsCard({ order, onNewSearch }: { order: TrackOrderResult; onNewSearch: () => void }) {
  const statusKey = (order.status ?? 'pending').toUpperCase() as TrackOrderResult['status'];
  const statusConfig = STATUS_CONFIG[statusKey] ?? STATUS_CONFIG.PENDING;

  const safeItems = Array.isArray(order.items) ? order.items : [];

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', damping: 22, stiffness: 300 }}
      className="flex flex-col overflow-hidden max-h-[90vh] rounded-3xl bg-surface border border-white/10 backdrop-blur-xl shadow-2xl"
    >
      <div className="shrink-0 p-6 md:p-8 border-b border-white/5 bg-surface">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-2xl font-bold tracking-tighter text-white">
              Order {order.orderRef}
            </h3>
            <p className="text-muted text-sm mt-1">
              Placed {formatDateSafe(order.createdAt)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {statusConfig.icon}
            <span className={`px-3 py-1 rounded-lg text-[10px] font-bold tracking-wider uppercase border ${statusConfig.color}`}>
              {statusConfig.label}
            </span>
          </div>
        </div>

        {order.trackingNumber && (
          <div className="mb-6 p-4 rounded-xl bg-white/5 border border-white/10">
            <div className="flex items-center gap-2 mb-2">
              <Truck className="w-4 h-4 text-cyan-400" />
              <span className="text-xs font-bold tracking-widest text-white/70 uppercase">Tracking</span>
            </div>
            <div className="flex items-center gap-2">
              <code className="font-mono text-white bg-white/5 px-3 py-1.5 rounded-lg flex-1">{order.trackingNumber}</code>
              <button className="px-3 py-1.5 rounded-lg bg-white/10 text-white/70 hover:bg-white/20 text-xs font-medium transition-colors">
                Copy
              </button>
            </div>
            {order.estimatedDelivery && (
              <p className="text-xs text-muted/70 mt-2">Estimated delivery: {formatDateShortSafe(order.estimatedDelivery)}</p>
            )}
          </div>
        )}
      </div>

      {/* Body (scrollable) */}
      <div className="flex-1 overflow-y-auto px-6 md:p-8 pb-12">
        {/* Items */}
        <div className="mb-8">
          <h4 className="text-xs font-bold tracking-widest text-white/70 uppercase mb-4">Items</h4>
          <div className="space-y-4">
            {safeItems.map((item, i) => (
              <div key={i} className="flex items-center gap-4 p-4 rounded-xl bg-white/5 border border-white/10">
                <div className="relative w-16 h-16 rounded-xl bg-surface border border-white/10 flex items-center justify-center overflow-hidden flex-shrink-0">
                  <img
                    src={item.shoe.image}
                    alt={item.shoe.model ?? 'Unknown model'}
                    className="w-full h-full object-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      e.currentTarget.nextElementSibling?.classList.remove('hidden');
                    }}
                  />
                  <div className="hidden absolute inset-0 flex items-center justify-center bg-white/5">
                    <ImageIcon className="w-8 h-8 text-white/30" />
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold tracking-wider text-white/50 uppercase mb-1">
                    {item.shoe.brand ?? 'Unknown'}
                  </div>
                  <div className="text-sm font-semibold text-white truncate">{item.shoe.model ?? 'Unknown model'}</div>
                  <div className="text-xs text-muted mt-1">{item.shoe.colorway ?? ''} • Size {item.size} × {item.quantity}</div>
                </div>
                <span className="text-sm font-bold text-white tabular-nums">${toNumber(item.price * item.quantity).toFixed(2)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Order Summary */}
        <Card className="p-6 mb-10">
          <h4 className="text-xs font-bold tracking-widest text-white/70 uppercase mb-4">Order Summary</h4>
          <div className="space-y-3 mb-6">
            <div className="flex justify-between text-sm">
              <span className="text-white/60">Subtotal</span>
              <span className="text-white">${toNumber(order.subtotal).toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-white/60">Shipping</span>
              <span className="text-emerald-400">Free</span>
            </div>
            <div className="border-t border-white/10 pt-4 flex justify-between text-base font-bold text-white">
              <span>Total</span>
              <span>${toNumber(order.total).toFixed(2)}</span>
            </div>
          </div>

          {order.shippingAddress && (
            <div className="pt-4 border-t border-white/10">
              <div className="flex items-center gap-2 mb-2">
                <MapPin className="w-4 h-4 text-muted" />
                <span className="text-xs font-bold tracking-widest text-white/70 uppercase">Shipping Address</span>
              </div>
              <p className="text-xs text-muted/80">{order.shippingAddress}</p>
            </div>
          )}

          {(order.customerEmail || order.customerPhone) && (
            <div className="pt-4 border-t border-white/10">
              <div className="flex items-center gap-2 mb-2">
                <span className="w-4 h-4 flex items-center justify-center text-muted">Contact</span>
                <span className="text-xs font-bold tracking-widest text-white/70 uppercase">Contact Info</span>
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-muted/80">
                {order.customerEmail && (
                  <span className="flex items-center gap-1">
                    <Mail className="w-3 h-3" /> {order.customerEmail}
                  </span>
                )}
                {order.customerPhone && (
                  <span className="flex items-center gap-1">
                    <span>📞</span> {order.customerPhone}
                  </span>
                )}
              </div>
            </div>
          )}
        </Card>

        <Button variant="ghost" size="sm" onClick={onNewSearch} className="w-full">
          Track Another Order
        </Button>
      </div>
    </motion.div>
  );
}

export default TrackOrderModal;