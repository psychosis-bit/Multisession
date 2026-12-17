import { useMemo, useState } from 'react';
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion';
import { Search, SlidersHorizontal, Menu } from 'lucide-react';
import { ShoeItem, ShoeCategory } from '@/types/shoe';
import Button from '@/components/ui/Button';

export interface FilterBarProps {
  shoes: ShoeItem[];
  onFilterChange: (filters: { brand: string; category: ShoeCategory | 'ALL'; query: string; sort: string }) => void;
}

const BRANDS_ORDER = ['Nike', 'Adidas', 'New Balance', 'Jordan', 'Puma', 'Reebok', 'Converse'];

const CATEGORIES: { id: ShoeCategory | 'ALL'; label: string }[] = [
  { id: 'ALL', label: 'ALL' },
  { id: 'Sneakers', label: 'Sneakers' },
  { id: 'Runners', label: 'Runners' },
  { id: 'Boots', label: 'Boots' },
  { id: 'Luxury', label: 'Luxury' },
  { id: 'Archive', label: 'Archive' },
];

const SORT_OPTIONS = [
  { id: 'featured', label: 'Featured' },
  { id: 'price-asc', label: 'Price: Low-High' },
  { id: 'price-desc', label: 'Price: High-Low' },
  { id: 'newest', label: 'Newest' },
] as const;

export function FilterBar({ shoes, onFilterChange }: FilterBarProps) {
  const [brand, setBrand] = useState<string>('ALL');
  const [category, setCategory] = useState<ShoeCategory | 'ALL'>('ALL');
  const [query, setQuery] = useState<string>('');
  const [sort, setSort] = useState<string>('featured');

  const filteredCount = useMemo(() => {
    let result = shoes.filter((s) => {
      const brandMatch = brand === 'ALL' || s.brand === brand;
      const catMatch = category === 'ALL' || s.category === category;
      const qMatch = query === ''
        ? true
        : `${s.brand} ${s.model ?? ''} ${s.colorway ?? ''}`.toLowerCase().includes(query.toLowerCase());
      return brandMatch && catMatch && qMatch;
    });
    switch (sort) {
      case 'price-asc': result.sort((a, b) => a.price - b.price); break;
      case 'price-desc': result.sort((a, b) => b.price - a.price); break;
      case 'newest': result.sort((a, b) => b.releaseYear - a.releaseYear); break;
      default: break;
    }
    return result.length;
  }, [shoes, brand, category, query, sort]);

  const brands = useMemo(() => {
    const seen = new Set<string>();
    shoes.forEach((s) => seen.add(s.brand));
    return [...seen].sort((a, b) => a.localeCompare(b));
  }, [shoes]);

  const indicatorIndex = useMotionValue(BRANDS_ORDER.indexOf(brand) >= 0 ? BRANDS_ORDER.indexOf(brand) : brands.indexOf(brand));
  const indicatorSpring = useSpring(indicatorIndex, { damping: 22, stiffness: 300 });
  const indicatorX = useTransform(indicatorSpring, (v) => v * 120);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onFilterChange({ brand, category, query, sort });
  };

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-7xl mx-auto px-4">
      <div className="flex flex-col gap-5 pb-6">
        {/* Row 1: Brand pills + Category tabs + Search */}
        <div className="flex flex-wrap items-center gap-4">
          {/* Brand pills */}
          <div className="flex flex-wrap gap-2 min-w-[180px]">
            <motion.button
              key="all-brands"
              layoutId="brand-pill-all"
              onClick={() => setBrand('ALL')}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
                brand === 'ALL'
                  ? 'bg-white text-ink-900 shadow-lg'
                  : 'bg-surface text-muted hover:text-white border border-surface/50'
              }`}
            >
              All Brands
            </motion.button>
            {brands.map((b) => {
              const active = brand === b;
              return (
                <motion.button
                  key={b}
                  layoutId={`brand-pill-${b}`}
                  onClick={() => (active ? setBrand('ALL') : setBrand(b))}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-white text-ink-900 shadow-lg'
                      : 'bg-surface text-muted hover:text-white border border-surface/50'
                  }`}
                >
                  {b}
                </motion.button>
              );
            })}
          </div>

          {/* Category tabs */}
          <div className="flex flex-wrap gap-1 border border-surface/40 rounded-xl bg-surface/40 p-1">
            {CATEGORIES.map((c) => {
              const active = category === c.id;
              return (
                <motion.button
                  key={c.id}
                  layoutId={`category-tab-${c.id}`}
                  whileHover={{ scale: 1.05 }}
                  onClick={() => setCategory(c.id)}
                  className={`px-4 py-2 rounded-lg text-xs font-medium transition-all ${
                    active
                      ? 'bg-white text-ink-900 shadow-lg'
                      : 'text-muted hover:text-white'
                  }`}
                >
                  {c.label}
                </motion.button>
              );
            })}
          </div>

          {/* Search */}
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" />
            <input
              type="text"
              placeholder="Search brands, models, colorways…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 rounded-lg bg-surface border border-surface/50 text-sm text-white focus:outline-none focus:border-accent focus:ring-1 focus:ring-white/20 placeholder:text-muted/60 transition-all"
            />
          </div>

          {/* Sort */}
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="px-4 py-2.5 rounded-lg bg-surface border border-surface/50 text-sm text-white focus:outline-none focus:border-white/30 cursor-pointer"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>

          <Button type="submit" variant="primary" size="sm" className="ml-2">
            <SlidersHorizontal className="w-4 h-4 mr-1" />
            <span>Apply</span>
          </Button>
        </div>

        {/* Sliding brand indicator underline */}
        <div className="relative h-0.5 w-[280px] mx-auto mt-2 overflow-hidden">
          <motion.div
            className="absolute left-0 top-0 h-full w-16 rounded-full bg-white shadow-[0_0_20px_rgba(255,255,255,0.6)]"
            style={{ x: indicatorX }}
          />
        </div>

        {/* Row 2: Result counter */}
        <div className="flex items-center justify-between">
          <motion.span
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-sm font-medium text-muted"
          >
            {filteredCount} result{filteredCount !== 1 ? 's' : ''} found
          </motion.span>
          <div className="flex items-center gap-2 text-xs text-muted/60">
            <Menu className="w-4 h-4" />
            <span>Filters</span>
          </div>
        </div>
      </div>
    </form>
  );
}