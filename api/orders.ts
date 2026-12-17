import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getSql, ensureTables } from './_db';

interface OrderRow {
  id: string;
}

interface OrderPayload {
  items: Array<{
    shoeId: string;
    size: string;
    quantity: number;
    price: number;
  }>;
  total: number;
  customerEmail?: string;
  customerName?: string;
  status?: string;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  try {
    await ensureTables();
    const sql = getSql();

    if (req.method === 'POST') {
      const order = req.body as OrderPayload;

      const result = await sql<{ rows: OrderRow[] }>`
        INSERT INTO public.orders (items, total, customer_email, customer_name, status)
        VALUES (${JSON.stringify(order.items)}, ${order.total}, ${order.customerEmail || null}, ${order.customerName || null}, ${order.status || 'completed'})
        RETURNING id
      `;

      return res.status(201).json({ orderId: result.rows[0].id });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('[api/orders] Error:', err);
    return res.status(500).json({ error: String(err) });
  }
}