import { useEffect, useState, useCallback, useMemo } from 'react';
import { motion, useScroll, useMotionValue, useTransform } from 'framer-motion';
import { Sparkles, ShoppingBag } from 'lucide-react';
import {
  fadeInUp,
  heroTitle,
  heroSubtitle,
  heroCTA,
  heroScrollIndicator,
  staggerContainer,
  hoverLift,
  tapScaleDown,
} from '@/styles/motion';
import { SHOES, BRANDS } from '@/data/shoes';
import type { ShoeItem, ShoeCategory, BagItem } from '@/types/shoe';
import { FilterBar } from '@/components/catalog/FilterBar';
import { ShoeGrid } from '@/components/catalog/ShoeGrid';
import { SpotlightBanner } from '@/components/catalog/SpotlightBanner';
import { ShoeDetailModal } from '@/components/modal/ShoeDetailModal';
import { VaultBagDrawer } from '@/components/bag/VaultBagDrawer';
import { CheckoutModal } from '@/components/checkout/CheckoutModal';

// ============================================
// Types & Constants
// ============================================

interface FilterState {
  brand: string;
  category: ShoeCategory | 'ALL';
  query: string;
  sort: string;
}

// ============================================
// Helper Functions
// ============================================

function applyFilters(shoes: ShoeItem[], filters: FilterState): ShoeItem[] {
  let result = shoes.filter((s) => {
    const brandMatch = filters.brand === 'ALL' || s.brand === filters.brand;
    const catMatch = filters.category === 'ALL' || s.category === filters.category;
    const qMatch =
      filters.query === ''
        ? true
        : `${s.brand} ${s.model} ${s.colorway}`.toLowerCase().includes(filters.query.toLowerCase());
    return brandMatch && catMatch && qMatch;
  });

  switch (filters.sort) {
    case 'price-asc':
      result.sort((a, b) => a.price - b.price);
      break;
    case 'price-desc':
      result.sort((a, b) => b.price - a.price);
      break;
    case 'newest':
      result.sort((a, b) => b.releaseYear - a.releaseYear);
      break;
    default:
      // Featured: GRAIL first, then LIMITED, then NEW DROP, then ARCHIVE, then none
      const badgeOrder: Record<string, number> = { GRAIL: 0, LIMITED: 1, 'NEW DROP': 2, ARCHIVE: 3 };
      result.sort((a, b) => (badgeOrder[a.badge || ''] ?? 4) - (badgeOrder[b.badge || ''] ?? 4));
      break;
  }
  return result;
}

function loadBagFromStorage(): BagItem[] {
  try {
    const stored = localStorage.getItem('vault-bag');
    if (!stored) return [];
    const parsed = JSON.parse(stored);
    // Validate parsed data structure
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item): item is BagItem => {
      return (
        item &&
        typeof item === 'object' &&
        typeof item.shoe === 'object' &&
        item.shoe !== null &&
        typeof item.shoe.id === 'string' &&
        typeof item.size === 'string' &&
        typeof item.quantity === 'number' &&
        item.quantity > 0
      );
    });
  } catch {
    // Ignore parse errors, return empty array
    return [];
  }
}

function saveBagToStorage(items: BagItem[]): void {
  localStorage.setItem('vault-bag', JSON.stringify(items));
}

function findMatchingBagItem(items: BagItem[], shoe: ShoeItem, size: string): number {
  return items.findIndex((item) => item.shoe.id === shoe.id && item.size === size);
}

function calculateSubtotal(items: BagItem[]): number {
  return items.reduce((sum, item) => sum + item.shoe.price * item.quantity, 0);
}

// ============================================
// Main App Component
// ============================================

