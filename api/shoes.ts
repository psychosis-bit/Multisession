import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getSql, ensureTables, asRows } from './_db.js';
import { getHeader } from './_headers.js';
import { del } from '@vercel/blob';
import { timingSafeEqual, createHash } from 'node:crypto';
import { rateLimit } from './_rateLimit.js';

interface ShoeRow {
  id: string;
  brand: string;
  model: string;
  colorway: string;
  category: string;
  release_year: number;
  price: number;
  image: string;
  accent_color: string;
  sizes: string[];
  materials: string[];
  story: string;
  badge: string | null;
  sku: string | null;
  fit_note: string | null;
  sold_out: boolean;
}

const DEFAULT_ACCENT = '#c8ff00';

/**
 * Safely maps a raw database row (Record<string, unknown>) to a typed ShoeRow.
 * Uses safe coercion for all fields.
 */
function mapShoeRow(raw: Record<string, unknown>): ShoeRow {
  return {
    id: String(raw.id ?? ''),
    brand: String(raw.brand ?? ''),
    model: String(raw.model ?? ''),
    colorway: String(raw.colorway ?? ''),
    category: String(raw.category ?? ''),
    release_year: Number(raw.release_year ?? 0),
    price: Number(raw.price ?? 0),
    image: String(raw.image ?? ''),
    accent_color: String(raw.accent_color ?? ''),
    sizes: Array.isArray(raw.sizes) ? raw.sizes.map(String) : (raw.sizes ? String(raw.sizes).split(',').map(s => s.trim()) : []),
    materials: Array.isArray(raw.materials) ? raw.materials.map(String) : (raw.materials ? String(raw.materials).split(',').map(s => s.trim()) : []),
    story: String(raw.story ?? ''),
    badge: raw.badge ? String(raw.badge) : null,
    sku: raw.sku ? String(raw.sku) : null,
    fit_note: raw.fit_note ? String(raw.fit_note) : null,
    sold_out: Boolean(raw.sold_out ?? false),
  };
}

function mapRowToShoe(row: ShoeRow): Record<string, unknown> {
  const rawAccent = row.accent_color;
  const accentColor = rawAccent && typeof rawAccent === 'string' && rawAccent.startsWith('#')
    ? rawAccent
    : DEFAULT_ACCENT;

  return {
    id: row.id,
    brand: row.brand,
    model: row.model,
    colorway: row.colorway,
    category: row.category,
    releaseYear: row.release_year,
    price: row.price,
    image: row.image,
    accentColor,
    sizes: row.sizes,
    materials: row.materials,
    story: row.story,
    badge: row.badge,
    sku: row.sku,
    fitNote: row.fit_note,
    soldOut: Boolean(row.sold_out),
  };
}

function verifyAdminPin(req: VercelRequest): { valid: boolean; status?: number; error?: string } {
  const adminPin = getHeader(req, 'x-admin-pin')?.trim();
  const expectedPin = process.env.ADMIN_PIN?.trim();

  if (!expectedPin) {
    console.error('[api/shoes] ADMIN_PIN environment variable is not set');
    return { valid: false, status: 500, error: 'Server configuration error: ADMIN_PIN not set' };
  }

  // Constant-time comparison to prevent timing attacks. Hash both values to
  // fixed-length SHA-256 digests before comparing with timingSafeEqual.
  const expectedHash = createHash('sha256').update(expectedPin).digest();
  const providedHash = createHash('sha256').update(adminPin ?? '').digest();

  if (!timingSafeEqual(expectedHash, providedHash)) {
    return { valid: false, status: 401, error: 'Invalid admin PIN' };
  }

  return { valid: true };
}

