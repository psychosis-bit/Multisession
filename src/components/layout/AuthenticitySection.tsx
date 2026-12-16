import { motion } from 'framer-motion';
import { ShieldCheck, Shield, Truck, Sparkles } from 'lucide-react';
import { Card } from '@/components/ui';
import { fadeInUpStagger, hoverLift } from '@/styles/motion';

interface AuthenticityPillar {
  id: string;
  title: string;
  description: string;
  icon: React.ElementType;
  accent: string;
}

const PILLARS: AuthenticityPillar[] = [
  {
    id: 'authenticated',
    title: '100% Authenticated Deadstock',
    description:
      'Every pair is rigorously verified by our in-house authentication team. Seals, stitching, date codes, and box integrity — nothing enters the vault without a clean bill of health.',
    icon: ShieldCheck,
    accent: '#f59e0b',
  },
  {
    id: 'climate',
    title: 'Climate-Controlled Storage',
    description:
      'Shoes are preserved in a temperature- and humidity-regulated vault, protecting midsoles from yellowing and uppers from degradation. Archive-grade conditions, year-round.',
    icon: Shield,
    accent: '#3b82f6',
  },
  {
    id: 'express',
    title: 'Global Express Courier',
    description:
      'Fully insured, express courier delivery worldwide. Discreet packaging with real-time tracking from vault to doorstep — wherever you are.',
    icon: Truck,
    accent: '#22c55e',
  },
];

export function AuthenticitySection({ className }: { className?: string }) {
  return (
    <section
      className={['relative py-24 lg:py-32 bg-ink-900 overflow-hidden', className ?? ''].filter(Boolean).join(' ')}
    >
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] rounded-full blur-[120px] bg-white/5 -z-10" style={{ opacity: 0.4 }} />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <motion.div
          variants={fadeInUpStagger}
          initial="hidden"
          animate="show"
          className="text-center mb-16 lg:mb-20"
        >
          <h2 className="text-3xl lg:text-5xl font-bold tracking-tighter text-white mb-4">
            Vault Authenticity &amp; Craft
          </h2>
          <p className="text-muted text-lg max-w-2xl mx-auto leading-relaxed">
            Every pair in the archive is held to the same standard as the vault itself — authenticated,
            preserved, and delivered with archival care.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {PILLARS.map((pillar) => (
            <motion.div
              key={pillar.id}
              whileHover={hoverLift}
              whileTap={{ scale: 0.98 }}
              className="group relative"
            >
              <Card
                hoverable
                className="p-8 md:p-10 flex flex-col items-center text-center"
              >
                <div
                  className="w-14 h-14 rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300"
                  style={{
                    backgroundColor: `${pillar.accent}1a`,
                    color: pillar.accent,
                  }}
                >
                  <pillar.icon className="w-7 h-7" />
                </div>
                <Sparkles
                  className="absolute top-4 right-4 w-4 h-4 text-white/20 animate-pulse"
                />
                <h3 className="text-xl font-bold text-white mb-3">{pillar.title}</h3>
                <p className="text-muted/80 text-sm leading-relaxed">
                  {pillar.description}
                </p>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
