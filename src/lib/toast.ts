import type { ToastItem } from '../types/toast';

const listeners = new Set<(toasts: ToastItem[]) => void>();
let toasts: ToastItem[] = [];

export function showToast(type: ToastItem['type'], message: string): void {
  const id = Date.now() + Math.random();
  const newToast: ToastItem = { id, message, type };
  toasts = [...toasts, newToast];
  listeners.forEach((listener) => listener(toasts));
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id);
    listeners.forEach((listener) => listener(toasts));
  }, 4000);
}

export function subscribe(listener: (toasts: ToastItem[]) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getToasts(): ToastItem[] {
  return toasts;
}