function getIdFromRequest(req: VercelRequest): string | null {
  const queryId = req.query?.id as string | undefined;
  if (queryId) return queryId;

  const body = req.body as { id?: string } | undefined;
  if (body?.id) return body.id;

  return null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    await ensureTables();
    const sql = getSql();

    if (req.method === 'GET') {
      try {
        const rows = asRows(await sql`SELECT * FROM public.shoes ORDER BY created_at DESC`);
        const shoes = rows.map(mapShoeRow).map(mapRowToShoe);
        return res.status(200).json(shoes);
      } catch (dbErr) {
        const message = dbErr instanceof Error ? dbErr.message : String(dbErr);
        console.error('[api/shoes] Database query failed:', message);
        return res.status(500).json({ error: message });
      }
    }

    // All mutating methods require admin PIN
    const pinCheck = verifyAdminPin(req);
    if (!pinCheck.valid) {
      return res.status(pinCheck.status!).json({ error: pinCheck.error });
    }

    if (req.method === 'POST') {
      // Per-IP rate limiting to throttle rapid shoe creation attempts.
      const rateLimitResult = rateLimit(req);
      if (!rateLimitResult.allowed) {
        res.setHeader('Retry-After', String(rateLimitResult.retryAfter));
        return res.status(429).json({
          error: 'Too many requests. Please try again later.',
          retryAfter: rateLimitResult.retryAfter,
        });
      }

      const shoe = req.body as {
        id?: string;
        brand: string;
        model: string;
        colorway: string;
        category: string;
        releaseYear: number;
        price: number;
        image: string;
        accentColor: string;
        sizes: string[];
        materials: string[];
        story: string;
        badge?: string;
        sku?: string;
        fitNote?: string;
        soldOut?: boolean;
      };

      // Basic validation
      if (!shoe.brand || !shoe.model || !shoe.colorway || !shoe.category) {
        return res.status(400).json({ error: 'Missing required fields: brand, model, colorway, category' });
      }
      if (typeof shoe.releaseYear !== 'number' || shoe.releaseYear < 1900 || shoe.releaseYear > new Date().getFullYear() + 1) {
        return res.status(400).json({ error: 'Invalid releaseYear' });
      }
      if (typeof shoe.price !== 'number' || shoe.price < 0) {
        return res.status(400).json({ error: 'Invalid price: must be a non-negative number' });
      }
      if (!shoe.image) {
        return res.status(400).json({ error: 'Image URL is required' });
      }
      if (!shoe.accentColor || !shoe.accentColor.startsWith('#')) {
        return res.status(400).json({ error: 'Invalid accentColor: must be a hex color' });
      }
      if (!Array.isArray(shoe.sizes) || shoe.sizes.length === 0) {
        return res.status(400).json({ error: 'Sizes must be a non-empty array' });
      }
      if (!Array.isArray(shoe.materials) || shoe.materials.length === 0) {
        return res.status(400).json({ error: 'Materials must be a non-empty array' });
      }
      if (!shoe.story) {
        return res.status(400).json({ error: 'Story is required' });
      }

      const id = shoe.id || `${shoe.brand}-${shoe.model}-${shoe.colorway}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

      try {
        const result = asRows(await sql`
          INSERT INTO public.shoes (
            id, brand, model, colorway, category, release_year, price,
            image, accent_color, sizes, materials, story, badge, sku, fit_note, sold_out
          ) VALUES (
            ${id}, ${shoe.brand}, ${shoe.model}, ${shoe.colorway}, ${shoe.category},
            ${shoe.releaseYear}, ${shoe.price}, ${shoe.image}, ${shoe.accentColor},
            ${shoe.sizes}, ${shoe.materials}, ${shoe.story}, ${shoe.badge || null},
            ${shoe.sku || null}, ${shoe.fitNote || null}, ${shoe.soldOut || false}
          )
          RETURNING *
        `);

        return res.status(201).json(mapRowToShoe(mapShoeRow(result[0])));
      } catch (dbErr) {
        const message = dbErr instanceof Error ? dbErr.message : String(dbErr);
        console.error('[api/shoes] Insert failed:', message);
        return res.status(500).json({ error: message });
      }
    }

    if (req.method === 'PATCH') {
      // Per-IP rate limiting to throttle rapid shoe update attempts.
      const rateLimitResult = rateLimit(req);
      if (!rateLimitResult.allowed) {
        res.setHeader('Retry-After', String(rateLimitResult.retryAfter));
        return res.status(429).json({
          error: 'Too many requests. Please try again later.',
          retryAfter: rateLimitResult.retryAfter,
        });
      }

      const update = req.body as {
        id: string;
        price?: number;
        badge?: string | null;
        soldOut?: boolean;
      };

      if (!update.id) {
        return res.status(400).json({ error: 'Missing required field: id' });
      }

      if (update.price !== undefined && (typeof update.price !== 'number' || update.price < 0)) {
        return res.status(400).json({ error: 'Invalid price: must be a non-negative number' });
      }

      // Check if shoe exists
      try {
        const existing = asRows(await sql`SELECT * FROM public.shoes WHERE id = ${update.id}`);

        if (existing.length === 0) {
          return res.status(404).json({ error: 'Shoe not found' });
        }

        const current = mapShoeRow(existing[0]);

        const result = asRows(await sql`
          UPDATE public.shoes SET
            price = ${update.price ?? current.price},
            badge = ${update.badge ?? current.badge},
            sold_out = ${update.soldOut ?? current.sold_out}
          WHERE id = ${update.id}
          RETURNING *
        `);

        return res.status(200).json(mapRowToShoe(mapShoeRow(result[0])));
      } catch (dbErr) {
        const message = dbErr instanceof Error ? dbErr.message : String(dbErr);
        console.error('[api/shoes] Update failed:', message);
        return res.status(500).json({ error: message });
      }
    }

    if (req.method === 'DELETE') {
      // Per-IP rate limiting to throttle rapid shoe deletion attempts.
      const rateLimitResult = rateLimit(req);
      if (!rateLimitResult.allowed) {
        res.setHeader('Retry-After', String(rateLimitResult.retryAfter));
        return res.status(429).json({
          error: 'Too many requests. Please try again later.',
          retryAfter: rateLimitResult.retryAfter,
        });
      }

      const id = getIdFromRequest(req);

      if (!id) {
        return res.status(400).json({ error: 'Missing required parameter: id' });
      }

      try {
        // Query the row first to get image URL for blob deletion
        const existing = asRows(await sql`SELECT * FROM public.shoes WHERE id = ${id}`);

        if (existing.length === 0) {
          return res.status(404).json({ error: 'Shoe not found' });
        }

        const shoe = mapShoeRow(existing[0]);

        // Attempt to delete Vercel Blob image if it's a Vercel Blob URL
        const imageUrl = shoe.image;
        if (imageUrl && imageUrl.includes('.blob.vercel-storage.com')) {
          try {
            await del(imageUrl);
          } catch (blobErr) {
            console.warn('[api/shoes] Non-fatal blob deletion error:', blobErr);
          }
        }

        // Delete the row
        await sql`DELETE FROM public.shoes WHERE id = ${id}`;

        return res.status(200).json({ deleted: true, id });
      } catch (dbErr) {
        const message = dbErr instanceof Error ? dbErr.message : String(dbErr);
        console.error('[api/shoes] Delete failed:', message);
        return res.status(500).json({ error: message });
      }
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[api/shoes] Unhandled error:', message);
    return res.status(500).json({ error: message });
  }
}