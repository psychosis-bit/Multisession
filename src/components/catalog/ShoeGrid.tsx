import { AnimatePresence, motion } from 'framer-motion';
import { ShoeItem } from '@/types/shoe';
import { ShoeCard } from './ShoeCard';

export interface ShoeGridProps {
  shoes: ShoeItem[];
  onAddToBag: (shoe: ShoeItem) => void;
  onViewDetail?: (shoe: ShoeItem) => void;
  wishlistItems?: ShoeItem[];
  onToggleWishlist?: (shoe: ShoeItem) => void;
}

const CARD_VARIANTS = {
  hidden: { opacity: 0, y: 20, scale: 0.95 },
  show: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -20, scale: 0.95 },
};

export function ShoeGrid({ shoes, onAddToBag, onViewDetail, wishlistItems = [], onToggleWishlist }: ShoeGridProps) {
  return (
    <section className="w-full max-w-7xl mx-auto px-4 py-12">
      <AnimatePresence mode="popLayout">
        {shoes.length > 0 ? (
          <motion.div
            key="grid"
            className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6"
          >
            {shoes.map((shoe, index) => (
              <motion.div
                key={shoe.id}
                layoutId={shoe.id}
                initial={CARD_VARIANTS.hidden}
                animate={CARD_VARIANTS.show}
                exit={CARD_VARIANTS.exit}
                transition={{ duration: 0.35, delay: index * 0.04 }}
                className="relative"
              >
                <ShoeCard
                  shoe={shoe}
                  onAddToBag={onAddToBag}
                  onViewDetail={onViewDetail}
                  isWishlisted={wishlistItems.some((s) => s.id === shoe.id)}
                  onToggleWishlist={onToggleWishlist}
                />
              </motion.div>
            ))}
          </motion.div>
        ) : (
          <motion.div
            key="empty"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
            className="flex flex-col items-center justify-center py-20 text-center"
          >
            <div className="w-20 h-20 rounded-2xl bg-surface border border-white/10 flex items-center justify-center mb-6 backdrop-blur">
              <span className="text-4xl">🔍</span>
            </div>
            <h3 className="text-xl font-bold text-white mb-2">No matches found</h3>
            <p className="text-muted max-w-xs mx-auto mb-8">
              Try adjusting your brand, category, or search filters to discover more shoes.
            </p>
            <button
              onClick={() => window.dispatchEvent(new CustomEvent('reset-filters'))}
              className="px-6 py-3 rounded-xl bg-white text-ink-900 font-semibold text-sm uppercase tracking-wider shadow-[0_0_20px_rgba(255,255,255,0.25)] hover:shadow-[0_0_30px_rgba(255,255,255,0.4)] transition-all"
            >
              Reset Filters
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
