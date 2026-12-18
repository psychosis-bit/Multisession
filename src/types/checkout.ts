import { BagItem } from './shoe';

export type DeliverySpeed = 'STANDARD' | 'EXPRESS';

export type PaymentMethod = 'CARD' | 'APPLE_PAY' | 'CRYPTO';

export interface ShippingInfo {
  name: string;
  email: string;
  address: string;
  city: string;
  postalCode: string;
  deliverySpeed: DeliverySpeed;
}

export interface PaymentInfo {
  method: PaymentMethod;
  cardNumber?: string;
  expiry?: string;
  cvc?: string;
  nameOnCard?: string;
}

export interface CheckoutFormErrors {
  name?: string;
  email?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  cardNumber?: string;
  expiry?: string;
  cvc?: string;
  nameOnCard?: string;
}

export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled';

export interface Order {
  id: string;
  items: BagItem[];
  shipping: ShippingInfo;
  payment: PaymentInfo;
  subtotal: number;
  shippingCost: number;
  tax: number;
  discount: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
}

export interface CheckoutModalProps {
  items: BagItem[];
  subtotal: number;
  isOpen: boolean;
  onClose: () => void;
  onOrderComplete: (orderId: string, order: Order) => void;
}
