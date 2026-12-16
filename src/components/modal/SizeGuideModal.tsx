import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Clock, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui';
import { Card } from '@/components/ui';
import { Badge } from '@/components/ui';
import { modalContent } from '@/styles/motion';

export type SizeSystem = 'US Men' | 'US Women' | 'UK' | 'EU' | 'CM';

interface SizeRow {
  'US Men': string;
  'US Women': string;
  UK: string;
  EU: string;
  CM: string;
}

const SIZE_CONVERSION: SizeRow[] = [
  { 'US Men': '6', 'US Women': '7.5', UK: '5.5', EU: '38.5', CM: '24.0' },
  { 'US Men': '6.5', 'US Women': '8', UK: '6', EU: '39.0', CM: '24.5' },
  { 'US Men': '7', 'US Women': '8.5', UK: '6.5', EU: '40.0', CM: '25.0' },
  { 'US Men': '7.5', 'US Women': '9', UK: '7', EU: '40.5', CM: '25.5' },
  { 'US Men': '8', 'US Women': '9.5', UK: '7.5', EU: '41.0', CM: '26.0' },
  { 'US Men': '8.5', 'US Women': '10', UK: '8', EU: '42.0', CM: '26.5' },
  { 'US Men': '9', 'US Women': '10.5', UK: '8.5', EU: '42.5', CM: '27.0' },
  { 'US Men': '9.5', 'US Women': '11', UK: '9', EU: '43.0', CM: '27.5' },
  { 'US Men': '10', 'US Women': '11.5', UK: '9.5', EU: '44.0', CM: '28.0' },
  { 'US Men': '10.5', 'US Women': '12', UK: '10', EU: '44.5', CM: '28.5' },
  { 'US Men': '11', 'US Women': '12.5', UK: '10.5', EU: '45.0', CM: '29.0' },
  { 'US Men': '11.5', 'US Women': '13', UK: '11', EU: '45.5', CM: '29.5' },
  { 'US Men': '12', 'US Women': '13.5', UK: '11.5', EU: '46.0', CM: '30.0' },
  { 'US Men': '13', 'US Women': '14.5', UK: '12.5', EU: '47.5', CM: '31.5' },
];

const COLUMNS: SizeSystem[] = ['US Men', 'US Women', 'UK', 'EU', 'CM'];

const COLUMN_LABELS: Record<SizeSystem, string> = {
  'US Men': "US Men's",
  'US Women': "US Women's",
  UK: 'UK',
  EU: 'EU',
  CM: 'CM (mm)',
};

const FIT_TIPS: { label: string; tip: string; models: string[] }[] = [
  {
    label: 'True to Size',
    tip: 'Go with your usual size — these models run standard.',
    models: ['Nike Air Force 1', 'Nike Dunk', 'Jordan 1', 'Adidas Superstar', 'Converse Chuck 70'],
  },
  {
    label: 'Half Size Up',
    tip: 'We recommend sizing up half a size for a comfortable fit.',
    models: ['Nike Air Max 95', 'Jordan 4', 'Adidas Yeezy Boost 350', 'New Balance 990'],
  },
];

interface SizeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SizeGuideModal({ isOpen, onClose }: SizeGuideModalProps) {
  const [activeColumn, setActiveColumn] = useState<SizeSystem>('US Men');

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
                SIZE GUIDE
              </Badge>
              <span className="text-xs font-bold tracking-widest text-white uppercase">
                Sneaker Sizing Conversion
              </span>
            </div>
            <h2 className="text-3xl font-bold tracking-tighter text-white mb-2">
              Find Your Vault Fit
            </h2>
            <p className="text-muted text-sm">
              Use the table below to convert across sizing systems. All measurements are approximate.
            </p>
          </div>

          {/* Table */}
          <div className="p-8 md:p-12 overflow-x-auto">
            <div className="rounded-xl border border-white/5 bg-white/3">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10">
                    {COLUMNS.map((col) => (
                      <th
                        key={col}
                        onClick={() => setActiveColumn(col)}
                        className={`px-6 py-4 text-xs font-bold tracking-wider uppercase cursor-pointer select-none transition-colors ${
                          activeColumn === col
                            ? 'text-white border-b-2 border-white'
                            : 'text-muted/60 hover:text-white border-b-2 border-transparent'
                        }`}
                      >
                        {COLUMN_LABELS[col]} <ArrowRight className="w-3 h-3 ml-1 opacity-20 group-hover:opacity-100 transition-opacity" />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {SIZE_CONVERSION.map((row, i) => (
                    <tr
                      key={i}
                      className={`border-b border-white/5 hover:bg-white/5 transition-colors ${
                        row[activeColumn] === activeColumn ? '' : ''
                      }`}
                    >
                      {COLUMNS.map((col) => (
                        <td
                          key={col}
                          className="px-6 py-3.5 text-sm"
                          style={{ color: col === activeColumn ? '#ffffff' : undefined }}
                        >
                          <span
                            className={`font-medium ${
                              col === activeColumn ? 'text-white' : 'text-muted/70'
                            }`}
                          >
                            {row[col]}
                          </span>
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Fit Tips */}
          <div className="p-8 md:p-12 border-b border-white/5">
            <h3 className="text-sm font-bold tracking-widest text-white/70 uppercase mb-6">
              Fit Tips by Model
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {FIT_TIPS.map((tip, i) => (
                <Card key={i} className="p-5">
                  <div className="flex items-start gap-3 mb-3">
                    <div
                      className="w-8 h-8 rounded-xl flex items-center justify-center"
                      style={{
                        backgroundColor: i === 0 ? '#22c55e20' : '#f59e0b20',
                        color: i === 0 ? '#22c55e' : '#f59e0b',
                      }}
                    >
                      <i>{i === 0 ? '✓' : '+'}</i>
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">{tip.label}</h4>
                      <p className="text-xs text-muted/70 mt-1">{tip.tip}</p>
                    </div>
                  </div>
                  <p className="text-xs font-bold tracking-widest text-white/60 mb-2">
                    Common models
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {tip.models.map((m) => (
                      <span key={m} className="px-2 py-0.5 rounded text-[10px] font-medium bg-white/5 border border-white/10 text-white/70">
                        {m}
                      </span>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          </div>

          {/* Footer */}
          <div className="p-8 md:p-12 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-muted">
              <Clock className="w-3 h-3" />
              <span>Need help? Contact vault support for sizing assistance.</span>
            </div>
            <Button variant="ghost" size="sm" onClick={onClose}>
              Close Guide
            </Button>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
