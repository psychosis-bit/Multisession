import type { ShoeItem, ShoeCategory } from '@/types/shoe';
import { SHOES as LOCAL_SHOES, BRANDS as LOCAL_BRANDS, CATEGORIES } from '@/data/shoes';

const API_BASE = '/api';
const DEFAULT_ACCENT = '#c8ff00';

/** Order submitted to the server — no client prices/totals. */
export interface OrderSubmission {
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  shippingAddress: string;
  items: Array<{ id: string; size: string; quantity: number }>;
}

/** Verified server receipt returned after a successful order. */
export interface ServerOrderReceipt {
  orderRef: string;
  items: Array<{ id: string; size: string; quantity: number }>;
  subtotal: number;
  total: number;
  status: string;
  createdAt: string;
}

/** Order returned from the admin orders list endpoint. */
export interface AdminOrder {
  id: string;
  orderRef: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  shippingAddress: string;
  items: Array<{ id: string; size: string; quantity: number; price?: number }>;
  subtotal: number;
  total: number;
  status: string;
  createdAt: string;
}

/** Admin auth header value. */
function adminHeaders(pin: string): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'x-admin-pin': pin,
  };
}

function mapRowToShoe(row: Record<string, unknown>): ShoeItem {
  const rawAccent = row.accent_color;
  const accentColor = rawAccent && typeof rawAccent === 'string' && rawAccent.startsWith('#')
    ? rawAccent
    : DEFAULT_ACCENT;

  return {
    id: String(row.id ?? ''),
    brand: String(row.brand ?? ''),
    model: String(row.model ?? ''),
    colorway: String(row.colorway ?? ''),
    category: (row.category as ShoeCategory) ?? 'Sneakers',
    releaseYear: Number(row.release_year) ?? new Date().getFullYear(),
    price: Number(row.price) ?? 0,
    image: String(row.image ?? ''),
    accentColor,
    sizes: Array.isArray(row.sizes) ? row.sizes.map(String) : (row.sizes ? String(row.sizes).split(',').map(s => s.trim()) : []),
    materials: Array.isArray(row.materials) ? row.materials.map(String) : (row.materials ? String(row.materials).split(',').map(s => s.trim()) : []),
    story: String(row.story ?? ''),
    badge: row.badge as ShoeItem['badge'],
    sku: row.sku ? String(row.sku) : undefined,
    fitNote: row.fit_note as ShoeItem['fitNote'],
  };
}

function validateShoeItem(item: unknown): item is ShoeItem {
  if (!item || typeof item !== 'object') return false;
  const shoe = item as Record<string, unknown>;
  return (
    typeof shoe.id === 'string' &&
    typeof shoe.brand === 'string' &&
    typeof shoe.model === 'string' &&
    typeof shoe.colorway === 'string' &&
    typeof shoe.category === 'string' &&
    typeof shoe.releaseYear === 'number' &&
    typeof shoe.price === 'number' &&
    typeof shoe.image === 'string' &&
    typeof shoe.accentColor === 'string' &&
    Array.isArray(shoe.sizes) &&
    Array.isArray(shoe.materials) &&
    typeof shoe.story === 'string'
  );
}

/**
 * Fetches the catalog from /api/shoes.
 * Falls back to local SHOES if API is unreachable, returns empty, or returns invalid data.
 */
export async function fetchCatalogShoes(): Promise<ShoeItem[]> {
  try {
    const res = await fetch(`${API_BASE}/shoes`);

    if (!res.ok) {
      console.warn('[shoeService] API error, falling back to local:', res.status);
      return LOCAL_SHOES;
    }

    const data = await res.json();

    if (!Array.isArray(data) || data.length === 0) {
      console.info('[shoeService] API returned empty or non-array catalog — using local catalog');
      return LOCAL_SHOES;
    }

    const mapped = data.map(mapRowToShoe);
    const validShoes = mapped.filter(validateShoeItem);

    if (validShoes.length === 0) {
      console.warn('[shoeService] No valid shoes in API response — using local catalog');
      return LOCAL_SHOES;
    }

    if (validShoes.length !== mapped.length) {
      console.warn(`[shoeService] Filtered out ${mapped.length - validShoes.length} invalid shoe entries`);
    }

    // Merge with local shoes, deduplicating by id (DB shoes take priority)
    const localMap = new Map(LOCAL_SHOES.map(s => [s.id, s]));
    validShoes.forEach(s => localMap.set(s.id, s));
    const merged = Array.from(localMap.values());

    console.info(`[shoeService] Loaded ${validShoes.length} valid shoes from API, merged with ${LOCAL_SHOES.length} local = ${merged.length} total`);
    return merged;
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
  // Fall back to sessionStorage if no pin was passed in (e.g. modal reopened
  // with authenticated state restored but pin state cleared).
  const pin = adminPin?.trim() || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('vault_admin_pin')?.trim() || '' : '');

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary);

  const res = await fetch(`${API_BASE}/upload`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-admin-pin': pin,
    },
    body: JSON.stringify({
      fileName: file.name,
      contentType: file.type,
      fileData: base64,
    }),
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
  // Fall back to sessionStorage if no pin was passed in.
  const pin = adminPin?.trim() || (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('vault_admin_pin')?.trim() || '' : '');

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
      'x-admin-pin': pin,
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
 * Submits a completed checkout order to /api/orders.
 * Sends only customer info + item refs (no client prices/totals).
 * Returns the verified server receipt: { orderRef, items, subtotal, total, status, createdAt }.
 * Throws on 4xx/5xx so the caller can surface inline errors.
 */
