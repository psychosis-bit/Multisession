import { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Upload,
  Image,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Key,
  Lock,
  ArrowRight,
} from 'lucide-react';
import { ShoeItem, ShoeCategory } from '@/types/shoe';
import {
  AdminUploadModalProps,
  AdminFormData,
  isAdminAuthenticated,
  setAdminAuthenticated,
  UploadProgress,
} from '@/types/admin';
import {
  uploadShoeImage,
  createShoeListing,
  getLocalCategories,
} from '@/services/shoeService';
import Button from '@/components/ui/Button';
import Badge from '@/components/ui/Badge';
import Card from '@/components/ui/Card';

const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_SIZE_MB = 5;
const US_SIZES = [
  'US 6', 'US 6.5', 'US 7', 'US 7.5', 'US 8', 'US 8.5', 'US 9', 'US 9.5',
  'US 10', 'US 10.5', 'US 11', 'US 11.5', 'US 12', 'US 13',
];
const BADGE_OPTIONS: (ShoeItem['badge'] | '')[] = ['', 'GRAIL', 'LIMITED', 'ARCHIVE', 'NEW DROP'];

const initialFormData: AdminFormData = {
  brand: '',
  model: '',
  colorway: '',
  category: 'Sneakers',
  price: 0,
  badge: '',
  sku: '',
  releaseYear: new Date().getFullYear(),
  materials: '',
  fitNote: '',
  sizes: [],
  accentColor: '#EF4444',
  story: '',
};

