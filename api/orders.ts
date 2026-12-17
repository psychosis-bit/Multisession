import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getSql, ensureTables } from './_db';
import { SHOES } from '../src/data/shoes';

type OrderItemInput = {
  id: string;
  size: string;
  quantity: number;
};

type ShoePriceSize = {
  price: number;
  sizes: string[];
  soldOut: boolean;
};

const VALID_STATUSES = [
  'pending',
  'confirmed',
  'shipped',
  'delivered',
  'cancelled',
] as const;
type OrderStatus = (typeof VALID_STATUSES)[number];

function isPositiveInteger(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    Number.isInteger(value) &&
    value > 0
  );
}

function verifyAdminPin(req: VercelRequest): { ok: true } | { ok: false; status: number; body: { error: string } } {
  const adminPin = process.env.ADMIN_PIN?.trim();
  if (!adminPin) {
    console.error('[api/orders] ADMIN_PIN environment variable is not set');
    return {
      ok: false,
      status: 500,
      body: { error: 'Server configuration error: ADMIN_PIN not set' },
    };
  }
  const provided = req.headers.get('x-admin-pin')?.trim();
  if (!provided || provided !== adminPin) {
    return { ok: false, status: 401, body: { error: 'Invalid admin PIN' } };
  }
  return { ok: true };
}

function toCamelOrderRow(row: {
  id: string;
  order_ref: string;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string | null;
  shipping_address: unknown;
  items: unknown;
  subtotal: number;
  total: number;
  status: string;
  created_at: Date;
}) {
  return {
    id: row.id,
    orderRef: row.order_ref,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    customerPhone: row.customer_phone,
    shippingAddress: row.shipping_address,
    items: row.items,
    subtotal: row.subtotal,
    total: row.total,
    status: row.status,
    createdAt: row.created_at,
  };
}

async function findShoeAuthoritative(
  sql: ReturnType<typeof getSql>,
  shoeId: string
): Promise<ShoePriceSize | null> {
  // 1. Authoritative source: Neon public.shoes
  try {
    const rows = await sql<{ rows: Array<{ price: number; sizes: string[]; sold_out: boolean }[]> }>`
      SELECT price, sizes, sold_out
      FROM public.shoes
      WHERE id = ${shoeId}
      LIMIT 1
    `;
    const row = rows.rows?.[0];
    if (row) {
      return {
        price: Number(row.price),
        sizes: Array.isArray(row.sizes) ? row.sizes : [],
        soldOut: Boolean(row.sold_out),
      };
    }
  } catch {
    // Fall through to static fallback below
  }

  // 2. Fallback: static SHOES catalog
  const shoe = SHOES.find((s) => s.id === shoeId);
  if (!shoe) return null;
  return {
    price: shoe.price,
    sizes: shoe.sizes,
    soldOut: false,
  };
}