export function App() {
  // --- Hero State ---
  const [heroShoeIndex, setHeroShoeIndex] = useState(0);
  const heroImages = [
    '/shoes/nike-air-jordan-1-chicago.jpg',
    '/shoes/adidas-samba-lt-sonntag.jpg',
    '/shoes/new-balance-990v6-grey.jpg',
  ];
  const heroAccents = ['#EF4444', '#D4A574', '#808080'];

  // Scroll-based parallax for hero
  const { scrollY: _scrollY } = useScroll();
  const scrollYProgress = useMotionValue(0);
  const parallaxY = useTransform(scrollYProgress, [0, 1], [0, 150]);
  const opacity = useTransform(scrollYProgress, [0, 0.5, 1], [1, 0.5, 0]);

  useEffect(() => {
    const handleScroll = () => {
      const maxScroll = window.innerHeight;
      scrollYProgress.set(Math.min(window.scrollY / maxScroll, 1));
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [scrollYProgress]);

  // Auto-rotate hero shoe
  useEffect(() => {
    const interval = setInterval(() => {
      setHeroShoeIndex((prev) => (prev + 1) % heroImages.length);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  // --- Filter State ---
  const [filters, setFilters] = useState<FilterState>({
    brand: 'ALL',
    category: 'ALL',
    query: '',
    sort: 'featured',
  });

  const handleFilterChange = useCallback((newFilters: FilterState) => {
    setFilters(newFilters);
    // Scroll to catalog section
    const catalogSection = document.getElementById('catalog');
    if (catalogSection) {
      catalogSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  // --- Modal State ---
  const [selectedShoe, setSelectedShoe] = useState<ShoeItem | null>(null);

  const openShoeDetail = useCallback((shoe: ShoeItem) => {
    setSelectedShoe(shoe);
  }, []);

  const closeShoeDetail = useCallback(() => {
    setSelectedShoe(null);
  }, []);

  // --- Bag State ---
  const [bagItems, setBagItems] = useState<BagItem[]>(() => loadBagFromStorage());
  const [isBagOpen, setIsBagOpen] = useState(false);

  // Persist bag to localStorage
  useEffect(() => {
    saveBagToStorage(bagItems);
  }, [bagItems]);

  const handleAddToBagFromCard = useCallback((shoe: ShoeItem) => {
    // For card add-to-bag, use first available size
    const size = shoe.sizes[0];
    setBagItems((prev) => {
      const matchIndex = findMatchingBagItem(prev, shoe, size);
      if (matchIndex >= 0) {
        const updated = [...prev];
        updated[matchIndex] = { ...updated[matchIndex], quantity: updated[matchIndex].quantity + 1 };
        return updated;
      }
      return [...prev, { shoe, size, quantity: 1 }];
    });
    setIsBagOpen(true);
  }, []);

  const handleAddToBagFromModal = useCallback((shoe: ShoeItem, size: string) => {
    setBagItems((prev) => {
      const matchIndex = findMatchingBagItem(prev, shoe, size);
      if (matchIndex >= 0) {
        const updated = [...prev];
        updated[matchIndex] = { ...updated[matchIndex], quantity: updated[matchIndex].quantity + 1 };
        return updated;
      }
      return [...prev, { shoe, size, quantity: 1 }];
    });
    setIsBagOpen(true);
    closeShoeDetail();
  }, [closeShoeDetail]);

  const handleRemoveFromBag = useCallback((item: BagItem) => {
    setBagItems((prev) => prev.filter((i) => i !== item));
  }, []);

  const handleQuantityChange = useCallback((item: BagItem, delta: number) => {
    setBagItems((prev) =>
      prev.map((i) => {
        if (i.shoe.id === item.shoe.id && i.size === item.size) {
          const newQty = Math.max(1, i.quantity + delta);
          return { ...i, quantity: newQty };
        }
        return i;
      })
    );
  }, []);

  // --- Checkout State ---
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [lastOrderId, setLastOrderId] = useState<string | null>(null);

  const handleReserveOrder = useCallback(() => {
    // Open checkout modal instead of directly reserving
    setIsBagOpen(false);
    setIsCheckoutOpen(true);
  }, []);

  const handleOrderComplete = useCallback((orderId: string) => {
    // Clear the active bag in localStorage
    setBagItems([]);
    // Save completed order ID for confirmation toast
    setLastOrderId(orderId);
    // Close checkout modal
    setIsCheckoutOpen(false);
    // Clear order ID after a delay
    setTimeout(() => setLastOrderId(null), 5000);
  }, []);

  // --- Derived State ---
  const filteredShoes = useMemo(() => applyFilters(SHOES, filters), [SHOES, filters]);

  // Spotlight shoe: pick a GRAIL shoe, fallback to first shoe
  const spotlightShoe = useMemo(() => {
    const grail = SHOES.find((s) => s.badge === 'GRAIL');
    return grail || SHOES[0];
  }, []);

  const bagItemCount = useMemo(() => bagItems.reduce((sum, item) => sum + item.quantity, 0), [bagItems]);
  const bagSubtotal = useMemo(() => calculateSubtotal(bagItems), [bagItems]);

  // --- Render ---
  return (
    <div className="min-h-screen bg-ink-900 text-white overflow-x-hidden">
      {/* ===================== HERO SECTION ===================== */}
      <section className="relative min-h-screen w-full flex items-center justify-center">
        {/* Ambient background layers */}
        <div className="absolute inset-0 -z-20">
          <motion.div
            className="absolute inset-0 bg-gradient-to-br from-red-500/10 via-transparent to-amber-500/10"
            animate={{ opacity: [0.3, 0.6, 0.3], scale: [1, 1.1, 1] }}
            transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
          />
          <motion.div
            className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 via-transparent to-cyan-500/10"
            animate={{ opacity: [0.2, 0.4, 0.2], scale: [1, 1.15, 1] }}
            transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut', delay: 2 }}
          />
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-transparent via-ink-900/50 to-ink-900" />
        </div>

        {/* Grid pattern overlay */}
        <div
          className="absolute inset-0 -z-10 opacity-5"
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fillRule='evenodd'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z' fill='%23ffffff' fillOpacity='0.05'/%3E%3C/g%3E%3C/svg%3E")`,
            backgroundSize: '60px 60px',
          }}
        />

        {/* Animated orbiting particles */}
        <ParticlesField className="absolute inset-0 -z-5" count={30} />

        {/* Main hero content */}
        <motion.div
          className="relative z-10 w-full max-w-7xl mx-auto px-4 py-20 flex flex-col items-center"
          variants={staggerContainer}
          initial="hidden"
          animate="show"
        >
          {/* Badge */}
          <motion.span
            variants={fadeInUp}
            className="mb-6 flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 backdrop-blur text-xs font-semibold tracking-widest uppercase text-white/70"
          >
            <motion.span
              animate={{ scale: [1, 1.2, 1], opacity: [0.6, 1, 0.6] }}
              transition={{ duration: 2, repeat: Infinity }}
              className="w-1.5 h-1.5 rounded-full bg-emerald-400"
            />
            <span>MULTI-BRAND ARCHIVE</span>
            <span className="w-1 h-1 rounded-full bg-white/30" />
            <span>CURATED VAULT</span>
          </motion.span>

          {/* Main Title */}
          <motion.h1
            variants={heroTitle}
            className="text-5xl md:text-7xl lg:text-9xl font-bold tracking-tighter uppercase text-center leading-[0.95] max-w-[90ch] mx-auto"
          >
            <span className="block">FOOTWEAR</span>
            <span className="block bg-gradient-to-r from-white via-amber-300 to-emerald-300 bg-clip-text text-transparent">
              ARCHIVE
            </span>
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            variants={heroSubtitle}
            className="mt-6 text-lg md:text-xl lg:text-2xl text-muted/90 max-w-2xl text-center leading-relaxed"
          >
            A niche, jaw-dropping archive of sneakers and luxury footwear across multiple brands.
            Visual-first, motion-heavy — every shoe tells a story.
          </motion.p>

          {/* Hero Shoe Showcase */}
          <motion.div
            variants={fadeInUp}
            className="mt-16 relative w-full max-w-4xl mx-auto"
          >
            <HeroShoeShowcase
              images={heroImages}
              accents={heroAccents}
              currentIndex={heroShoeIndex}
              onIndexChange={setHeroShoeIndex}
            />
          </motion.div>

          {/* CTA Buttons */}
          <motion.div
            variants={heroCTA}
            className="mt-12 flex flex-col sm:flex_row items-center justify-center gap-4"
          >
            <motion.button
              whileHover={hoverLift}
              whileTap={tapScaleDown}
              onClick={() => {
                const catalogSection = document.getElementById('catalog');
                if (catalogSection) catalogSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="group flex items-center gap-3 px-8 py-4 rounded-xl bg-white text-ink-900 font-semibold text-sm uppercase tracking-wider shadow-[0_0_30px_rgba(255,255,255,0.25)] hover:shadow-[0_0_50px_rgba(255,255,255,0.4)] transition-all"
            >
              <Sparkles className="w-5 h-5" />
              <span>ENTER THE VAULT</span>
              <motion.span
                animate={{ x: [0, 4, 0] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className="ml-2"
              >
                →
              </motion.span>
            </motion.button>
            <motion.button
              whileHover={hoverLift}
              whileTap={tapScaleDown}
              onClick={() => setIsBagOpen(true)}
              className="flex items-center gap-3 px-8 py-4 rounded-xl bg-white/5 border border-white/10 text-white font-semibold text-sm uppercase tracking-wider hover:bg-white/10 hover:border-white/30 transition-all"
            >
              <ShoppingBag className="w-5 h-5" />
              <span>VAULT BAG</span>
              {bagItemCount > 0 && (
                <span className="w-5 h-5 rounded-full bg-red-500 text-[10px] font-bold flex items-center justify-center">
                  {bagItemCount > 99 ? '99+' : bagItemCount}
                </span>
              )}
            </motion.button>
          </motion.div>

          {/* Scroll indicator */}
          <motion.div
            variants={heroScrollIndicator}
            className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 text-muted/60"
          >
            <motion.div
              animate={{ y: [0, 8, 0] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
              className="w-6 h-10 rounded-full border-2 border-white/30 flex justify-center pt-2"
            >
              <div className="w-1.5 h-1.5 rounded-full bg-white/50" />
            </motion.div>
            <span className="text-xs font-medium tracking-wider uppercase">SCROLL</span>
          </motion.div>
        </motion.div>

        {/* Parallax decorative elements */}
        <motion.div
          className="absolute inset-0 -z-5 pointer-events-none"
          style={{ y: parallaxY, opacity }}
        >
          <div className="absolute top-1/4 left-10 w-72 h-72 rounded-full bg-red-500/10 blur-3xl" />
          <div className="absolute top-1/3 right-10 w-96 h-96 rounded-full bg-amber-500/10 blur-3xl" />
          <div className="absolute bottom-1/4 left-1/4 w-60 h-60 rounded-full bg-emerald-500/10 blur-3xl" />
        </motion.div>
      </section>

      {/* ===================== BRAND MARQUEE ===================== */}
      <section className="relative w-full px-4 py-12 border-y border-white/10 overflow-hidden">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center gap-2 mb-6">
            <div className="w-2 h-8 rounded-full bg-white" />
            <span className="text-xs font-bold tracking-widest text-white uppercase">BRANDS IN THE VAULT</span>
          </div>
          <div className="relative">
            <BrandMarquee brands={BRANDS} activeBrand={filters.brand} onBrandClick={handleFilterChange} />
          </div>
        </div>
      </section>

      {/* ===================== SPOTLIGHT BANNER ===================== */}
      <section id="spotlight" className="relative w-full">
        <SpotlightBanner
          shoe={spotlightShoe}
          onAddToVault={handleAddToBagFromCard}
          onViewSpecs={openShoeDetail}
        />
      </section>

      {/* ===================== CATALOG SECTION ===================== */}
      <section id="catalog" className="relative w-full px-4 py-12">
        <div className="max-w-7xl mx-auto">
          {/* Section Header */}
          <motion.div
            variants={fadeInUp}
            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 mb-10"
          >
            <div>
              <span className="text-xs font-bold tracking-widest text-white/70 uppercase">ARCHIVE CATALOG</span>
              <h2 className="mt-2 text-3xl md:text-5xl font-bold tracking-tighter text-white">
                {filters.brand !== 'ALL' ? `${filters.brand} Selection` : filters.category !== 'ALL' ? `${filters.category} Archive` : 'All Archive Pieces'}
              </h2>
            </div>
            <motion.div
              whileHover={hoverLift}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white/5 border border-white/10 text-white font-semibold text-xs uppercase tracking-wider hover:bg-white/10 transition-all"
            >
              <span>{filteredShoes.length} result{filteredShoes.length !== 1 ? 's' : ''}</span>
              {filters.brand !== 'ALL' || filters.category !== 'ALL' || filters.query && (
                <button
                  onClick={() => handleFilterChange({ brand: 'ALL', category: 'ALL', query: '', sort: 'featured' })}
                  className="ml-2 px-3 py-1 rounded-lg bg-white/10 text-white/60 hover:text-white hover:bg-white/20 text-xs transition-all"
                >
                  Clear Filters
                </button>
              )}
            </motion.div>
          </motion.div>

          {/* Filter Bar */}
          <FilterBar shoes={SHOES} onFilterChange={handleFilterChange} />

          {/* Shoe Grid */}
          <ShoeGrid
            shoes={filteredShoes}
            onAddToBag={handleAddToBagFromCard}
            onViewDetail={openShoeDetail}
          />
        </div>
      </section>

      {/* ===================== FOOTER ===================== */}
      <footer className="relative w-full px-4 py-16 border-t border-white/10">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 mb-12">
            <div className="md:col-span-2">
              <h3 className="text-2xl md:text-4xl font-bold tracking-tighter text-white mb-4">
                Footwear Archive
              </h3>
              <p className="text-muted max-w-md">
                The definitive multi-brand sneaker and luxury footwear archive. Visual-first,
                motion-heavy, built for collectors.
              </p>
            </div>
            <div>
              <h4 className="text-sm font-bold tracking-widest text-white/70 uppercase mb-4">NAVIGATE</h4>
              <ul className="space-y-2 text-sm text-muted">
                <li><a href="#catalog" className="hover:text-white transition-colors">Archive Catalog</a></li>
                <li><a href="#spotlight" className="hover:text-white transition-colors">Spotlight Features</a></li>
                <li><button onClick={() => setIsBagOpen(true)} className="hover:text-white transition-colors text-left w-full">Vault Bag</button></li>
                <li><a href="#" className="hover:text-white transition-colors">About the Vault</a></li>
              </ul>
            </div>
            <div>
              <h4 className="text-sm font-bold tracking-widest text-white/70 uppercase mb-4">BRANDS</h4>
              <ul className="space-y-2 text-sm text-muted">
                {BRANDS.slice(0, 8).map((brand) => (
                  <li key={brand}>
                    <button
                      onClick={() => handleFilterChange({ ...filters, brand })}
                      className="hover:text-white transition-colors text-left w-full"
                    >
                      {brand}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="pt-8 border-t border-white/10 flex flex-col md:flex-row items-center justify-between gap-4">
            <p className="text-sm text-muted/60">© 2026 Footwear Archive. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <a href="#" className="text-muted/60 hover:text-white transition-colors">Privacy</a>
              <a href="#" className="text-muted/60 hover:text-white transition-colors">Terms</a>
              <a href="#" className="text-muted/60 hover:text-white transition-colors">Contact</a>
            </div>
          </div>
        </div>
      </footer>

      {/* ===================== MODALS & DRAWERS ===================== */}
      <ShoeDetailModal
        shoe={selectedShoe}
        isOpen={!!selectedShoe}
        onClose={closeShoeDetail}
        onAddToBag={handleAddToBagFromModal}
      />

      {isBagOpen && (
        <VaultBagDrawer
          items={bagItems}
          isOpen={isBagOpen}
          onClose={() => setIsBagOpen(false)}
          onRemove={handleRemoveFromBag}
          onQuantityChange={handleQuantityChange}
          onReserve={handleReserveOrder}
        />
      )}

      <CheckoutModal
        items={bagItems}
        subtotal={bagSubtotal}
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        onOrderComplete={handleOrderComplete}
      />

      {/* Order confirmation toast */}
      {lastOrderId && (
        <motion.div
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -20, scale: 0.95 }}
          transition={{ type: 'spring', damping: 22, stiffness: 300 }}
          className="fixed bottom-8 right-8 z-50 w-full max-w-md"
        >
          <div className="bg-surface border border-emerald-500/30 rounded-2xl p-6 shadow-2xl backdrop-blur-xl flex items-center gap-4">
            <div className="w-10 h-10 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center flex-shrink-0">
              <motion.span
                animate={{ scale: [0, 1.2, 1] }}
                className="text-emerald-400"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </motion.span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-white">Order Confirmed</p>
              <p className="text-xs text-muted mt-0.5">Your archive order <span className="font-mono text-emerald-400">{lastOrderId}</span> has been placed.</p>
            </div>
            <button
              onClick={() => setLastOrderId(null)}
              className="w-8 h-8 rounded-full bg-white/5 border border-white/10 text-white/50 hover:text-white hover:bg-white/10 transition-all flex items-center justify-center flex-shrink-0"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}

// ============================================
// Sub-components
// ============================================

function ParticlesField({ className, count = 20 }: { className?: string; count?: number }) {
  const particles = Array.from({ length: count }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    size: Math.random() * 3 + 1,
    duration: Math.random() * 10 + 10,
    delay: Math.random() * 5,
    opacity: Math.random() * 0.5 + 0.1,
  }));

  return (
    <div className={className}>
      {particles.map((p) => (
        <motion.div
          key={p.id}
          className="absolute rounded-full bg-white"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.size,
            height: p.size,
            opacity: p.opacity,
          }}
          animate={{
            y: [-50, 50, -50],
            x: [-30, 30, -30],
            opacity: [p.opacity, p.opacity * 2, p.opacity],
          }}
          transition={{
            duration: p.duration,
            delay: p.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        />
      ))}
    </div>
  );
}

function HeroShoeShowcase({
  images,
  accents,
  currentIndex,
  onIndexChange,
}: {
  images: string[];
  accents: string[];
  currentIndex: number;
  onIndexChange: (index: number) => void;
}) {
  const accent = accents[currentIndex];

  return (
    <div className="relative">
      {/* Glow ring */}
      <motion.div
        className="absolute -top-4 -bottom-4 -left-4 -right-4 -z-10 rounded-3xl blur-[100px]"
        style={{ background: `radial-gradient(circle at 50% 50%, ${accent} 0%, transparent 70%)`, opacity: 0.25 }}
        animate={{ scale: [1, 1.05, 1], opacity: [0.2, 0.3, 0.2] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
      />

      {/* Shoe image */}
      <div className="relative aspect-square max-w-lg mx-auto">
        <motion.img
          src={images[currentIndex]}
          alt={`Hero shoe ${currentIndex + 1}`}
          className="w-full h-full object-contain drop-shadow-2xl"
          loading="eager"
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', damping: 18, stiffness: 150, duration: 1 }}
        />

        {/* Specular highlight */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(400px circle at 30% 30%, ${accent}40 0%, transparent 60%)`,
            mixBlendMode: 'screen',
            borderRadius: '1.5rem',
          }}
        />
      </div>

      {/* Navigation dots */}
      <div className="flex items-center justify-center gap-2 mt-8">
        {images.map((_, i) => (
          <motion.button
            key={i}
            onClick={() => onIndexChange(i)}
            whileHover={{ scale: 1.3 }}
            whileTap={{ scale: 0.9 }}
            className={`w-2.5 h-2.5 rounded-full transition-all ${
              i === currentIndex
                ? 'bg-white scale-150 shadow-[0_0_15px_rgba(255,255,255,0.6)]'
                : 'bg-white/30 hover:bg-white/60'
            }`}
            aria-label={`View shoe ${i + 1}`}
          />
        ))}
      </div>
    </div>
  );
}

interface BrandMarqueeProps {
  brands: string[];
  activeBrand: string;
  onBrandClick: (filters: FilterState) => void;
}

function BrandMarquee({ brands, activeBrand, onBrandClick }: BrandMarqueeProps) {
  // Duplicate brands for infinite marquee effect
  const duplicatedBrands = [...brands, ...brands];

  return (
    <div className="relative overflow-hidden">
      {/* Gradient masks on sides */}
      <div className="absolute inset-y-0 left-0 w-32 bg-gradient-to-r from-ink-900 to-transparent pointer-events-none -z-10" />
      <div className="absolute inset-y-0 right-0 w-32 bg-gradient-to-l from-ink-900 to-transparent pointer-events-none -z-10" />

      <motion.div
        className="flex gap-6 px-4"
        animate={{ x: ['0%', '-50%'] }}
        transition={{ duration: 20, repeat: Infinity, ease: 'linear' }}
      >
        {duplicatedBrands.map((brand, i) => (
          <motion.button
            key={`${brand}-${i}`}
            onClick={() => onBrandClick({ brand, category: 'ALL', query: '', sort: 'featured' })}
            whileHover={{ scale: 1.1, y: -2 }}
            whileTap={{ scale: 0.95 }}
            className={`flex items-center gap-2 px-6 py-3 rounded-xl whitespace-nowrap transition-all ${
              activeBrand === brand
                ? 'bg-white text-ink-900 shadow-[0_0_30px_rgba(255,255,255,0.4)]'
                : 'bg-surface border border-white/10 text-white hover:bg-white/5 hover:border-white/30'
            }`}
          >
            <span className="font-semibold tracking-wide">{brand}</span>
            {activeBrand === brand && <motion.span animate={{ scale: [1, 1.2, 1] }} className="w-1.5 h-1.5 rounded-full bg-ink-900" />}
          </motion.button>
        ))}
      </motion.div>
    </div>
  );
}

export default App;