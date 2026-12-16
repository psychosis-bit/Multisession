import { useState } from 'react';
import { motion, useSpring } from 'framer-motion';
import { Sparkles, Plus, ArrowRight } from 'lucide-react';
import { ShoeItem } from '@/types/shoe';

export interface SpotlightBannerProps {
  shoe: ShoeItem;
  onAddToVault: (shoe: ShoeItem) => void;
  onViewSpecs: (shoe: ShoeItem) => void;
}

const MATERIAL_CALLOUTS = [
  { label: 'Upper', detail: 'Primeknit + TPU cage' },
  { label: 'Midsole', detail: 'React foam + Air unit' },
  { label: 'Outsole', detail: 'Grippy rubber w/ herringbone' },
  { label: 'Lining', detail: 'Recycled textile collar' },
];

export function SpotlightBanner({ shoe, onAddToVault, onViewSpecs }: SpotlightBannerProps) {
  const [activeCallout, setActiveCallout] = useState<number>(0);
  const DEFAULT_ACCENT = '#c8ff00';
  const accent = shoe?.accentColor || DEFAULT_ACCENT;

  // Glow pulse motion value synced to accent color
  const glowScale = useSpring(1, { damping: 12, stiffness: 80 });

  return (
    <section className="relative w-full px-4 py-16 overflow-hidden">
      {/* Ambient background glow */}
      <motion.div
        className="absolute inset-0 -z-10 blur-[120px] rounded-full"
        style={{
          background: `radial-gradient(circle at 50% 50%, ${accent} 0%, transparent 70%)`,
          opacity: 0.15,
          transform: `scale(${glowScale})`,
        }}
      />

      <div className="max-w-7xl mx-auto relative z-10">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left: editorial copy */}
          <div className="space-y-5">
            <div className="flex items-center gap-2">
              <div className="w-2 h-8 rounded-full bg-white" />
              <span className="text-xs font-bold tracking-widest text-white uppercase">ARCHIVE SPOTLIGHT</span>
            </div>
            <h2 className="text-3xl md:text-5xl font-bold tracking-tighter text-white leading-tight">
              Anatomy of a Grail
            </h2>
            <p className="text-muted text-lg leading-relaxed">
              A deep dive into the design DNA, material choices, and cultural impact that make
              {shoe.model ?? ''} a true archive piece.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <motion.button
                whileHover={{ scale: 1.05 }}
                onClick={() => onAddToVault(shoe)}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-ink-900 font-semibold text-sm uppercase tracking-wider shadow-[0_0_20px_rgba(255,255,255,0.3)] hover:shadow-[0_0_30px_rgba(255,255,255,0.5)] transition-all"
              >
                <Plus className="w-4 h-4" />
                <span>Add to Vault Bag</span>
              </motion.button>
              <motion.button
                whileHover={{ scale: 1.05 }}
                onClick={() => onViewSpecs(shoe)}
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-surface border border-white/10 text-white font-semibold text-sm uppercase tracking-wider hover:bg-white/10 transition-all"
              >
                <ArrowRight className="w-4 h-4" />
                <span>Full Specs</span>
              </motion.button>
            </div>
          </div>

          {/* Right: shoe stage with spec callout lines */}
          <div className="relative h-80 flex items-center justify-center">
            <div
              className="relative w-48 h-48 rounded-full border border-white/10 bg-surface/40 backdrop-blur flex items-center justify-center shadow-2xl"
              style={{ boxShadow: `0 0 60px ${accent}40` }}
            >
              <img
                src={shoe.image}
                alt={`${shoe.brand} ${shoe.model ?? ''}`}
                className="w-full h-full object-contain drop-shadow-2xl"
                loading="lazy"
              />
              <div className="absolute inset-0 rounded-full border border-white/20" />
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background: `radial-gradient(circle at 30% 30%, ${accent}33 0%, transparent 70%)`,
                }}
              />
            </div>

            {/* Animated spec callout lines radiating from shoe */}
            {[0, 1, 2, 3].map((i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{
                  opacity: activeCallout === i ? 1 : 0.35,
                  scale: activeCallout === i ? 1.1 : 1,
                }}
                transition={{ type: 'spring', damping: 15 }}
                className={`absolute ${i === 0 ? '-top-6 left-1/2 -translate-x-1/2' : i === 1 ? 'top-1/2 -right-6 -translate-y-1/2' : i === 2 ? '-bottom-6 right-1/2 -translate-x-1/2' : 'top-1/2 -left-6 -translate-y-1/2'}`}
              >
                <motion.div
                  whileHover={{ scale: 1.05 }}
                  onClick={() => setActiveCallout(i)}
                  className="flex flex-col items-center gap-1 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur border border-white/20 text-[10px] font-semibold uppercase text-white hover:border-white/50 transition-all cursor-pointer"
                >
                  <div className="w-1.5 h-1.5 rounded-full bg-white opacity-60" />
                  <span>{MATERIAL_CALLOUTS[i].label}</span>
                </motion.div>
                <motion.div
                  className="absolute inset-0 bg-white/10 rotate-45 opacity-0 animate-[pulse_2s_infinite]"
                  style={{ animationDelay: `${i * 0.3}s` }}
                />
              </motion.div>
            ))}
          </div>
        </div>

        {/* Material breakdown pills */}
        <div className="mt-12 grid grid-cols-2 md:grid-cols-4 gap-4">
          {MATERIAL_CALLOUTS.map((m, i) => (
            <motion.div
              key={m.label}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
              className="p-4 rounded-2xl bg-surface/40 border border-white/10 backdrop-blur flex flex-col gap-2"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4" style={{ color: accent }} />
                <span className="text-[10px] font-bold tracking-wider text-white/70 uppercase">{m.label}</span>
              </div>
              <span className="text-sm text-muted leading-snug">{m.detail}</span>
              <div className="h-1 w-full bg-white/5 rounded-full mt-2">
                <div
                  className="h-full rounded-full"
                  style={{
                    background: accent,
                    width: i === activeCallout ? '60%' : '30%',
                    transition: 'width 0.5s ease',
                  }}
                />
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
