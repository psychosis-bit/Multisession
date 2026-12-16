export type ToastType = 'bag' | 'wishlist' | 'order' | 'admin';

export interface ToastItem {
  id: number;
  message: string;
  type: ToastType;
}