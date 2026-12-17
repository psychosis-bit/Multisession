import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getSql, ensureTables } from './_db';
import { del } from '@vercel/blob';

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

function checkAdminPin(req: VercelRequest): { valid: boolean; status?: number; error?: string } {
  const adminPin = req.headers.get('x-admin-pin');
  const expectedPin = process.env.ADMIN_PIN;

  if (!expectedPin) {
    console.error('[api/shoes] ADMIN_PIN environment variable is not set');
    return { valid: false, status: 500, error: 'Server configuration error' };
  }

  if (adminPin !== expectedPin) {
    return { valid: false, status: 401, error: 'Invalid admin PIN' };
  }

  return { valid: true };
}

function getIdFromRequest(req: VercelRequest): string | null {
  // Try query param first
  const queryId = req.query?.id as string | undefined;
  if (queryId) return queryId;

  // Try JSON body
  const body = req.body as { id?: string } | undefined;
  if (body?.id) return body.id;

  return null;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    await ensureTables();
    const sql = getSql();

    if (req.method === 'GET') {
      const rows = await sql<{ rows: ShoeRow[] }>`SELECT * FROM public.shoes ORDER BY created_at DESC`;
      const shoes = rows.rows.map(mapRowToShoe);
      return res.status(200).json(shoes);
    }

    // All mutating methods require admin PIN
    const pinCheck = checkAdminPin(req);
    if (!pinCheck.valid) {
      return res.status(pinCheck.status!).json({ error: pinCheck.error });
    }

    if (req.method === 'POST') {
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

      const id = shoe.id || `${shoe.brand}-${shoe.model}-${shoe.colorway}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

      const result = await sql<{ rows: ShoeRow[] }>`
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
      `;

      return res.status(201).json(mapRowToShoe(result.rows[0]));
    }

    if (req.method === 'PATCH') {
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
      const existing = await sql<{ rows: ShoeRow[] }>`
        SELECT * FROM public.shoes WHERE id = ${update.id}
      `;

      if (existing.rows.length === 0) {
        return res.status(404).json({ error: 'Shoe not found' });
      }

      const current = existing.rows[0];

      const result = await sql<{ rows: ShoeRow[] }>`
        UPDATE public.shoes SET
          price = ${update.price ?? current.price},
          badge = ${update.badge ?? current.badge},
          sold_out = ${update.soldOut ?? current.sold_out}
        WHERE id = ${update.id}
        RETURNING *
      `;

      return res.status(200).json(mapRowToShoe(result.rows[0]));
    }

    if (req.method === 'DELETE') {
      const id = getIdFromRequest(req);

      if (!id) {
        return res.status(400).json({ error: 'Missing required parameter: id' });
      }

      // Query the row first to get image URL for blob deletion
      const existing = await sql<{ rows: ShoeRow[] }>`
        SELECT * FROM public.shoes WHERE id = ${id}
      `;

      if (existing.rows.length === 0) {
        return res.status(404).json({ error: 'Shoe not found' });
      }

      const shoe = existing.rows[0];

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
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('[api/shoes] Error:', err);
    return res.status(500).json({ error: String(err) });
  }
}