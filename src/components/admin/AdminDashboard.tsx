import { useState, useEffect, useCallback } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  Lock,
  Key,
  Package,
  ShoppingBag,
  ArrowLeft,
  Trash2,
  Plus,
  RefreshCw,
  Edit,
  Search,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { ShoeItem } from '@/types/shoe';
import {
  fetchAdminOrders,
  fetchCatalogShoes,
  updateOrderStatus,
  updateShoeListing,
  deleteShoeListing,
  type AdminOrder,
} from '@/services/shoeService';
import { isAdminAuthenticated, setAdminAuthenticated } from '@/types/admin';
import AdminUploadModal from './AdminUploadModal';
import Button from '@/components/ui/Button';

const ADMIN_PIN_STORAGE_KEY = 'vault_admin_pin';
const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'shipped', label: 'Shipped' },
  { value: 'delivered', label: 'Delivered' },
  { value: 'cancelled', label: 'Cancelled' },
];

const BADGE_OPTIONS: { value: string; label: string }[] = [
  { value: '', label: 'None' },
  { value: 'GRAIL', label: 'GRAIL' },
  { value: 'LIMITED', label: 'LIMITED' },
  { value: 'ARCHIVE', label: 'ARCHIVE' },
  { value: 'NEW DROP', label: 'NEW DROP' },
];

export interface AdminDashboardProps {
  onBack: () => void;
  onCatalogMutated?: () => void;
}

