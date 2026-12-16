import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getSql, ensureTables } from './_db';

const DEFAULT_ACCENT = '#c8ff00';

function mapRowToShoe(row: Record<string, unknown>) {
  const rawAccent = row.accent_color;
  const accentColor = rawAccent && typeof rawAccent === 'string' && rawAccent.startsWith('#')
    ? rawAccent
    : DEFAULT_ACCENT;

  return {
    id: String(row.id),
    brand: String(row.brand),
    model: String(row.model),
    colorway: String(row.colorway),
    category: row.category as 'Sneakers' | 'Runners' | 'Boots' | 'Luxury' | 'Archive',
    releaseYear: Number(row.release_year),
    price: Number(row.price),
    image: String(row.image),
    accentColor,
    sizes: Array.isArray(row.sizes) ? row.sizes.map(String) : (row.sizes ? String(row.sizes).split(',').map(s => s.trim()) : []),
    materials: Array.isArray(row.materials) ? row.materials.map(String) : (row.materials ? String(row.materials).split(',').map(s => s.trim()) : []),
    story: String(row.story),
    badge: row.badge as 'GRAIL' | 'LIMITED' | 'ARCHIVE' | 'NEW DROP' | undefined,
    sku: row.sku ? String(row.sku) : undefined,
    fitNote: row.fit_note as string | undefined,
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    await ensureTables();
    const sql = getSql();

    if (req.method === 'GET') {
      const rows = await sql`SELECT * FROM public.shoes ORDER BY created_at DESC`;
      const shoes = rows.map(mapRowToShoe);
      return res.status(200).json(shoes);
    }

    if (req.method === 'POST') {
      const adminPin = req.headers['x-admin-pin'] as string;
      const expectedPin = process.env.ADMIN_PIN || process.env.VITE_ADMIN_PIN || '2026';
      if (adminPin !== expectedPin) {
        return res.status(401).json({ error: 'Invalid admin PIN' });
      }

      const shoe = req.body;
      const id = shoe.id || `${shoe.brand}-${shoe.model}-${shoe.colorway}`
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');

      const row = await sql`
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

      return res.status(201).json(mapRowToShoe(row[0]));
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('[api/shoes] Error:', err);
    return res.status(500).json({ error: String(err) });
  }
}