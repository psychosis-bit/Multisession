import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Mail, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui';
import { Card } from '@/components/ui';
import { fadeInUpStagger } from '@/styles/motion';

interface FooterLink {
  label: string;
  href?: string;
  onClick?: () => void;
}

interface FAQItem {
  question: string;
  answer: string;
}

const BRAND_BIO =
  'Vault Archive is a curated sanctuary for rare, authenticated, and archive-grade sneakers and luxury footwear. Every pair is verified, preserved in climate-controlled conditions, and delivered worldwide with archival care.';

const QUICK_LINKS: FooterLink[] = [
  { label: 'Catalog', href: '#catalog' },
  { label: 'Authenticity', href: '#authenticity' },
  { label: 'Size Guide', onClick: undefined },
  { label: 'Track Order', onClick: undefined },
  { label: 'Vault Admin', onClick: undefined },
];

const CUSTOMER_CARE: FooterLink[] = [
  { label: 'Shipping', href: '#shipping' },
  { label: 'Returns', href: '#returns' },
  { label: 'FAQ', href: '#faq' },
  { label: 'Contact Us', href: '#contact' },
];

const FAQ_ITEMS: FAQItem[] = [
  {
    question: 'How long does shipping take?',
    answer: 'Express courier delivery typically arrives within 2–5 business days domestically and 5–10 internationally.',
  },
  {
    question: 'Are all shoes authenticated?',
    answer: 'Yes. Every pair undergoes a multi-point inspection by our in-house authentication team before it enters the vault.',
  },
  {
    question: 'What is your return policy?',
    answer: 'Unworn, deadstock pairs may be returned within 14 days of delivery in original condition and packaging.',
  },
];

interface FooterProps {
  onSizeGuideOpen?: () => void;
  onAdminOpen?: () => void;
  onTrackOrderOpen?: () => void;
}

export function Footer({ onSizeGuideOpen, onAdminOpen, onTrackOrderOpen }: FooterProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [newsletterState, setNewsletterState] = useState<'idle' | 'submitting' | 'confirmed'>('idle');
  const [email, setEmail] = useState('');

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setNewsletterState('submitting');
    setTimeout(() => {
      setNewsletterState('confirmed');
      setEmail('');
    }, 800);
  };

  return (
    <footer className="bg-ink-900 border-t border-white/5 relative overflow-hidden">
      {/* Top glow */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[350px] rounded-full blur-[120px] bg-white/4 -z-10" style={{ opacity: 0.3 }} />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-28">
        <motion.div
          variants={fadeInUpStagger}
          initial="hidden"
          animate="show"
          className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-8 lg:gap-12 mb-16 lg:mb-20"
        >
          {/* Brand column */}
          <div className="col-span-1 md:col-span-2">
            <div className="flex items-center gap-2 mb-6">
              <div className="w-8 h-8 rounded-xl bg-white flex items-center justify-center">
                <ArrowRight className="w-4 h-4 text-ink-900" />
              </div>
              <span className="text-xl font-bold tracking-tighter text-white uppercase">Vault Archive</span>
            </div>
            <p className="text-muted/80 text-sm leading-relaxed mb-8 max-w-xs">
              {BRAND_BIO}
            </p>
            <div className="flex gap-4">
              <a href="#" className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white hover:bg-white/10 hover:border-white/30 transition-all">
                <span className="text-[10px]">IG</span>
              </a>
              <a href="#" className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white hover:bg-white/10 hover:border-white/30 transition-all">
                <span className="text-[10px]">X</span>
              </a>
              <a href="#" className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-white hover:bg-white/10 hover:border-white/30 transition-all">
                <span className="text-[10px]">TK</span>
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h4 className="text-xs font-bold tracking-widest text-white uppercase mb-6">Quick Links</h4>
            <ul className="space-y-3">
              {QUICK_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    onClick={(e) => {
                      if (link.label === 'Size Guide' && onSizeGuideOpen) {
                        e.preventDefault();
                        onSizeGuideOpen();
                      }
                      if (link.label === 'Track Order' && onTrackOrderOpen) {
                        e.preventDefault();
                        onTrackOrderOpen();
                      }
                      if (link.label === 'Vault Admin' && onAdminOpen) {
                        e.preventDefault();
                        onAdminOpen();
                      }
                      if (link.onClick) link.onClick();
                    }}
                    className="text-sm text-muted/70 hover:text-white transition-colors flex items-center gap-2"
                  >
                    {link.label} <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Customer Care */}
          <div>
            <h4 className="text-xs font-bold tracking-widest text-white uppercase mb-6">Customer Care</h4>
            <ul className="space-y-3">
              {CUSTOMER_CARE.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-sm text-muted/70 hover:text-white transition-colors flex items-center gap-2"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </motion.div>

        {/* FAQ Accordion */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-16 lg:mb-20">
          <div>
            <h4 className="text-xs font-bold tracking-widest text-white uppercase mb-6">FAQ</h4>
            <div className="space-y-3">
              {FAQ_ITEMS.map((faq, i) => (
                <Card key={i} className="p-4 group cursor-pointer hover:border-white/10" onClick={() => setOpenFaq(openFaq === i ? null : i)}>
                  <div className="flex items-center justify-between mb-2">
                    <h5 className="text-sm font-medium text-white">{faq.question}</h5>
                    <ArrowRight className={`w-4 h-4 transition-transform duration-200 ${openFaq === i ? 'rotate-90' : ''}`} />
                  </div>
                  {openFaq === i && (
                    <p className="text-xs text-muted/70 leading-relaxed">{faq.answer}</p>
                  )}
                </Card>
              ))}
            </div>
          </div>

          {/* Newsletter */}
          <Card className="p-8 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 rounded-full bg-white/5 blur-[60px] -z-10" />
            <h4 className="text-xs font-bold tracking-widest text-white uppercase mb-6">Join the Vault</h4>
            <p className="text-xs text-muted/70 mb-6">Subscribe for early access to new drops and vault restocks.</p>
            <form onSubmit={handleNewsletterSubmit} className="space-y-3">
              <div className="relative">
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={newsletterState !== 'idle'}
                  className="w-full px-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white text-sm placeholder-muted/50 focus:border-white/50 focus:outline-none transition-all"
                />
                <Mail className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted/50" />
              </div>
              <Button
                variant="primary"
                size="sm"
                loading={newsletterState === 'submitting'}
                disabled={newsletterState !== 'idle' || !email}
                className="w-full"
              >
                {newsletterState === 'submitting' ? 'Subscribing...' : 'Subscribe'}
              </Button>
              {newsletterState === 'confirmed' && (
                <div className="flex items-center gap-2 mt-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs text-emerald-400 font-medium">You're on the vault list.</span>
                </div>
              )}
            </form>
          </Card>
        </div>

        {/* Bottom bar */}
        <div className="border-t border-white/10 pt-10 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-xs text-muted/50">
            &copy; {new Date().getFullYear()} Vault Archive. All rights reserved.
          </p>
          <div className="flex items-center gap-6">
            <a href="#" className="text-xs text-muted/50 hover:text-white transition-colors">Privacy</a>
            <a href="#" className="text-xs text-muted/50 hover:text-white transition-colors">Terms</a>
            <a href="#" className="text-xs text-muted/50 hover:text-white transition-colors">Authenticity Guarantee</a>
          </div>
        </div>
      </div>
    </footer>
  );
}