export function AdminDashboard({ onBack, onCatalogMutated }: AdminDashboardProps) {
  const [authenticated, setAuthenticated] = useState<boolean>(isAdminAuthenticated());
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState(false);
  const [activeTab, setActiveTab] = useState<'orders' | 'catalog'>('orders');
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [orderStatusFilter, setOrderStatusFilter] = useState<'ALL' | 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled'>('ALL');
  const [shoes, setShoes] = useState<ShoeItem[]>([]);
  const [soldOutShoes, setSoldOutShoes] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deletePickerOpen, setDeletePickerOpen] = useState(false);
  const [deletePickerQuery, setDeletePickerQuery] = useState('');
  const [deletePickerSelected, setDeletePickerSelected] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteConfirmShoe, setDeleteConfirmShoe] = useState<ShoeItem | null>(null);

  const loadOrders = useCallback(async () => {
    if (!authenticated) return;
    setLoading(true);
    setError(null);
    try {
      const pin = sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY) || '';
      const data = await fetchAdminOrders(pin);
      setOrders(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders');
    } finally {
      setLoading(false);
    }
  }, [authenticated]);

  const loadShoes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCatalogShoes();
      setShoes(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load catalog');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  useEffect(() => {
    loadShoes();
  }, [loadShoes]);

  useEffect(() => {
    if (activeTab === 'catalog') {
      loadShoes();
    }
  }, [activeTab, loadShoes]);

  const handlePinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinError(false);
    setError(null);
    try {
      // Verify the PIN against the server (never trust a client-side check alone).
      const res = await fetch('/api/orders', {
        method: 'GET',
        headers: { 'x-admin-pin': pin },
      });

      if (res.status === 401) {
        sessionStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
        setPin('');
        setUploadModalOpen(false);
        setPinError(true);
        return;
      }
      if (res.status === 500) {
        const err = await res.json().catch(() => ({ error: '' }));
        setError(err.error || 'Admin PIN not configured on server');
        return;
      }
      if (!res.ok) {
        setError('Failed to verify admin PIN');
        return;
      }

      // PIN is valid — unlock the vault.
      setAuthenticated(true);
      setAdminAuthenticated(true);
      sessionStorage.setItem(ADMIN_PIN_STORAGE_KEY, pin);
      setPin('');
      await loadOrders();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to verify admin PIN');
      setPinError(true);
    }
  };

  const handleLogout = () => {
    setAuthenticated(false);
    setAdminAuthenticated(false);
    sessionStorage.removeItem(ADMIN_PIN_STORAGE_KEY);
    setActiveTab('orders');
  };

  const handleStatusChange = async (order: AdminOrder, value: string) => {
    setLoading(true);
    try {
      const pin = sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY) || '';
      await updateOrderStatus(pin, { orderRef: order.orderRef, status: value });
      setOrders((prev) => prev.map((o) => (o.orderRef === order.orderRef ? { ...o, status: value } : o)));
      setSuccess(`Order ${order.orderRef} updated to ${value}`);
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update order status');
    } finally {
      setLoading(false);
    }
  };

  const handleShoeUpdate = async (shoe: ShoeItem, field: 'price' | 'badge' | 'soldOut', value: string | number | boolean) => {
    setLoading(true);
    try {
      const pin = sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY) || '';
      const payload: { id: string; price?: number; badge?: string; soldOut?: boolean } = { id: shoe.id };
      if (field === 'price') payload.price = Number(value);
      if (field === 'badge') payload.badge = String(value);
      if (field === 'soldOut') {
        payload.soldOut = Boolean(value);
        setSoldOutShoes((prev) => {
          const next = new Set(prev);
          if (Boolean(value)) next.add(shoe.id);
          else next.delete(shoe.id);
          return next;
        });
      }
      await updateShoeListing(pin, payload);
      setSuccess(`Shoe ${shoe.id} updated`);
      setTimeout(() => setSuccess(null), 3000);
      onCatalogMutated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update shoe');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteShoe = async (id: string) => {
    setDeletingId(id);
  };

  const confirmDeleteShoe = async () => {
    if (!deletingId) return;
    setLoading(true);
    try {
      const pin = sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY) || '';
      await deleteShoeListing(pin, deletingId);
      setShoes((prev) => prev.filter((s) => s.id !== deletingId));
      setSuccess(`Shoe ${deletingId} deleted`);
      setDeletingId(null);
      setTimeout(() => setSuccess(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete shoe');
    } finally {
      setLoading(false);
    }
  };

  const cancelDeleteShoe = () => setDeletingId(null);

  const handleOpenDeletePicker = () => {
    setDeletePickerQuery('');
    setDeletePickerSelected(null);
    setDeletePickerOpen(true);
  };

  const handleDeletePickerSearch = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDeletePickerQuery(e.target.value);
    setDeletePickerSelected(null);
  };

  const handleSelectDeleteShoe = (shoe: ShoeItem) => {
    setDeletePickerSelected(shoe.id === deletePickerSelected ? null : shoe.id);
  };

  const handleConfirmDelete = async () => {
    if (!deletePickerSelected) return;
    const shoe = shoes.find((s) => s.id === deletePickerSelected);
    if (!shoe) return;

    setDeleteConfirmShoe(shoe);
    setDeletePickerOpen(false);
    setDeleteConfirmOpen(true);
  };

  const handleExecuteDelete = async () => {
    if (!deleteConfirmShoe) return;
    setLoading(true);
    setError(null);
    try {
      const pin = sessionStorage.getItem(ADMIN_PIN_STORAGE_KEY) || '';
      await deleteShoeListing(pin, deleteConfirmShoe.id);
      setShoes((prev) => prev.filter((s) => s.id !== deleteConfirmShoe.id));
      // Persist to localStorage so the storefront catalog state stays in sync
      localStorage.setItem(
        'vault_catalog_shoes',
        JSON.stringify(shoes.filter((s) => s.id !== deleteConfirmShoe.id)),
      );
      setSuccess(`Shoe ${deleteConfirmShoe.id} deleted`);
      setDeleteConfirmShoe(null);
      setDeleteConfirmOpen(false);
      setTimeout(() => setSuccess(null), 3000);
      onCatalogMutated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete shoe');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelDelete = () => {
    setDeleteConfirmShoe(null);
    setDeleteConfirmOpen(false);
  };

  const handleShoePublished = (newShoe: ShoeItem) => {
    setShoes((prev) => [newShoe, ...prev]);
    setUploadModalOpen(false);
    setSuccess(`Published ${newShoe.brand} ${newShoe.model}`);
    setTimeout(() => setSuccess(null), 3000);
    onCatalogMutated?.();
  };

  const filteredDeleteShoes = shoes.filter(
    (shoe) =>
      shoe.brand.toLowerCase().includes(deletePickerQuery.toLowerCase()) ||
      shoe.model.toLowerCase().includes(deletePickerQuery.toLowerCase()) ||
      shoe.colorway.toLowerCase().includes(deletePickerQuery.toLowerCase()),
  );

  const filteredOrders = orderStatusFilter === 'ALL'
    ? orders
    : orders.filter((o) => o.status === orderStatusFilter);

  return (
    <AnimatePresence>
      {authenticated ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex items-center justify-center p-6 sm:p-0"
          onClick={() => {}}
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            transition={{ type: 'spring', damping: 22, stiffness: 300 }}
            className="relative w-full max-w-4xl max-h-[95vh] rounded-3xl bg-surface border border-white/10 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between px-8 py-6 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-ink-700 flex items-center justify-center">
                  <Package className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h2 className="text-lg font-bold tracking-tighter text-white">Vault Admin</h2>
                  <p className="text-xs text-muted/60">Order &amp; catalog management</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={onBack}
                  className="w-9 h-9 rounded-full bg-white/10 backdrop-blur border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-all"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={handleLogout}
                  className="w-9 h-9 rounded-full bg-white/10 backdrop-blur border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-all"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="flex px-8 py-4 border-b border-white/10 bg-surface/50">
              {(['orders', 'catalog'] as const).map((tab) => {
                const active = activeTab === tab;
                const icon = tab === 'orders' ? <Package className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />;
                const label = tab === 'orders' ? 'Orders' : 'Catalog';
                const count = tab === 'orders' ? orders.length : shoes.length;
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

            {/* Status filter chip */}
            {orderStatusFilter !== 'ALL' && (
              <div className="flex items-center gap-2 mt-2 mb-4">
                <span className="text-[10px] font-bold text-white/50 uppercase">Showing:</span>
                <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${badgeStyle(orderStatusFilter)}`}>
                  {orderStatusFilter.charAt(0).toUpperCase() + orderStatusFilter.slice(1)}
                </span>
              </div>
            )}

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-8 md:p-12">
              {error && (
                <div className="mb-6 flex items-center gap-2 px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
                  <AlertCircle className="w-4 h-4" />
                  <span>{error}</span>
                </div>
              )}
              {success && (
                <div className="mb-6 flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{success}</span>
                </div>
              )}

              {/* Orders Tab */}
              {activeTab === 'orders' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <h3 className="text-xs font-bold tracking-widest text-white/70 uppercase">Incoming Orders</h3>
                      <select
                        value={orderStatusFilter}
                        onChange={(e) => setOrderStatusFilter(e.target.value as typeof orderStatusFilter)}
                        className="w-32 pl-2 pr-2 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-white/30 appearance-none cursor-pointer"
                      >
                        <option value="ALL">All Statuses</option>
                        <option value="pending">Pending</option>
                        <option value="confirmed">Confirmed</option>
                        <option value="shipped">Shipped</option>
                        <option value="delivered">Delivered</option>
                        <option value="cancelled">Cancelled</option>
                      </select>
                    </div>
                    <Button variant="ghost" size="sm" onClick={loadOrders} disabled={loading}>
                      <RefreshCw className="w-3 h-3 mr-2" />
                      {loading ? 'Refreshing…' : 'Refresh'}
                    </Button>
                  </div>
                  {loading && (
                    <div className="flex items-center justify-center py-8">
                      <RefreshCw className="w-6 h-6 animate-spin text-white" />
                    </div>
                  )}
                  {!loading && orders.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-6 backdrop-blur">
                        <Package className="w-8 h-8 text-white/40" />
                      </div>
                      <h3 className="text-lg font-bold text-white mb-2">No orders yet</h3>
                      <p className="text-muted max-w-xs mx-auto">Completed checkout orders will appear here.</p>
                    </div>
                  )}
                  {!loading && orders.length > 0 && (
                    <div className="rounded-xl border border-white/10 bg-white/3 overflow-hidden">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="border-b border-white/10 bg-white/5">
                            <th className="px-6 py-4 text-[10px] font-bold tracking-widest text-white/50 uppercase">Order Ref</th>
                            <th className="px-6 py-4 text-[10px] font-bold tracking-widest text-white/50 uppercase">Customer</th>
                            <th className="px-6 py-4 text-[10px] font-bold tracking-widest text-white/50 uppercase">Items</th>
                            <th className="px-6 py-4 text-[10px] font-bold tracking-widest text-white/50 uppercase">Total</th>
                            <th className="px-6 py-4 text-[10px] font-bold tracking-widest text-white/50 uppercase">Status</th>
                            <th className="px-6 py-4 text-[10px] font-bold tracking-widest text-white/50 uppercase">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {filteredOrders.map((order) => (
                            <tr key={order.id} className="hover:bg-white/5 transition-colors">
                              <td className="px-6 py-3 text-sm font-mono text-white">{order.orderRef}</td>
                              <td className="px-6 py-3 text-sm">
                                <div className="text-white font-medium">{order.customerName}</div>
                                <div className="text-xs text-muted">{order.customerEmail}</div>
                              </td>
                              <td className="px-6 py-3 text-sm text-muted">
                                {order.items.length} item{order.items.length !== 1 ? 's' : ''}
                              </td>
                              <td className="px-6 py-3 text-sm font-bold text-white">${order.total.toFixed(2)}</td>
                              <td className="px-6 py-3">
                                <select
                                  value={order.status}
                                  onChange={(e) => handleStatusChange(order, e.target.value)}
                                  className="w-full pl-2 pr-8 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-white/30 appearance-none cursor-pointer"
                                >
                                  {STATUS_OPTIONS.map((s) => (
                                    <option key={s.value} value={s.value}>
                                      {s.label}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="px-6 py-3 text-sm text-muted">
                                {new Date(order.createdAt).toLocaleDateString(undefined, {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Catalog Tab */}
              {activeTab === 'catalog' && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h3 className="text-xs font-bold tracking-widest text-white/70 uppercase">Catalog Shoes</h3>
                      <p className="text-xs text-muted">Manage price, badge, and availability for archived sneakers.</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button variant="primary" size="sm" onClick={() => setUploadModalOpen(true)}>
                        <Plus className="w-3 h-3 mr-2" />
                        Add New Sneaker
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        type="button"
                        onClick={handleOpenDeletePicker}
                        disabled={shoes.length === 0}
                        className="pointer-events-auto text-rose-400 border-rose-400/30 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3 h-3 mr-2" />
                        Delete Product
                      </Button>
                    </div>
                  </div>
                  {shoes.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-16 text-center">
                      <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-6 backdrop-blur">
                        <ShoppingBag className="w-8 h-8 text-white/40" />
                      </div>
                      <h3 className="text-lg font-bold text-white mb-2">No catalog shoes</h3>
                      <p className="text-muted max-w-xs mx-auto">Add your first sneaker via the upload button above.</p>
                    </div>
                  )}
                  {shoes.length > 0 && (
                    <div className="rounded-xl border border-white/10 bg-white/3 overflow-hidden">
                      <table className="w-full text-left">
                        <thead>
                          <tr className="border-b border-white/10 bg-white/5">
                            <th className="px-6 py-4 text-[10px] font-bold tracking-widest text-white/50 uppercase">Image</th>
                            <th className="px-6 py-4 text-[10px] font-bold tracking-widest text-white/50 uppercase">Shoe</th>
                            <th className="px-6 py-4 text-[10px] font-bold tracking-widest text-white/50 uppercase">Price</th>
                            <th className="px-6 py-4 text-[10px] font-bold tracking-widest text-white/50 uppercase">Badge</th>
                            <th className="px-6 py-4 text-[10px] font-bold tracking-widest text-white/50 uppercase">Sold Out</th>
                            <th className="px-6 py-4 text-[10px] font-bold tracking-widest text-white/50 uppercase">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {shoes.map((shoe) => (
                            <tr key={shoe.id} className="hover:bg-white/5 transition-colors">
                              <td className="px-6 py-3">
                                <img
                                  src={shoe.image}
                                  alt={shoe.model}
                                  className="w-12 h-12 rounded-lg object-cover bg-surface border border-white/10"
                                />
                              </td>
                              <td className="px-6 py-3 text-sm">
                                <div className="text-white font-medium">{shoe.brand}</div>
                                <div className="text-xs text-muted">{shoe.model}</div>
                                <div className="text-xs text-white/50 mt-1">{shoe.colorway}</div>
                              </td>
                              <td className="px-6 py-3 text-sm">
                                <input
                                  type="number"
                                  value={shoe.price}
                                  onChange={(e) => handleShoeUpdate(shoe, 'price', e.target.value)}
                                  step="0.01"
                                  min="0"
                                  className="w-24 pl-2 pr-2 py-1.5 rounded-lg bg-white/5 border border-white/10 text-white text-xs font-mono focus:outline-none focus:border-white/30"
                                />
                              </td>
                              <td className="px-6 py-3 text-sm">
                                <select
                                  value={shoe.badge || ''}
                                  onChange={(e) => handleShoeUpdate(shoe, 'badge', e.target.value)}
                                  className="w-full pl-2 pr-2 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-white focus:outline-none focus:border-white/30 appearance-none cursor-pointer"
                                >
                                  {BADGE_OPTIONS.map((b) => (
                                    <option key={b.value} value={b.value}>
                                      {b.label}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="px-6 py-3 text-sm">
                                <button
                                  onClick={() => handleShoeUpdate(shoe, 'soldOut', !soldOutShoes.has(shoe.id))}
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
                                    soldOutShoes.has(shoe.id)
                                      ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                                      : 'bg-white/5 border border-white/10 text-white/50 hover:text-white hover:border-white/30'
                                  }`}
                                  title={soldOutShoes.has(shoe.id) ? 'Mark as available' : 'Mark as sold out'}
                                >
                                  {soldOutShoes.has(shoe.id) ? <X className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                                </button>
                              </td>
                              <td className="px-6 py-3 text-sm flex gap-2">
                                {deletingId === shoe.id && (
                                  <div className="flex items-center gap-2 px-3 py-1 rounded bg-rose-500/20 border border-rose-500/30 text-rose-400 text-xs">
                                    <span>Delete this shoe?</span>
                                    <Button variant="ghost" size="sm" onClick={confirmDeleteShoe} className="text-rose-400 hover:bg-rose-500/30">
                                      Yes
                                    </Button>
                                    <Button variant="ghost" size="sm" onClick={cancelDeleteShoe} className="text-white hover:bg-white/10">
                                      No
                                    </Button>
                                  </div>
                                )}
                                {deletingId !== shoe.id && (
                                  <>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => {}}
                                      className="text-white/70 hover:text-white hover:bg-white/5 p-1"
                                      title="Edit details"
                                    >
                                      <Edit className="w-3 h-3" />
                                    </Button>
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => handleDeleteShoe(shoe.id)}
                                      className="text-white/50 hover:text-rose-400 hover:bg-rose-500/10 p-1"
                                      title="Delete"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </Button>
                                  </>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex items-center justify-center p-6 sm:p-12"
          onClick={() => {}}
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.92, opacity: 0 }}
            transition={{ type: 'spring', damping: 22, stiffness: 300 }}
            className="relative w-full max-w-sm rounded-3xl bg-surface border border-white/10 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-8 py-6 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-ink-700 flex items-center justify-center">
                  <Lock className="w-5 h-5 text-white" />
                </div>
                <h2 className="text-lg font-bold tracking-tighter text-white">Admin Access</h2>
              </div>
              <button
                onClick={onBack}
                className="w-9 h-9 rounded-full bg-white/10 backdrop-blur border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-8 md:p-12 text-center space-y-8">
              <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-4 backdrop-blur">
                <Key className="w-8 h-8 text-white/50" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Enter Admin PIN</h3>
              <p className="text-muted text-sm max-w-xs mx-auto">
                Protected area — enter the vault admin pin to manage orders and catalog.
              </p>
              <form onSubmit={handlePinSubmit} className="space-y-3">
                <div className="relative">
                  <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
                  <input
                    type="password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="••••"
                    className="w-full pl-9 pr-4 py-3.5 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 placeholder:text-white/30 transition-all"
                    maxLength={10}
                  />
                </div>
                {pinError && (
                  <div className="flex items-center gap-2 text-xs text-rose-400 animate-pulse">
                    <AlertCircle className="w-3 h-3" />
                    <span>Incorrect PIN</span>
                  </div>
                )}
                <Button type="submit" variant="primary" className="w-full">
                  <ArrowRight className="w-4 h-4 mr-2" />
                  Unlock Vault
                </Button>
              </form>
              <button
                onClick={onBack}
                className="text-xs font-medium text-white/50 hover:text-white transition-colors"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}

      {/* Admin Upload Modal (for adding new sneakers) */}
      <AdminUploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onShoePublished={handleShoePublished}
      />

      {/* Delete Product Picker Modal */}
      {deletePickerOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-6 sm:p-12"
          onClick={() => setDeletePickerOpen(false)}
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.92, opacity: 0, y: 20 }}
            transition={{ type: 'spring', damping: 22, stiffness: 300 }}
            className="relative w-full max-w-2xl max-h-[90vh] rounded-3xl bg-surface border border-white/10 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-8 py-6 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-ink-700 flex items-center justify-center">
                  <Trash2 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-lg font-bold tracking-tighter text-white">Delete Product</h3>
                  <p className="text-xs text-muted/60">Select a sneaker to remove from the vault catalog.</p>
                </div>
              </div>
              <button
                onClick={() => setDeletePickerOpen(false)}
                className="w-9 h-9 rounded-full bg-white/10 backdrop-blur border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-8 md:p-12 overflow-y-auto">
              {/* Search input */}
              <div className="mb-6 relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
                <input
                  type="text"
                  value={deletePickerQuery}
                  onChange={handleDeletePickerSearch}
                  placeholder="Search brand, model, or colorway…"
                  className="w-full pl-9 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 transition-all"
                />
              </div>

              {/* Picker list */}
              <div className="space-y-3">
                {filteredDeleteShoes.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="w-12 h-12 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mb-4 backdrop-blur">
                      <Trash2 className="w-6 h-6 text-white/40" />
                    </div>
                    <p className="text-muted text-sm">{deletePickerQuery ? 'No matching shoes found.' : 'No shoes available to delete.'}</p>
                  </div>
                ) : (
                  filteredDeleteShoes.map((shoe) => {
                    const isSelected = deletePickerSelected === shoe.id;
                    return (
                      <button
                        key={shoe.id}
                        onClick={() => handleSelectDeleteShoe(shoe)}
                        className={`flex items-center gap-4 px-4 py-3 rounded-xl border transition-all ${
                          isSelected
                            ? 'bg-white/5 border-white/20 shadow-[0_0_0_2px_rgba(255,255,255,0.2)]'
                            : 'border-white/10 hover:bg-white/5 hover:border-white/30'
                        }`}
                      >
                        <img
                          src={shoe.image}
                          alt={shoe.model}
                          className="w-12 h-12 rounded-lg object-cover bg-surface border border-white/10 flex-shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-white font-medium text-sm">{shoe.brand}</div>
                          <div className="text-xs text-white/70">{shoe.model}</div>
                          <div className="text-xs text-muted/60 mt-0.5">{shoe.colorway}</div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <div className="text-sm font-bold text-white">${shoe.price}</div>
                          {isSelected && (
                            <div className="w-3 h-3 rounded-full bg-emerald-400 border-2 border-surface mt-1" />
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Action buttons */}
              <div className="mt-8 flex items-center justify-end gap-3">
                <Button variant="ghost" size="sm" onClick={() => setDeletePickerOpen(false)}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleConfirmDelete}
                  disabled={!deletePickerSelected}
                  className="text-rose-400 border-rose-400/30 hover:bg-rose-500/10"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete Selected
                </Button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirmOpen && deleteConfirmShoe && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-[9999] bg-black/80 backdrop-blur-sm flex items-center justify-center p-6 sm:p-12"
          onClick={handleCancelDelete}
        >
          <motion.div
            initial={{ scale: 0.92, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.92, opacity: 0, y: 20 }}
            transition={{ type: 'spring', damping: 22, stiffness: 300 }}
            className="relative w-full max-w-md rounded-3xl bg-surface border border-white/10 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-8 py-6 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-rose-500/10 flex items-center justify-center">
                  <Trash2 className="w-5 h-5 text-rose-400" />
                </div>
                <div>
                  <h3 className="text-lg font-bold tracking-tighter text-white">Confirm Deletion</h3>
                  <p className="text-xs text-muted/60">This cannot be undone.</p>
                </div>
              </div>
              <button
                onClick={handleCancelDelete}
                className="w-9 h-9 rounded-full bg-white/10 backdrop-blur border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-8 md:p-12 text-center">
              <div className="flex items-center justify-center mb-6">
                <img
                  src={deleteConfirmShoe.image}
                  alt={deleteConfirmShoe.model}
                  className="w-24 h-24 rounded-2xl object-cover bg-surface border border-white/10"
                />
              </div>
              <div className="mb-2">
                <div className="text-xs font-bold tracking-widest text-white/70 uppercase">{deleteConfirmShoe.brand}</div>
                <div className="text-xl font-bold text-white">{deleteConfirmShoe.model}</div>
                <div className="text-xs text-muted mt-1">{deleteConfirmShoe.colorway}</div>
              </div>
              <p className="text-muted text-sm mb-8">
                Are you sure you want to remove <span className="text-white font-medium">"{deleteConfirmShoe.colorway}"</span> from the vault catalog?
              </p>

              <div className="flex items-center justify-end gap-3">
                <Button variant="ghost" size="sm" onClick={handleCancelDelete}>
                  Cancel
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  loading={loading}
                  onClick={handleExecuteDelete}
                  className="text-rose-400 border-rose-400/30 hover:bg-rose-500/10 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-4 h-4 mr-2" />
                  {loading ? 'Deleting…' : 'Delete'}
                </Button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function badgeStyle(status: string): string {
  const styles: Record<string, string> = {
    pending: 'text-amber-400 border-amber-400/20 bg-amber-400/10',
    confirmed: 'text-blue-400 border-blue-400/20 bg-blue-400/10',
    shipped: 'text-cyan-400 border-cyan-400/20 bg-cyan-400/10',
    delivered: 'text-emerald-400 border-emerald-400/20 bg-emerald-400/10',
    cancelled: 'text-rose-400 border-rose-400/20 bg-rose-400/10',
  };
  return styles[status] || 'text-white border-white/20 bg-white/10';
}

export default AdminDashboard;