export async function submitOrder(order: OrderSubmission): Promise<ServerOrderReceipt> {
  const res = await fetch(`${API_BASE}/orders`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(order),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Order submission failed' }));
    throw new Error(error.error || `Order submission failed (${res.status})`);
  }

  return res.json();
}

/**
 * Admin: fetch all orders. Requires admin PIN via x-admin-pin header.
 */
export async function fetchAdminOrders(pin: string): Promise<AdminOrder[]> {
  const res = await fetch(`${API_BASE}/orders`, {
    method: 'GET',
    headers: {
      'x-admin-pin': pin,
    },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Fetch orders failed' }));
    throw new Error(error.error || `Fetch orders failed (${res.status})`);
  }

  return res.json();
}

/**
 * Admin: update order status. Requires admin PIN via x-admin-pin header.
 * Payload matches { id?: string; orderRef?: string; status: string }.
 */
export async function updateOrderStatus(
  pin: string,
  payload: { id?: string; orderRef?: string; status: string },
): Promise<AdminOrder> {
  const res = await fetch(`${API_BASE}/orders`, {
    method: 'PATCH',
    headers: adminHeaders(pin),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Update order status failed' }));
    throw new Error(error.error || `Update order status failed (${res.status})`);
  }

  return res.json();
}

/**
 * Admin: update a shoe listing (price, badge, soldOut). Requires admin PIN.
 */
export async function updateShoeListing(
  pin: string,
  payload: { id: string; price?: number; badge?: string; soldOut?: boolean },
): Promise<ShoeItem> {
  const res = await fetch(`${API_BASE}/shoes`, {
    method: 'PATCH',
    headers: adminHeaders(pin),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Update shoe listing failed' }));
    throw new Error(error.error || `Update shoe listing failed (${res.status})`);
  }

  const updated = await res.json();
  return mapRowToShoe(updated);
}

/**
 * Admin: delete a shoe listing. Requires admin PIN.
 */
export async function deleteShoeListing(pin: string, id: string): Promise<void> {
  const res = await fetch(`${API_BASE}/shoes?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: {
      'x-admin-pin': pin,
    },
  });

  if (!res.ok) {
    const error = await res.json().catch(() => ({ error: 'Delete shoe listing failed' }));
    throw new Error(error.error || `Delete shoe listing failed (${res.status})`);
  }
}

/**
 * Track a customer order by orderRef + contact. Returns the matching order or null.
 */
export async function trackCustomerOrder(
  orderRef: string,
  contact: string,
): Promise<AdminOrder | null> {
  const res = await fetch(
    `${API_BASE}/orders?orderRef=${encodeURIComponent(orderRef)}&contact=${encodeURIComponent(contact)}`,
    {
      method: 'GET',
    },
  );

  if (!res.ok) {
    if (res.status === 404) return null;
    const error = await res.json().catch(() => ({ error: 'Order tracking failed' }));
    throw new Error(error.error || `Order tracking failed (${res.status})`);
  }

  return res.json();
}

/**
 * Backward-compatible wrapper used by App.tsx.
 * Adapts the legacy order payload shape to the new server contract and returns
 * the legacy { success, orderId?, error? } result shape.
 */
export async function saveOrderToSupabase(orderPayload: {
  items: Array<{ shoeId: string; size: string; quantity: number; price: number }>;
  total: number;
  customerEmail?: string;
  customerName?: string;
  status?: string;
}): Promise<{ success: boolean; orderId?: string; error?: string }> {
  try {
    const receipt = await submitOrder({
      customerName: orderPayload.customerName || '',
      customerEmail: orderPayload.customerEmail || '',
      customerPhone: '',
      shippingAddress: '',
      items: orderPayload.items.map((i) => ({ id: i.shoeId, size: i.size, quantity: i.quantity })),
    });
    return { success: true, orderId: receipt.orderRef };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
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