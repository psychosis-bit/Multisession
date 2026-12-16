import { ShoeItem, ShoeCategory } from './shoe';

export interface AdminFormData {
  brand: string;
  model: string;
  colorway: string;
  category: ShoeCategory;
  price: number;
  badge: ShoeItem['badge'] | '';
  sku: string;
  releaseYear: number;
  materials: string;
  fitNote: string;
  sizes: string[];
  accentColor: string;
  story: string;
}

export interface AdminUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onShoePublished: (newShoe: ShoeItem) => void;
}

export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

export const DEFAULT_ADMIN_PIN = '2026';
export const AUTH_STORAGE_KEY = 'vault_admin_authenticated';

export function getAdminPin(): string {
  return (import.meta.env.VITE_ADMIN_PIN as string | undefined) || DEFAULT_ADMIN_PIN;
}

export function isAdminAuthenticated(): boolean {
  if (typeof sessionStorage === 'undefined') return false;
  return sessionStorage.getItem(AUTH_STORAGE_KEY) === 'true';
}

export function setAdminAuthenticated(value: boolean): void {
  if (typeof sessionStorage === 'undefined') return;
  if (value) {
    sessionStorage.setItem(AUTH_STORAGE_KEY, 'true');
  } else {
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
  }
}
