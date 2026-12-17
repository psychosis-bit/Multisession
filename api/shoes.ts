import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getSql, ensureTables } from './_db';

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
  };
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

    if (req.method === 'POST') {
      const adminPin = req.headers['x-admin-pin'] as string;
      const expectedPin = process.env.ADMIN_PIN || process.env.VITE_ADMIN_PIN || '2026';
      if (adminPin !== expectedPin) {
        return res.status(401).json({ error: 'Invalid admin PIN' });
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
      };

      const id = shoe.id || `${shoe.brand}-${shoe.model}-${shoe.colorway}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

      const result = await sql<{ rows: ShoeRow[] }>`
        INSERT INTO public.shoes (
          id, brand, model, colorway, category, release_year, price,
          image, accent_color, sizes, materials, story, badge, sku, fit_note
        ) VALUES (
          ${id}, ${shoe.brand}, ${shoe.model}, ${shoe.colorway}, ${shoe.category},
          ${shoe.releaseYear}, ${shoe.price}, ${shoe.image}, ${shoe.accentColor},
          ${shoe.sizes}, ${shoe.materials}, ${shoe.story}, ${shoe.badge || null},
          ${shoe.sku || null}, ${shoe.fitNote || null}
        )
        RETURNING *
      `;

      return res.status(201).json(mapRowToShoe(result.rows[0]));
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('[api/shoes] Error:', err);
    return res.status(500).json({ error: String(err) });
  }
}