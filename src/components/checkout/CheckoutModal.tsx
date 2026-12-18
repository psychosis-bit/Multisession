import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import {
  Mail,
  MapPin,
  Truck,
  CreditCard,
  Phone,
  Bitcoin,
  CheckCircle2,
  X,
  Copy,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import {
  CheckoutModalProps,
  Order,
  ShippingInfo,
  DeliverySpeed,
  PaymentMethod,
  PaymentInfo,
} from '@/types/checkout';

import { submitOrder, type ServerOrderReceipt } from '@/services/shoeService';

const STEP_COUNT = 3;
const TAX_RATE = 0.08;
const EXPRESS_COST = 15;
const PROMO_CODE = 'VAULT10';
const PROMO_DISCOUNT = 0.1;

export function CheckoutModal({
  items,
  subtotal,
  isOpen,
  onClose,
  onOrderComplete,
}: CheckoutModalProps) {
  const isReducedMotion = useReducedMotion();
  const [step, setStep] = useState<number>(1);
  const [shipping, setShipping] = useState<ShippingInfo>({
    name: '',
    email: '',
    address: '',
    city: '',
    postalCode: '',
    deliverySpeed: 'STANDARD',
  });
  const [payment, setPayment] = useState<PaymentInfo>({ method: 'CARD' });
  const [promoCode, setPromoCode] = useState<string>('');
  const [promoApplied, setPromoApplied] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [order, setOrder] = useState<Order | null>(null);
  const [copied, setCopied] = useState(false);

  const shippingCost = shipping.deliverySpeed === 'EXPRESS' ? EXPRESS_COST : 0;
  const discount = promoApplied ? subtotal * PROMO_DISCOUNT : 0;
  const tax = (subtotal - discount) * TAX_RATE;
  const total = subtotal - discount + tax + shippingCost;

  const validateShipping = (): boolean => {
    const next: Record<string, string> = {};
    if (!shipping.name.trim()) next.name = 'Full name is required';
    if (!shipping.email.trim()) next.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(shipping.email)) next.email = 'Enter a valid email';
    if (!shipping.address.trim()) next.address = 'Shipping address is required';
    if (!shipping.city.trim()) next.city = 'City is required';
    if (!shipping.postalCode.trim()) next.postalCode = 'Postal code is required';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const validatePayment = (): boolean => {
    const next: Record<string, string> = {};
    if (payment.method === 'CARD') {
      const raw = (payment.cardNumber || '').replace(/\s/g, '');
      if (!raw || raw.length < 13) next.cardNumber = 'Enter a valid card number';
      if (!/^\d{2}\/\d{2}$/.test(payment.expiry || '')) next.expiry = 'MM/YY';
      if (!/^\d{3,4}$/.test(payment.cvc || '')) next.cvc = 'CVC required';
      if (!payment.nameOnCard?.trim()) next.nameOnCard = 'Name on card is required';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      if (validateShipping()) setStep(2);
    } else if (step === 2) {
      if (validatePayment()) placeOrder();
    }
  };

  const placeOrder = async () => {
    setSubmitting(true);
    setErrors({});

    try {
      const receipt: ServerOrderReceipt = await submitOrder({
        customerName: shipping.name.trim(),
        customerEmail: shipping.email.trim(),
        shippingAddress: `${shipping.address.trim()}, ${shipping.city.trim()}, ${shipping.postalCode.trim()}`,
        items: items.map((item) => ({
          id: item.shoe.id,
          size: item.size,
          quantity: item.quantity,
        })),
      });

      const newOrder: Order = {
        id: receipt.orderRef,
        items,
        shipping,
        payment,
        subtotal,
        shippingCost,
        tax,
        discount,
        total: receipt.total,
        status: 'pending',
        createdAt: receipt.createdAt,
      };
      setOrder(newOrder);
      setSubmitting(false);
      setStep(3);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to place order';
      setErrors({ submit: message });
      setSubmitting(false);
    }
  };

  const formatCard = (v: string) => v.replace(/\s/g, '').replace(/(.{4})/g, '$1 ').trim();
  const formatExpiry = (v: string) => v.replace(/\D/g, '').replace(/^(\d{2})(\d{0,2})$/, '$1/$2');

  const paymentLabel: Record<PaymentMethod, string> = {
    CARD: 'Credit / Debit Card',
    APPLE_PAY: 'Apple Pay',
    CRYPTO: 'Crypto (USDC / ETH)',
  };

  const deliveryLabel: Record<DeliverySpeed, string> = {
    STANDARD: 'Standard — Free (5–7 business days)',
    EXPRESS: 'Express — $15.00 (2–3 business days)',
  };

  const progress = ((step - 1) / (STEP_COUNT - 1)) * 100;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-6 sm:p-12"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            transition={{ type: 'spring', damping: 22, stiffness: 300 }}
            className="relative w-full max-w-2xl max-h-[90vh] rounded-3xl bg-surface border border-white/10 backdrop-blur-xl shadow-2xl overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close */}
            <button
              onClick={onClose}
              className="absolute top-6 right-6 z-30 w-10 h-10 rounded-full bg-white/10 backdrop-blur border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-all"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Progress header */}
            <div className="px-8 py-6 border-b border-white/10">
              <h2 className="text-xl font-bold tracking-tighter text-white mb-2">
                {step === 3 ? 'Order Confirmed' : 'Checkout'}
              </h2>
              <motion.div
                className="w-full h-1.5 rounded-full bg-white/5 overflow-hidden mt-3"
              >
                <motion.div
                  className="h-full rounded-full bg-white"
                  style={{ width: `${progress}%` }}
                  transition={isReducedMotion ? { duration: 0 } : { duration: 0.4, ease: 'easeOut' }}
                />
              </motion.div>
              <div className="flex justify-between text-[10px] font-bold tracking-widest text-white/40 mt-2 uppercase">
                <span>Shipping</span>
                <span>Payment</span>
                <span>Confirmation</span>
              </div>
            </div>

            {/* Step content */}
            <div className="flex-1 overflow-y-auto px-8 py-6">
              {step === 1 && (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="flex items-center gap-3 mb-8">
                    <div className="w-8 h-8 rounded-full bg-white text-ink-900 flex items-center justify-center text-xs font-bold">1</div>
                    <h3 className="text-lg font-semibold text-white">Shipping &amp; Delivery</h3>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 text-sm font-medium text-white">
                        <Mail className="w-4 h-4 text-white/50" /> Full name
                      </label>
                      <input
                        type="text"
                        value={shipping.name}
                        onChange={(e) => setShipping({ ...shipping, name: e.target.value })}
                        placeholder="Jane Doe"
                        className={`w-full pl-8 pr-4 py-3 rounded-xl bg-white/5 border ${errors.name ? 'border-red-500' : 'border-white/10'} text-white focus:outline-none focus:border-white focus:ring-1 focus:ring-white/20 transition-all placeholder:text-white/30`}
                      />
                      {errors.name && <span className="text-xs text-red-400">{errors.name}</span>}
                    </div>
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 text-sm font-medium text-white">
                        <Mail className="w-4 h-4 text-white/50" /> Email
                      </label>
                      <input
                        type="email"
                        value={shipping.email}
                        onChange={(e) => setShipping({ ...shipping, email: e.target.value })}
                        placeholder="jane@example.com"
                        className={`w-full pl-8 pr-4 py-3 rounded-xl bg-white/5 border ${errors.email ? 'border-red-500' : 'border-white/10'} text-white focus:outline-none focus:border-white focus:ring-1 focus:ring-white/20 transition-all placeholder:text-white/30`}
                      />
                      {errors.email && <span className="text-xs text-red-400">{errors.email}</span>}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="flex items-center gap-2 text-sm font-medium text-white">
                      <MapPin className="w-4 h-4 text-white/50" /> Shipping address
                    </label>
                    <input
                      type="text"
                      value={shipping.address}
                      onChange={(e) => setShipping({ ...shipping, address: e.target.value })}
                      placeholder="123 Archive Lane"
                      className={`w-full pl-8 pr-4 py-3 rounded-xl bg-white/5 border ${errors.address ? 'border-red-500' : 'border-white/10'} text-white focus:outline-none focus:border-white focus:ring-1 focus:ring-white/20 transition-all placeholder:text-white/30`}
                    />
                    {errors.address && <span className="text-xs text-red-400">{errors.address}</span>}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 text-sm font-medium text-white">
                        <span className="w-4 h-4 flex items-center justify-center text-white/50">City</span> City
                      </label>
                      <input
                        type="text"
                        value={shipping.city}
                        onChange={(e) => setShipping({ ...shipping, city: e.target.value })}
                        placeholder="Brooklyn"
                        className={`w-full pl-8 pr-4 py-3 rounded-xl bg-white/5 border ${errors.city ? 'border-red-500' : 'border-white/10'} text-white focus:outline-none focus:border-white focus:ring-1 focus:ring-white/20 transition-all placeholder:text-white/30`}
                      />
                      {errors.city && <span className="text-xs text-red-400">{errors.city}</span>}
                    </div>
                    <div className="space-y-2">
                      <label className="flex items-center gap-2 text-sm font-medium text-white">
                        <span className="w-4 h-4 flex items-center justify-center text-white/50">#</span> Postal code
                      </label>
                      <input
                        type="text"
                        value={shipping.postalCode}
                        onChange={(e) => setShipping({ ...shipping, postalCode: e.target.value })}
                        placeholder="11201"
                        className={`w-full pl-8 pr-4 py-3 rounded-xl bg-white/5 border ${errors.postalCode ? 'border-red-500' : 'border-white/10'} text-white focus:outline-none focus:border-white focus:ring-1 focus:ring-white/20 transition-all placeholder:text-white/30`}
                      />
                      {errors.postalCode && <span className="text-xs text-red-400">{errors.postalCode}</span>}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className="text-sm font-medium text-white">Delivery speed</label>
                    <div className="grid grid-cols-2 gap-3">
                      {(['STANDARD', 'EXPRESS'] as DeliverySpeed[]).map((speed) => (
                        <button
                          key={speed}
                          type="button"
                          onClick={() => setShipping({ ...shipping, deliverySpeed: speed })}
                          className={`px-4 py-3 rounded-xl border text-sm font-medium transition-all ${
                            shipping.deliverySpeed === speed
                              ? 'bg-white text-ink-900 border-white shadow-[0_0_20px_rgba(255,255,255,0.25)]'
                              : 'bg-white/5 border-white/10 text-white hover:border-white/40'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span>{deliveryLabel[speed]}</span>
                            {shipping.deliverySpeed === speed && (
                              <CheckCircle2 className="w-4 h-4 fill-ink-900" />
                            )}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    className="w-full py-4 rounded-xl bg-white text-ink-900 font-semibold text-sm uppercase tracking-wider shadow-[0_0_20px_rgba(255,255,255,0.3)] hover:shadow-[0_0_30px_rgba(255,255,255,0.5)] transition-all"
                  >
                    <ArrowRight className="w-4 h-4 mr-2" /> Continue to Payment
                  </motion.button>
                </form>
              )}

              {step === 2 && (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="flex items-center gap-3 mb-8">
                    <div className="w-8 h-8 rounded-full bg-white text-ink-900 flex items-center justify-center text-xs font-bold">2</div>
                    <h3 className="text-lg font-semibold text-white">Payment &amp; Summary</h3>
                  </div>

                  {/* Order summary card */}
                  <div className="rounded-2xl bg-white/5 border border-white/10 p-5 mb-6 backdrop-blur">
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-white/60">Items ({items.reduce((s, i) => s + i.quantity, 0)})</span>
                      <span className="text-white tabular-nums">${subtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-white/60">Shipping</span>
                      <span className={`tabular-nums ${shipping.deliverySpeed === 'EXPRESS' ? 'text-red-400' : 'text-emerald-400'}`}>
                        {shipping.deliverySpeed === 'EXPRESS' ? '+$15.00' : 'Free'}
                      </span>
                    </div>
                    {promoApplied && (
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-white/60">Promo (VAULT10)</span>
                        <span className="text-emerald-400 tabular-nums">-${discount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-sm mb-1 text-white/60">
                      <span>Estimated tax</span>
                      <span className="tabular-nums">${tax.toFixed(2)}</span>
                    </div>
                    <div className="border-t border-white/10 pt-3 mt-3 flex justify-between text-base font-bold text-white">
                      <span>Total</span>
                      <span className="tabular-nums">${total.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Payment method */}
                  <div className="space-y-3">
                    <label className="text-sm font-medium text-white">Payment method</label>
                    <div className="space-y-3">
                      {(['CARD', 'APPLE_PAY', 'CRYPTO'] as PaymentMethod[]).map((method) => (
                        <button
                          key={method}
                          type="button"
                          onClick={() => setPayment({ ...payment, method })}
                          className={`flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all ${
                            payment.method === method
                              ? 'bg-white text-ink-900 border-white shadow-[0_0_20px_rgba(255,255,255,0.25)]'
                              : 'bg-white/5 border-white/10 text-white hover:border-white/40'
                          }`}
                        >
                          {method === 'CARD' && <CreditCard className="w-5 h-5 text-ink-900" />}
                          {method === 'APPLE_PAY' && <Phone className="w-5 h-5 text-ink-900" />}
                          {method === 'CRYPTO' && <Bitcoin className="w-5 h-5 text-ink-900" />}
                          <span className="font-medium">{paymentLabel[method]}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {payment.method === 'CARD' && (
                    <div className="space-y-6">
                      <div className="space-y-2">
                        <label className="flex items-center gap-2 text-sm font-medium text-white">
                          <CreditCard className="w-4 h-4 text-white/50" /> Card number
                        </label>
                        <input
                          type="text"
                          maxLength={19}
                          value={payment.cardNumber || ''}
                          onChange={(e) =>
                            setPayment({ ...payment, cardNumber: formatCard(e.target.value) })
                          }
                          placeholder="1234 5678 9012 3456"
                          className={`w-full pl-4 pr-4 py-3 rounded-xl bg-white/5 border ${errors.cardNumber ? 'border-red-500' : 'border-white/10'} text-white font-mono focus:outline-none focus:border-white focus:ring-1 focus:ring-white/20 transition-all placeholder:text-white/30`}
                        />
                        {errors.cardNumber && <span className="text-xs text-red-400">{errors.cardNumber}</span>}
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <label className="flex items-center gap-2 text-sm font-medium text-white">
                            <span className="w-4 h-4 flex items-center justify-center text-white/50">MM/YY</span> Expiry
                          </label>
                          <input
                            type="text"
                            maxLength={5}
                            value={payment.expiry || ''}
                            onChange={(e) =>
                              setPayment({ ...payment, expiry: formatExpiry(e.target.value) })
                            }
                            placeholder="12/30"
                            className={`w-full pl-4 pr-4 py-3 rounded-xl bg-white/5 border ${errors.expiry ? 'border-red-500' : 'border-white/10'} text-white font-mono focus:outline-none focus:border-white focus:ring-1 focus:ring-white/20 transition-all placeholder:text-white/30`}
                          />
                          {errors.expiry && <span className="text-xs text-red-400">{errors.expiry}</span>}
                        </div>
                        <div className="space-y-2">
                          <label className="flex items-center gap-2 text-sm font-medium text-white">
                            <Phone className="w-4 h-4 text-white/50" /> CVC
                          </label>
                          <input
                            type="text"
                            maxLength={4}
                            value={payment.cvc || ''}
                            onChange={(e) =>
                              setPayment({ ...payment, cvc: e.target.value.replace(/\D/g, '') })
                            }
                            placeholder="123"
                            className={`w-full pl-4 pr-4 py-3 rounded-xl bg-white/5 border ${errors.cvc ? 'border-red-500' : 'border-white/10'} text-white font-mono focus:outline-none focus:border-white focus:ring-1 focus:ring-white/20 transition-all placeholder:text-white/30`}
                          />
                          {errors.cvc && <span className="text-xs text-red-400">{errors.cvc}</span>}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="flex items-center gap-2 text-sm font-medium text-white">
                          <span className="w-4 h-4 flex items-center justify-center text-white/50">Name</span> Name on card
                        </label>
                        <input
                          type="text"
                          value={payment.nameOnCard || ''}
                          onChange={(e) => setPayment({ ...payment, nameOnCard: e.target.value })}
                          placeholder="JANE DOE"
                          className={`w-full pl-4 pr-4 py-3 rounded-xl bg-white/5 border ${errors.nameOnCard ? 'border-red-500' : 'border-white/10'} text-white focus:outline-none focus:border-white focus:ring-1 focus:ring-white/20 transition-all placeholder:text-white/30`}
                        />
                        {errors.nameOnCard && <span className="text-xs text-red-400">{errors.nameOnCard}</span>}
                      </div>
                    </div>
                  )}

                  <div className="mt-4 flex items-center gap-3">
                    <input
                      type="text"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                      placeholder="Promo code (e.g. VAULT10)"
                      className="flex-1 pl-4 pr-4 py-3 rounded-xl bg-white/5 border border-white/10 text-white focus:outline-none focus:border-white focus:ring-1 focus:ring-white/20 transition-all placeholder:text-white/30"
                    />
                    <button
                      type="button"
                      disabled={promoApplied}
                      onClick={() => {
                        if (promoCode.toUpperCase() === PROMO_CODE) {
                          setPromoApplied(true);
                          setErrors((prev) => {
                            const next = { ...prev };
                            delete next.promo;
                            return next;
                          });
                        } else {
                          setErrors((prev) => ({ ...prev, promo: 'Invalid promo code' }));
                        }
                      }}
                      className={`px-5 py-3 rounded-xl font-semibold text-sm transition-all ${
                        promoApplied
                          ? 'bg-emerald-500 text-ink-900'
                          : 'bg-white/5 border border-white/10 text-white hover:bg-white/10'
                      }`}
                    >
                      {promoApplied ? 'Applied' : 'Apply'}
                    </button>
                  </div>
                  {errors.promo && <span className="text-xs text-red-400">{errors.promo}</span>}
                  {errors.submit && <span className="text-xs text-red-400">{errors.submit}</span>}

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    type="submit"
                    disabled={submitting}
                    className={`w-full py-4 rounded-xl font-semibold text-sm uppercase tracking-wider transition-all shadow-lg disabled:opacity-50 disabled:cursor-not-allowed ${
                      submitting
                        ? 'bg-white/30 text-white/50 border border-white/10'
                        : 'bg-white text-ink-900 border-white shadow-[0_0_20px_rgba(255,255,255,0.3)] hover:shadow-[0_0_30px_rgba(255,255,255,0.5)]'
                    }`}
                  >
                    {submitting ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin mr-2" /> Processing…
                      </>
                    ) : (
                      <>
                        <ArrowRight className="w-4 h-4 mr-2" /> Place Order
                      </>
                    )}
                  </motion.button>
                </form>
              )}

              {step === 3 && order && (
                <div className="space-y-6 text-center">
                  <div className="flex items-center justify-center gap-3 mb-8">
                    <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                      <CheckCircle2 className="w-8 h-8" />
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-white/80 text-xs font-bold tracking-wider uppercase mb-6">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    Order placed
                  </div>

                  <div className="flex items-center justify-center gap-2 mb-8">
                    <span className="text-3xl font-bold tracking-tighter text-white tabular-nums">{order.id}</span>
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(order.id);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      }}
                      className="w-8 h-8 rounded-full bg-white/5 border border-white/10 text-white flex items-center justify-center hover:bg-white/10 transition-all"
                    >
                      {copied ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                    </button>
                    {copied && (
                      <span className="text-[10px] text-emerald-400 font-medium animate-pulse">Copied!</span>
                    )}
                  </div>

                  <div className="rounded-2xl bg-white/5 border border-white/10 p-6 mb-8 backdrop-blur">
                    <h4 className="text-xs font-bold tracking-widest text-white/50 uppercase mb-4">Order summary</h4>
                    <div className="space-y-3 mb-6">
                      {items.map((item) => (
                        <div key={`${item.shoe.id}-${item.size}`} className="flex items-center gap-4">
                          <img
                            src={item.shoe.image}
                            alt={item.shoe.model ?? ''}
                            className="w-12 h-12 rounded-xl object-cover bg-surface border border-white/10"
                          />
                          <div className="flex-1 text-left">
                            <div className="text-sm font-medium text-white">{item.shoe.model ?? ''}</div>
                            <div className="text-xs text-white/50">
                              {item.shoe.brand} • {item.size} × {item.quantity}
                            </div>
                          </div>
                          <span className="text-sm font-semibold text-white">
                            ${(item.shoe.price * item.quantity).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                    <div className="space-y-2 text-sm mb-6">
                      <div className="flex justify-between text-white/60">
                        <span>Subtotal</span>
                        <span className="tabular-nums">${subtotal.toFixed(2)}</span>
                      </div>
                      {shippingCost > 0 && (
                        <div className="flex justify-between text-white/60">
                          <span>Express shipping</span>
                          <span className="tabular-nums">+${shippingCost.toFixed(2)}</span>
                        </div>
                      )}
                      {discount > 0 && (
                        <div className="flex justify-between text-emerald-400">
                          <span>Promo discount</span>
                          <span className="text-emerald-400 tabular-nums">-${discount.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-white/60">
                        <span>Tax</span>
                        <span className="tabular-nums">${tax.toFixed(2)}</span>
                      </div>
                    </div>
                    <div className="border-t border-white/10 pt-4 flex justify-between text-lg font-bold text-white">
                      <span>Total charged</span>
                      <span className="tabular-nums">${total.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white/5 border border-white/10 p-6 backdrop-blur">
                    <h4 className="text-xs font-bold tracking-widest text-white/50 uppercase mb-4">
                      Estimated delivery
                    </h4>
                    <div className="flex items-center gap-4 text-white">
                      <Truck className="w-5 h-5 text-emerald-400" />
                      <div>
                        <div className="text-sm font-medium">
                          {shipping.deliverySpeed === 'EXPRESS'
                            ? '2–3 business days'
                            : '5–7 business days'}
                        </div>
                        <div className="text-xs text-white/50">
                          {shipping.city}, {shipping.postalCode}
                        </div>
                      </div>
                    </div>
                  </div>

                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => onOrderComplete(order.id, order)}
                    className="w-full py-4 rounded-xl bg-emerald-500 text-ink-900 font-semibold text-sm uppercase tracking-wider shadow-[0_0_20px_rgba(16,185,129,0.3)] hover:shadow-[0_0_30px_rgba(16,185,129,0.5)] transition-all"
                  >
                    View Order History
                  </motion.button>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default CheckoutModal;
