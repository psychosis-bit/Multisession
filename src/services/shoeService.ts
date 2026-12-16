import { getSupabaseClient } from '@/lib/supabase';
import type { ShoeItem, ShoeCategory } from '@/types/shoe';
import { SHOES as LOCAL_SHOES, BRANDS as LOCAL_BRANDS, CATEGORIES } from '@/data/shoes';

/**
 * Sanitizes a filename to kebab-case, preserving the extension.
 */
export function sanitizeFilename(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const name = filename
    .slice(0, -(ext.length + 1))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 80);
  return `${name}.${ext}`;
}

/**
 * Maps a Supabase row to a ShoeItem.
 */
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
 * Fetches the catalog from Supabase 'shoes' table.
 * Falls back to local SHOES if Supabase is unconfigured, empty, or unreachable.
 */
export async function fetchCatalogShoes(): Promise<ShoeItem[]> {
  const client = getSupabaseClient();

  if (!client) {
    console.info('[shoeService] Supabase not configured — using local catalog');
    return LOCAL_SHOES;
  }

  try {
    const { data, error } = await client
      .from('shoes')
      .select('*')
      .order('release_year', { ascending: false });

    if (error) {
      console.warn('[shoeService] Supabase query error, falling back to local:', error.message);
      return LOCAL_SHOES;
    }

    if (!data || data.length === 0) {
      console.info('[shoeService] Supabase returned empty catalog — using local catalog');
      return LOCAL_SHOES;
    }

    const shoes = data.map(mapRowToShoe);
    console.info(`[shoeService] Loaded ${shoes.length} shoes from Supabase`);
    return shoes;
  } catch (err) {
    console.warn('[shoeService] Supabase unreachable, falling back to local:', err);
    return LOCAL_SHOES;
  }
}

/**
 * Uploads a shoe image to the 'shoe-images' storage bucket.
 * Returns the public URL.
 */
export async function uploadShoeImage(file: File): Promise<string> {
  const client = getSupabaseClient();

  if (!client) {
    throw new Error('Supabase not configured — cannot upload image');
  }

  const sanitizedName = sanitizeFilename(file.name);
  const path = `shoes/${Date.now()}-${sanitizedName}`;

  const { error: uploadError } = await client.storage
    .from('shoe-images')
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Image upload failed: ${uploadError.message}`);
  }

  const { data } = client.storage.from('shoe-images').getPublicUrl(path);
  return data.publicUrl;
}

/**
 * Inserts a new sneaker row into Supabase 'shoes'.
 * Returns the created ShoeItem.
 */
export async function createShoeListing(
  newShoe: Omit<ShoeItem, 'id'> & { id?: string }
): Promise<ShoeItem> {
  const client = getSupabaseClient();

  if (!client) {
    throw new Error('Supabase not configured — cannot create shoe listing');
  }

  const id = newShoe.id || `${newShoe.brand}-${newShoe.model}-${newShoe.colorway}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  const row = {
    id,
    brand: newShoe.brand,
    model: newShoe.model,
    colorway: newShoe.colorway,
    category: newShoe.category,
    release_year: newShoe.releaseYear,
    price: newShoe.price,
    image: newShoe.image,
    accent_color: newShoe.accentColor,
    sizes: newShoe.sizes,
    materials: newShoe.materials,
    story: newShoe.story,
    badge: newShoe.badge,
    sku: newShoe.sku,
    fit_note: newShoe.fitNote,
  };

  const { data, error } = await client
    .from('shoes')
    .insert(row)
    .select()
    .single();

  if (error) {
    throw new Error(`Failed to create shoe listing: ${error.message}`);
  }

  return mapRowToShoe(data);
}

/**
 * Persists a completed checkout order to Supabase 'orders'.
 * Gracefully no-ops if Supabase is unconfigured or unreachable.
 */
export async function saveOrderToSupabase(orderPayload: {
  items: Array<{ shoeId: string; size: string; quantity: number; price: number }>;
  total: number;
  customerEmail?: string;
  customerName?: string;
  status?: string;
}): Promise<{ success: boolean; orderId?: string; error?: string }> {
  const client = getSupabaseClient();

  if (!client) {
    console.info('[shoeService] Supabase not configured — order not persisted to backend');
    return { success: true };
  }

  try {
    const { data, error } = await client
      .from('orders')
      .insert({
        items: orderPayload.items,
        total: orderPayload.total,
        customer_email: orderPayload.customerEmail,
        customer_name: orderPayload.customerName,
        status: orderPayload.status || 'completed',
      })
      .select('id')
      .single();

    if (error) {
      console.warn('[shoeService] Failed to save order:', error.message);
      return { success: false, error: error.message };
    }

    return { success: true, orderId: data.id };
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