function generateOrderRef(): string {
  const suffix = crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase();
  return `KV-2026-${suffix}`;
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  try {
    await ensureTables();
    const sql = getSql();

    // ------------------------ POST (public) ------------------------
    if (req.method === 'POST') {
      try {
        const body = req.body as {
          customerName?: string;
          customerEmail?: string;
          customerPhone?: string;
          shippingAddress?: unknown;
          items?: unknown;
        };

        const customerName = body.customerName;
        const customerEmail = body.customerEmail;
        const customerPhone = body.customerPhone;
        const shippingAddress = body.shippingAddress;
        const items = body.items;

        if (!customerName || typeof customerName !== 'string') {
          return res.status(400).json({ error: 'customerName is required' });
        }
        if (!customerEmail && !customerPhone) {
          return res
            .status(400)
            .json({ error: 'customerEmail or customerPhone is required' });
        }
        if (!shippingAddress || typeof shippingAddress !== 'object') {
          return res.status(400).json({ error: 'shippingAddress is required' });
        }
        if (!Array.isArray(items) || items.length === 0) {
          return res.status(400).json({ error: 'items must be a non-empty array' });
        }

        const validatedItems: Array<{
          id: string;
          size: string;
          quantity: number;
          price: number;
        }> = [];

        for (const item of items as OrderItemInput[]) {
          if (!item || typeof item.id !== 'string' || item.id.length === 0) {
            return res.status(400).json({ error: 'Each item must have a valid id' });
          }
          if (!isPositiveInteger(item.quantity)) {
            return res.status(400).json({ error: 'Each item quantity must be a positive integer' });
          }
          if (typeof item.size !== 'string' || item.size.length === 0) {
            return res.status(400).json({ error: 'Each item must have a valid size' });
          }

          const shoe = await findShoeAuthoritative(sql, item.id);
          if (!shoe) {
            return res.status(400).json({ error: `Shoe not found: ${item.id}` });
          }
          if (shoe.soldOut) {
            return res.status(400).json({ error: `Shoe is sold out: ${item.id}` });
          }
          if (!shoe.sizes.includes(item.size)) {
            return res.status(400).json({ error: `Size unavailable: ${item.size} for ${item.id}` });
          }

          validatedItems.push({
            id: item.id,
            size: item.size,
            quantity: item.quantity,
            price: shoe.price,
          });
        }

        const subtotal = validatedItems.reduce(
          (acc, it) => acc + it.price * it.quantity,
          0
        );
        const total = subtotal;

        const orderRef = generateOrderRef();
        const createdAt = new Date();

        const result = await sql<{ rows: Array<{ created_at: Date }> }>`
          INSERT INTO public.orders (
            order_ref, customer_name, customer_email, customer_phone,
            shipping_address, items, subtotal, total, status, created_at
          ) VALUES (
            ${orderRef}, ${customerName}, ${customerEmail || null}, ${customerPhone || null},
            ${JSON.stringify(shippingAddress)}, ${JSON.stringify(validatedItems)},
            ${subtotal}, ${total}, 'pending', ${createdAt.toISOString()}
          )
          RETURNING created_at
        `;

        return res.status(201).json({
          orderRef,
          items: validatedItems,
          subtotal,
          total,
          status: 'pending',
          createdAt: result.rows[0]?.created_at ?? createdAt,
        });
      } catch (dbErr) {
        console.error('[api/orders] POST failed:', dbErr);
        return res.status(500).json({ error: 'Failed to create order' });
      }
    }

    // ------------------------ GET (admin list / public lookup) ------------------------
    if (req.method === 'GET') {
      try {
        const orderRef = req.query.orderRef;
        const contact = req.query.contact;

        // Public lookup by orderRef + contact
        if (orderRef && contact) {
          const ref = Array.isArray(orderRef) ? orderRef[0] : orderRef;
          const con = Array.isArray(contact) ? contact[0] : contact;
          if (typeof ref !== 'string' || typeof con !== 'string') {
            return res.status(400).json({ error: 'orderRef and contact must be strings' });
          }

          const rows = await sql<{ rows: Array<{
            order_ref: string;
            items: unknown;
            total: number;
            status: string;
            created_at: Date;
            customer_email: string | null;
            customer_phone: string | null;
          }> }>`
            SELECT order_ref, items, total, status, created_at, customer_email, customer_phone
            FROM public.orders
            WHERE order_ref = ${ref}
              AND (
                customer_email ILIKE ${con}
                OR customer_phone ILIKE ${con}
              )
            LIMIT 1
          `;

          const row = rows.rows?.[0];
          if (!row) {
            return res.status(404).json({ error: 'Order not found' });
          }

          return res.status(200).json({
            orderRef: row.order_ref,
            items: row.items,
            total: row.total,
            status: row.status,
            createdAt: row.created_at,
          });
        }

        // Admin list
        const admin = verifyAdminPin(req);
        if (!admin.ok) {
          return res.status(admin.status).json(admin.body);
        }

        const rows = await sql<{ rows: Array<{
          id: string;
          order_ref: string;
          customer_name: string;
          customer_email: string | null;
          customer_phone: string | null;
          shipping_address: unknown;
          items: unknown;
          subtotal: number;
          total: number;
          status: string;
          created_at: Date;
        }> }>`
          SELECT *
          FROM public.orders
          ORDER BY created_at DESC
        `;

        return res.status(200).json(rows.rows.map(toCamelOrderRow));
      } catch (dbErr) {
        console.error('[api/orders] GET failed:', dbErr);
        return res.status(500).json({ error: 'Failed to fetch orders' });
      }
    }

    // ------------------------ PATCH (admin) ------------------------
    if (req.method === 'PATCH') {
      try {
        const admin = verifyAdminPin(req);
        if (!admin.ok) {
          return res.status(admin.status).json(admin.body);
        }

        const body = req.body as {
          id?: string;
          orderRef?: string;
          status?: string;
        };

        if (!body.id && !body.orderRef) {
          return res.status(400).json({ error: 'id or orderRef is required' });
        }
        if (!body.status || !VALID_STATUSES.includes(body.status as OrderStatus)) {
          return res.status(400).json({ error: 'Valid status is required' });
        }

        const status = body.status as OrderStatus;

        let updated;
        if (body.id) {
          const result = await sql<{ rows: Array<{
            id: string;
            order_ref: string;
            customer_name: string;
            customer_email: string | null;
            customer_phone: string | null;
            shipping_address: unknown;
            items: unknown;
            subtotal: number;
            total: number;
            status: string;
            created_at: Date;
          }> }>`
            UPDATE public.orders
            SET status = ${status}
            WHERE id = ${body.id}
            RETURNING *
          `;
          updated = result.rows?.[0];
        } else {
          const result = await sql<{ rows: Array<{
            id: string;
            order_ref: string;
            customer_name: string;
            customer_email: string | null;
            customer_phone: string | null;
            shipping_address: unknown;
            items: unknown;
            subtotal: number;
            total: number;
            status: string;
            created_at: Date;
          }> }>`
            UPDATE public.orders
            SET status = ${status}
            WHERE order_ref = ${body.orderRef}
            RETURNING *
          `;
          updated = result.rows?.[0];
        }

        if (!updated) {
          return res.status(404).json({ error: 'Order not found' });
        }

        return res.status(200).json(toCamelOrderRow(updated));
      } catch (dbErr) {
        console.error('[api/orders] PATCH failed:', dbErr);
        return res.status(500).json({ error: 'Failed to update order' });
      }
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    console.error('[api/orders] Unhandled error:', error.message);
    return res.status(500).json({ error: error.message });
  }
}