export function AdminUploadModal({
  isOpen,
  onClose,
  onShoePublished,
}: AdminUploadModalProps) {
  const [authenticated, setAuthenticated] = useState<boolean>(isAdminAuthenticated());
  const [pin, setPin] = useState('');
  const [adminPin, setAdminPin] = useState<string>('');
  const [pinError, setPinError] = useState(false);
  const [activeTab, setActiveTab] = useState<'form' | 'success'>('form');

  // Form state
  const [form, setForm] = useState<AdminFormData>(() => ({ ...initialFormData }));
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<ShoeCategory[]>([]);

  const imageInputRef = useRef<HTMLInputElement>(null);

  // Load categories on mount
  useEffect(() => {
    setCategories(getLocalCategories());
  }, []);

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      const storedPin = sessionStorage.getItem('vault_admin_pin') || '';
      setAuthenticated(isAdminAuthenticated());
      setAdminPin(isAdminAuthenticated() ? storedPin : '');
      setForm({ ...initialFormData });
      setImageFile(null);
      setImagePreview(null);
      setDragActive(false);
      setIsUploading(false);
      setUploadProgress(null);
      setError(null);
      setActiveTab('form');
      setPin('');
      setPinError(false);
    }
  }, [isOpen]);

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
        sessionStorage.removeItem('vault_admin_pin');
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
      setAdminPin(pin);
      setPin('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to verify admin PIN');
      setPinError(true);
    }
  };

  const handleLogout = () => {
    setAuthenticated(false);
    setAdminAuthenticated(false);
    setAdminPin('');
    onClose();
  };

  const setField = <K extends keyof AdminFormData>(key: K, value: AdminFormData[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processImageFile(file);
  };

  const processImageFile = (file: File) => {
    if (!ACCEPTED_IMAGE_TYPES.includes(file.type)) {
      setError('Only JPG, PNG, and WebP images are allowed.');
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_MB * 1024 * 1024) {
      setError(`Image must be smaller than ${MAX_IMAGE_SIZE_MB} MB.`);
      return;
    }
    setError(null);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processImageFile(file);
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  const toggleSize = (size: string) => {
    setForm((prev) => {
      const has = prev.sizes.includes(size);
      return {
        ...prev,
        sizes: has ? prev.sizes.filter((s) => s !== size) : [...prev.sizes, size],
      };
    });
  };

  const isSizeSelected = (size: string) => form.sizes.includes(size);

  const validateForm = (): boolean => {
    if (!form.brand.trim()) { setError('Brand is required.'); return false; }
    if (!form.model.trim()) { setError('Model name is required.'); return false; }
    if (!form.colorway.trim()) { setError('Colorway is required.'); return false; }
    if (!form.price || form.price <= 0) { setError('Enter a valid price.'); return false; }
    if (!form.releaseYear) { setError('Release year is required.'); return false; }
    if (!form.materials.trim()) { setError('List at least one material.'); return false; }
    if (!form.story.trim()) { setError('Design story is required.'); return false; }
    if (form.sizes.length === 0) { setError('Select at least one size.'); return false; }
    if (!imageFile) { setError('Please upload a shoe image.'); return false; }
    setError(null);
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsUploading(true);
    setUploadProgress({ loaded: 0, total: 100, percentage: 0 });
    setError(null);

    try {
      // Step 1: Upload image
      const imageUrl = await uploadShoeImage(imageFile!, adminPin);

      // Step 2: Build shoe item
      const newShoe: Omit<ShoeItem, 'id'> = {
        brand: form.brand.trim(),
        model: form.model.trim(),
        colorway: form.colorway.trim(),
        category: form.category,
        releaseYear: form.releaseYear,
        price: form.price,
        image: imageUrl,
        accentColor: form.accentColor,
        sizes: [...form.sizes],
        materials: form.materials
          .split(',')
          .map((m) => m.trim())
          .filter(Boolean),
        story: form.story.trim(),
        badge: form.badge || undefined,
        sku: form.sku.trim() || undefined,
        fitNote: (form.fitNote.trim() || undefined) as ShoeItem['fitNote'],
      };

      // Step 3: Create listing
      const created = await createShoeListing(newShoe, adminPin);

      setUploadProgress({ loaded: 100, total: 100, percentage: 100 });
      setActiveTab('success');

      // Notify parent so catalog updates immediately
      onShoePublished(created);
    } catch (err) {
      setIsUploading(false);
      setUploadProgress(null);
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.');
    }
  };

  const handlePublishAnother = () => {
    setForm({ ...initialFormData });
    setImageFile(null);
    setImagePreview(null);
    setDragActive(false);
    setIsUploading(false);
    setUploadProgress(null);
    setError(null);
    setActiveTab('form');
    if (imageInputRef.current) imageInputRef.current.value = '';
  };

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        className="fixed inset-0 z-[9999] bg-black/95 backdrop-blur-md flex items-center justify-center p-6 sm:p-12"
        onClick={onClose}
      >
        <motion.div
          initial={{ scale: 0.92, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          exit={{ scale: 0.92, opacity: 0, y: 20 }}
          transition={{ type: 'spring', damping: 22, stiffness: 300 }}
          className="relative w-full max-w-2xl max-h-[95vh] rounded-3xl bg-surface border border-white/10 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="px-8 py-6 border-b border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-ink-700 flex items-center justify-center">
                <Upload className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-lg font-bold tracking-tighter text-white">
                  {authenticated ? 'Publish New Sneaker' : 'Admin Access'}
                </h2>
                <p className="text-xs text-muted/60">Vault Archive Admin</p>
              </div>
            </div>
            <button
              onClick={authenticated ? handleLogout : onClose}
              className="w-10 h-10 rounded-full bg-white/10 backdrop-blur border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-8 md:p-12">
            {/* PIN Gate */}
            {!authenticated && (
              <Card className="max-w-sm mx-auto py-12">
                <div className="text-center space-y-8">
                  <div className="w-16 h-16 rounded-full bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-4 backdrop-blur">
                    <Lock className="w-8 h-8 text-white/50" />
                  </div>
                  <h3 className="text-xl font-bold text-white mb-2">Enter Admin PIN</h3>
                  <p className="text-muted text-sm max-w-xs mx-auto">
                    Protected area — enter the vault admin pin to publish new sneakers.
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
                    onClick={onClose}
                    className="text-xs font-medium text-white/50 hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                </div>
              </Card>
            )}

            {/* Upload Form */}
            {authenticated && activeTab === 'form' && (
              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="text-center mb-2">
                  <Badge variant="neutral">Admin Upload</Badge>
                </div>

                {/* Image Upload */}
                <Card
                  hoverable
                  className="relative group cursor-pointer"
                  padding="none"
                >
                  <div
                    className={`relative h-64 rounded-xl overflow-hidden border-2 dashed transition-all duration-300 ${
                      dragActive
                        ? 'border-white/40 bg-white/5'
                        : 'border-white/10 bg-surface/30 hover:border-white/30'
                    }`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                  >
                    <input
                      ref={imageInputRef}
                      type="file"
                      accept={ACCEPTED_IMAGE_TYPES.join(',')}
                      onChange={handleImageSelect}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                    />
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      {imagePreview ? (
                        <img
                          src={imagePreview}
                          alt="Preview"
                          className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                        />
                      ) : (
                        <>
                          <Upload className="w-10 h-10 text-white/40 mb-3" />
                          <p className="text-sm text-white/60">
                            Drag & drop JPG/PNG/WebP or click to browse
                          </p>
                          <p className="text-xs text-white/40 mt-1">
                            Max {MAX_IMAGE_SIZE_MB} MB
                          </p>
                        </>
                      )}
                    </div>
                    {imagePreview && (
                      <button
                        type="button"
                        onClick={removeImage}
                        className="absolute top-3 right-3 w-8 h-8 rounded-full bg-red-500/90 text-white flex items-center justify-center hover:bg-red-500 transition-colors"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                    {dragActive && (
                      <div className="absolute inset-0 bg-white/10 backdrop-blur flex items-center justify-center">
                        <p className="text-white font-medium">Drop to upload</p>
                      </div>
                    )}
                  </div>
                </Card>

                {error && (
                  <div className="flex items-center gap-2 px-4 py-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
                    <AlertCircle className="w-4 h-4" />
                    <span>{error}</span>
                  </div>
                )}

                {/* Basic Info Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-xs font-bold tracking-wider text-white/70 uppercase">
                      <Image className="w-3 h-3" /> Brand
                    </label>
                    <input
                      type="text"
                      value={form.brand}
                      onChange={(e) => setField('brand', e.target.value)}
                      placeholder="e.g. Nike"
                      className="w-full pl-4 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 placeholder:text-white/30 transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-xs font-bold tracking-wider text-white/70 uppercase">
                      Model
                    </label>
                    <input
                      type="text"
                      value={form.model}
                      onChange={(e) => setField('model', e.target.value)}
                      placeholder="e.g. Air Max 95"
                      className="w-full pl-4 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 placeholder:text-white/30 transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-xs font-bold tracking-wider text-white/70 uppercase">
                      Colorway
                    </label>
                    <input
                      type="text"
                      value={form.colorway}
                      onChange={(e) => setField('colorway', e.target.value)}
                      placeholder="e.g. Neon"
                      className="w-full pl-4 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 placeholder:text-white/30 transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-xs font-bold tracking-wider text-white/70 uppercase">
                      Category
                    </label>
                    <select
                      value={form.category}
                      onChange={(e) => setField('category', e.target.value as ShoeCategory)}
                      className="w-full pl-4 pr-10 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 transition-all appearance-none cursor-pointer"
                    >
                      {categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-xs font-bold tracking-wider text-white/70 uppercase">
                      Price ($)
                    </label>
                    <input
                      type="number"
                      value={form.price}
                      onChange={(e) => setField('price', parseFloat(e.target.value) || 0)}
                      min="0"
                      step="0.01"
                      placeholder="0.00"
                      className="w-full pl-4 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 placeholder:text-white/30 transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-xs font-bold tracking-wider text-white/70 uppercase">
                      Release Year
                    </label>
                    <input
                      type="number"
                      value={form.releaseYear}
                      onChange={(e) => setField('releaseYear', parseInt(e.target.value, 10) || new Date().getFullYear())}
                      min="1900"
                      max={new Date().getFullYear() + 1}
                      className="w-full pl-4 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 transition-all"
                    />
                  </div>
                </div>

                {/* SKU & Badge & Accent */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-xs font-bold tracking-wider text-white/70 uppercase">
                      SKU
                    </label>
                    <input
                      type="text"
                      value={form.sku}
                      onChange={(e) => setField('sku', e.target.value)}
                      placeholder="e.g. DJ6188-100"
                      className="w-full pl-4 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 placeholder:text-white/30 transition-all"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-xs font-bold tracking-wider text-white/70 uppercase">
                      Badge
                    </label>
                    <select
                      value={form.badge}
                      onChange={(e) => setField('badge', e.target.value as ShoeItem['badge'] | '')}
                      className="w-full pl-4 pr-10 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 transition-all appearance-none cursor-pointer"
                    >
                      {BADGE_OPTIONS.map((b) => (
                        <option key={b} value={b}>
                          {b || 'None'}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-xs font-bold tracking-wider text-white/70 uppercase">
                      Accent Color
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        type="color"
                        value={form.accentColor}
                        onChange={(e) => setField('accentColor', e.target.value)}
                        className="w-10 h-10 rounded-xl border-none bg-transparent cursor-pointer"
                      />
                      <span className="text-xs font-mono text-white/60">{form.accentColor}</span>
                    </div>
                  </div>
                </div>

                {/* Materials */}
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-xs font-bold tracking-wider text-white/70 uppercase">
                    Materials (comma-separated)
                  </label>
                  <textarea
                    value={form.materials}
                    onChange={(e) => setField('materials', e.target.value)}
                    rows={2}
                    placeholder="e.g. Primeknit, TPU, Rubber, Textile"
                    className="w-full pl-4 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 placeholder:text-white/30 transition-all"
                  />
                </div>

                {/* Fit Note */}
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-xs font-bold tracking-wider text-white/70 uppercase">
                    Fit Note
                  </label>
                  <textarea
                    value={form.fitNote}
                    onChange={(e) => setField('fitNote', e.target.value)}
                    rows={2}
                    placeholder="e.g. Runs true to size"
                    className="w-full pl-4 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 placeholder:text-white/30 transition-all"
                  />
                </div>

                {/* Story */}
                <div className="space-y-2">
                  <label className="flex items-center gap-2 text-xs font-bold tracking-wider text-white/70 uppercase">
                    Design Story
                  </label>
                    <textarea
                    value={form.story}
                    onChange={(e) => setField('story', e.target.value)}
                    rows={4}
                    placeholder="Tell the story behind this shoe…"
                    className="w-full pl-4 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white/30 focus:ring-1 focus:ring-white/20 placeholder:text-white/30 transition-all"
                  />
                </div>

                {/* Sizes */}
                <div className="space-y-3">
                  <label className="flex items-center gap-2 text-xs font-bold tracking-wider text-white/70 uppercase">
                    US Sizes
                  </label>
                  <div className="grid grid-cols-7 gap-2">
                    {US_SIZES.map((size) => (
                      <button
                        key={size}
                        type="button"
                        onClick={() => toggleSize(size)}
                        className={`aspect-square rounded-xl flex items-center justify-center text-xs font-medium transition-all border ${
                          isSizeSelected(size)
                            ? 'bg-white text-ink-900 border-white shadow-[0_0_20px_rgba(255,255,255,0.4)]'
                            : 'bg-white/5 border-white/10 text-white hover:bg-white/10 hover:border-white/40'
                        }`}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-white/50">{form.sizes.length} selected</p>
                </div>

                {/* Submit */}
                <div className="pt-4">
                  {isUploading ? (
                    <Button type="submit" variant="primary" loading className="w-full" disabled>
                      <Loader2 className="w-4 h-4 mr-2" />
                      Uploading {Math.round(uploadProgress?.percentage || 0)}%…
                    </Button>
                  ) : (
                    <Button type="submit" variant="primary" className="w-full">
                      Publish to Vault <ArrowRight className="w-4 h-4 ml-2" />
                    </Button>
                  )}
                </div>
              </form>
            )}

            {/* Success */}
            {authenticated && activeTab === 'success' && (
              <Card className="max-w-sm mx-auto py-12">
                <div className="text-center space-y-6">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center mx-auto backdrop-blur">
                    <CheckCircle2 className="w-8 h-8 text-emerald-400" />
                  </div>
                  <h3 className="text-xl font-bold text-white">Published!</h3>
                  <p className="text-muted text-sm max-w-xs mx-auto">
                    The sneaker has been added to the archive catalog.
                  </p>
                  <div className="flex gap-3">
                    <Button variant="outline" onClick={handlePublishAnother} className="flex-1">
                      Publish Another
                    </Button>
                    <Button variant="ghost" onClick={onClose} className="flex-1">
                      Done
                    </Button>
                  </div>
                </div>
              </Card>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

export default AdminUploadModal;
