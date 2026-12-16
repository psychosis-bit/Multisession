import type { ShoeItem, ShoeCategory } from '@/types/shoe';
import { SHOES as LOCAL_SHOES, BRANDS as LOCAL_BRANDS, CATEGORIES } from '@/data/shoes';

const API_BASE = '/api';

function mapRowToShoe(row: Record<string, unknown>): ShoeItem {
  return {
    id: String(row.id),
    brand: String(row.brand),
    model: String(row.model),
    colorway: String(row.colorway),
    category: row.category as ShoeCategory,
    releaseYear: Number(row.release_year),
    price: Number(row.price),
    image: String(row.image),
    accentColor: String(row.accent_color),
    sizes: Array.isArray(row.sizes) ? row.sizes.map(String) : String(row.sizes).split(',').map(s => s.trim()),
    materials: Array.isArray(row.materials) ? row.materials.map(String) : String(row.materials).split(',').map(s => s.trim()),
    story: String(row.story),
    badge: row.badge as ShoeItem['badge'],
    sku: row.sku ? String(row.sku) : undefined,
    fitNote: row.fit_note as ShoeItem['fitNote'],
  };
}

/**
 * Fetches the catalog from /api/shoes.
 * Falls back to local SHOES if API is unreachable or returns empty.
 */
export async function fetchCatalogShoes(): Promise<ShoeItem[]> {
  try {
    const res = await fetch(`${API_BASE}/shoes`);

    if (!res.ok) {
      console.warn('[shoeService] API error, falling back to local:', res.status);
      return LOCAL_SHOES;
    }

    const data = await res.json();

    if (!data || data.length === 0) {
      console.info('[shoeService] API returned empty catalog — using local catalog');
      return LOCAL_SHOES;
    }

    const shoes = data.map(mapRowToShoe);
    console.info(`[shoeService] Loaded ${shoes.length} shoes from API`);
    return shoes;
  } catch (err) {
    console.warn('[shoeService] API unreachable, falling back to local:', err);
    return LOCAL_SHOES;
  }
}

/**
 * Uploads a shoe image to Vercel Blob via /api/upload.
 * Returns the public URL.
 */
export async function uploadShoeImage(file: File, adminPin: string): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`${API_BASE}/upload`, {
    method: 'POST',
    headers: {
      'x-admin-pin': adminPin,
    },
    body: formData,
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Upload failed' }));
    throw new Error(`Image upload failed: ${error.error}`);
  }

  const data = await res.json();
  return data.url;
}

/**
 * Inserts a new sneaker via /api/shoes (POST).
 * Returns the created ShoeItem.
 */
export async function createShoeListing(
  newShoe: Omit<ShoeItem, 'id'> & { id?: string },
  adminPin: string
): Promise<ShoeItem> {
  const id = newShoe.id || `${newShoe.brand}-${newShoe.model}-${newShoe.colorway}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const payload = {
    id,
    brand: newShoe.brand,
    model: newShoe.model,
    colorway: newShoe.colorway,
    category: newShoe.category,
    releaseYear: newShoe.releaseYear,
    price: newShoe.price,
    image: newShoe.image,
    accentColor: newShoe.accentColor,
    sizes: newShoe.sizes,
    materials: newShoe.materials,
    story: newShoe.story,
    badge: newShoe.badge,
    sku: newShoe.sku,
    fitNote: newShoe.fitNote,
  };

  const res = await fetch(`${API_BASE}/shoes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-pin': adminPin,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Create failed' }));
    throw new Error(`Failed to create shoe listing: ${error.error}`);
  }

  const created = await res.json();
  return mapRowToShoe(created);
}

/**
 * Persists a completed checkout order to /api/orders.
 * Gracefully no-ops if API is unreachable.
 */
export async function saveOrderToSupabase(orderPayload: {
  items: Array<{ shoeId: string; size: string; quantity: number; price: number }>;
  total: number;
  customerEmail?: string;
  customerName?: string;
  status?: string;
}): Promise<{ success: boolean; orderId?: string; error?: string }> {
  try {
    const res = await fetch(`${API_BASE}/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(orderPayload),
    });

    if (!res.ok) {
      const error = await res.json().catch(() => ({ error: 'Order save failed' }));
      console.warn('[shoeService] Failed to save order:', error.error);
      return { success: false, error: error.error };
    }

    const data = await res.json();
    return { success: true, orderId: data.orderId };
  } catch (err) {
    console.warn('[shoeService] Order save failed (offline/unreachable):', err);
    return { success: false, error: String(err) };
  }
}

/**
 * Returns local brands list (always available).
 */
export function getLocalBrands(): string[] {
  return LOCAL_BRANDS;
}

/**
 * Returns local categories list (always available).
 */
export function getLocalCategories(): ShoeCategory[] {
  return CATEGORIES;
}