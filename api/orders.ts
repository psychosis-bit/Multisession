import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getSql, ensureTables, asRows } from './_db.js';
import { getHeader } from './_headers.js';
import { SHOES } from '../src/data/shoes.js';
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { rateLimit } from './_rateLimit.js';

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

/**
 * Normalizes a phone number for exact-match lookup by stripping formatting
 * characters (spaces, +, -, (, )) and trimming whitespace, leaving only
 * digits and an optional leading + for country codes.
 */
function normalizePhone(phone: string): string {
  return phone.trim().replace(/[^0-9+]/g, '');
}

function verifyAdminPin(req: VercelRequest): {
  ok: boolean;
  status: number;
  body: { error: string };
} {
  const adminPin = process.env.ADMIN_PIN?.trim();
  if (!adminPin) {
    console.error('[api/orders] ADMIN_PIN environment variable is not set');
    return {
      ok: false,
      status: 500,
      body: { error: 'ADMIN_PIN is not configured on the server' },
    };
  }
  const provided = getHeader(req, 'x-admin-pin')?.trim();

  // Constant-time comparison to prevent timing attacks. Hash both values to
  // fixed-length SHA-256 digests before comparing with timingSafeEqual.
  const expectedHash = createHash('sha256').update(adminPin).digest();
  const providedHash = createHash('sha256').update(provided ?? '').digest();

  if (!timingSafeEqual(expectedHash, providedHash)) {
    return { ok: false, status: 401, body: { error: 'Invalid admin PIN' } };
  }
  return { ok: true, status: 200, body: { error: '' } };
}

interface OrderRow {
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
}

function mapOrderRow(raw: Record<string, unknown>): OrderRow {
  return {
    id: String(raw.id ?? ''),
    order_ref: String(raw.order_ref ?? ''),
    customer_name: String(raw.customer_name ?? ''),
    customer_email: raw.customer_email ? String(raw.customer_email) : null,
    customer_phone: raw.customer_phone ? String(raw.customer_phone) : null,
    shipping_address: raw.shipping_address,
    items: raw.items,
    subtotal: Number(raw.subtotal ?? 0),
    total: Number(raw.total ?? 0),
    status: String(raw.status ?? 'pending'),
    created_at: raw.created_at instanceof Date ? raw.created_at : new Date(String(raw.created_at ?? Date.now())),
  };
}

function toCamelOrderRow(raw: Record<string, unknown>) {
  const row = mapOrderRow(raw);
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
  sql: ReturnType<typeof import('@neondatabase/serverless').neon>,
  shoeId: string
): Promise<ShoePriceSize | null> {
  // 1. Authoritative source: Neon public.shoes
  try {
    const rows = asRows(await sql`
      SELECT price, sizes, sold_out
      FROM public.shoes
      WHERE id = ${shoeId}
      LIMIT 1
    `);
    const row = rows[0];
    if (row) {
      return {
        price: Number(row.price),
        sizes: Array.isArray(row.sizes) ? row.sizes : [],
        soldOut: Boolean(row.sold_out),
      };
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[api/orders] findShoeAuthoritative(${shoeId}) failed:`, message);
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
  const suffix = randomBytes(2)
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
      // Per-IP rate limiting to throttle rapid order creation attempts.
      const rateLimitResult = rateLimit(req);
      if (!rateLimitResult.allowed) {
        res.setHeader('Retry-After', String(rateLimitResult.retryAfter));
        return res.status(429).json({
          error: 'Too many requests. Please try again later.',
          retryAfter: rateLimitResult.retryAfter,
        });
      }

      try {
        const body = req.body as {
          customerName?: string;
          customerEmail?: string;
          customerPhone?: string;
          shippingAddress?: unknown;
          items?: unknown;
        };

        const customerName = body.customerName?.trim();
        const customerEmail = body.customerEmail?.trim().toLowerCase();
        const customerPhone = body.customerPhone ? normalizePhone(body.customerPhone) : undefined;
        const shippingAddress = body.shippingAddress;
        const items = body.items;

        if (!customerName || customerName.length < 1 || customerName.length > 100) {
          return res.status(400).json({ error: 'customerName is required and must be 1-100 characters' });
        }
        if (!customerEmail && !customerPhone) {
          return res
            .status(400)
            .json({ error: 'customerEmail or customerPhone is required' });
        }
        if (customerEmail && (customerEmail.length < 3 || customerEmail.length > 254)) {
          return res.status(400).json({ error: 'customerEmail must be 3-254 characters' });
        }
        if (customerPhone && (customerPhone.length < 3 || customerPhone.length > 50)) {
          return res.status(400).json({ error: 'customerPhone must be 3-50 characters' });
        }
        if (
          !shippingAddress ||
          (typeof shippingAddress !== 'string' &&
            typeof shippingAddress !== 'object')
        ) {
          return res.status(400).json({ error: 'shippingAddress is required' });
        }
        // Sanitize shippingAddress string length if it is a string.
        if (typeof shippingAddress === 'string' && shippingAddress.length > 1000) {
          return res.status(400).json({ error: 'shippingAddress is too long' });
        }
        if (!Array.isArray(items) || items.length === 0) {
          return res.status(400).json({ error: 'items must be a non-empty array' });
        }
        if (items.length > 50) {
          return res.status(400).json({ error: 'items must not exceed 50 entries' });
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

        const result = asRows(await sql`
          INSERT INTO public.orders (
            order_ref, customer_name, customer_email, customer_phone,
            shipping_address, items, subtotal, total, status, created_at
          ) VALUES (
            ${orderRef}, ${customerName}, ${customerEmail || null}, ${customerPhone || null},
            ${JSON.stringify(shippingAddress)}, ${JSON.stringify(validatedItems)},
            ${subtotal}, ${total}, 'pending', ${createdAt.toISOString()}
          )
          RETURNING created_at
        `);

        return res.status(201).json({
          orderRef,
          items: validatedItems,
          subtotal,
          total,
          status: 'pending',
          createdAt: (result[0] as { created_at: Date } | undefined)?.created_at ?? createdAt,
        });
      } catch (dbErr) {
        const message = dbErr instanceof Error ? dbErr.message : String(dbErr);
        console.error('[api/orders] POST failed:', message);
        return res.status(500).json({ error: message });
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

          // Normalize inputs before querying to avoid broad partial matching.
          const normalizedRef = ref.trim().toUpperCase();
          const contactTrimmed = con.trim();
          if (!normalizedRef || !contactTrimmed) {
            return res.status(400).json({ error: 'orderRef and contact must not be empty' });
          }

          // Determine whether the contact is an email address or a phone number,
          // and normalize each against the corresponding stored column.
          // POST stores customer_email lowercased and customer_phone via normalizePhone(),
          // so lookup must mirror that per-channel normalization.
          // Use separate parameterized queries to avoid SQL fragment interpolation
          // (which would cause "$3" syntax errors in neon's sql tagged template).
          const isEmail = contactTrimmed.includes('@');
          const normalizedContact = isEmail
            ? contactTrimmed.toLowerCase()
            : normalizePhone(contactTrimmed);

          let rows;
          if (isEmail) {
            rows = asRows(await sql`
              SELECT order_ref, items, total, status, created_at
              FROM public.orders
              WHERE order_ref = ${normalizedRef}
                AND lower(customer_email) = ${normalizedContact}
              LIMIT 1
            `);
          } else {
            rows = asRows(await sql`
              SELECT order_ref, items, total, status, created_at
              FROM public.orders
              WHERE order_ref = ${normalizedRef}
                AND lower(customer_phone) = ${normalizedContact}
              LIMIT 1
            `);
          }

          const row = rows[0];
          if (!row) {
            return res.status(404).json({ error: 'Order not found' });
          }

          // Hydrate items with full shoe metadata from catalog
          const rawItems = row.items as Array<{ 
            id: string;
            shoeId?: string; 
            slug?: string; 
            productId?: string;
            size: string; 
            quantity: number; 
            price?: number 
          }> || [];
          
          // Debug log for debugging hydration issues
          console.log('[api/orders] Raw items from DB:', JSON.stringify(rawItems, null, 2));
          
          // Also fetch all shoes to support case-insensitive slug matching
          interface ShoeRow {
            id: string;
            brand: string;
            model: string;
            colorway: string;
            image: string;
            accent_color: string;
          }
          const allShoeRows = asRows(await sql`
            SELECT id, brand, model, colorway, image, accent_color
            FROM public.shoes
          `) as unknown as ShoeRow[];
          
          function slugifyModel(model: string): string {
            return model
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-+|-+$/g, '');
          }
          
          // Normalize key for flexible matching
          function normalizeKey(key: string): string {
            return key
              .toLowerCase()
              .replace(/^product-|^shoe-|^item-/, '')
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-+|-+$/g, '');
          }
          
          // Build lookup maps
          const shoeById = new Map(allShoeRows.map(s => [s.id, s]));
          const shoeBySlug = new Map(allShoeRows.map(s => [slugifyModel(s.model), s]));
          // Also map by normalized id for flexible matching
          const shoeByNormId = new Map(allShoeRows.map(s => [normalizeKey(s.id), s]));
          
          const hydratedItems = rawItems.map(item => {
            // Collect all possible keys from the item
            const candidateKeys = [
              item.id,
              item.shoeId,
              item.slug,
              item.productId,
            ].filter(Boolean) as string[];
            
            let shoe: ShoeRow | undefined;
            
            // Try exact id match first
            for (const key of candidateKeys) {
              shoe = shoeById.get(key);
              if (shoe) break;
            }
            
            // Try slugified model match
            if (!shoe) {
              for (const key of candidateKeys) {
                shoe = shoeBySlug.get(slugifyModel(key));
                if (shoe) break;
              }
            }
            
            // Try normalized id matching
            if (!shoe) {
              for (const key of candidateKeys) {
                const normKey = normalizeKey(key);
                shoe = shoeByNormId.get(normKey);
                if (shoe) break;
                
                // Also try normalized key against slug map
                const slugKey = slugifyModel(key);
                shoe = shoeBySlug.get(normalizeKey(slugKey));
                if (shoe) break;
              }
            }
            
            return {
              id: item.id,
              size: item.size,
              quantity: item.quantity,
              price: item.price,
              brand: shoe?.brand ?? 'Unknown',
              model: shoe?.model ?? item.id,
              colorway: shoe?.colorway ?? '',
              image: shoe?.image ?? '',
              accentColor: shoe?.accent_color ?? '#c8ff00',
            };
          });
          
          // Return only non-sensitive tracking fields (no customer PII).
          return res.status(200).json({
            orderRef: row.order_ref,
            items: hydratedItems,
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

        const rows = asRows(await sql`
          SELECT *
          FROM public.orders
          ORDER BY created_at DESC
        `);

        return res.status(200).json(rows.map(toCamelOrderRow));
      } catch (dbErr) {
        const message = dbErr instanceof Error ? dbErr.message : String(dbErr);
        console.error('[api/orders] GET failed:', message);
        return res.status(500).json({ error: message });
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

        let updated: Record<string, unknown> | undefined;
        if (body.id) {
          const result = asRows(await sql`
            UPDATE public.orders
            SET status = ${status}
            WHERE id = ${body.id}
            RETURNING *
          `);
          updated = result[0];
        } else {
          const result = asRows(await sql`
            UPDATE public.orders
            SET status = ${status}
            WHERE order_ref = ${body.orderRef}
            RETURNING *
          `);
          updated = result[0];
        }

        if (!updated) {
          return res.status(404).json({ error: 'Order not found' });
        }

        return res.status(200).json(toCamelOrderRow(updated));
      } catch (dbErr) {
        const message = dbErr instanceof Error ? dbErr.message : String(dbErr);
        console.error('[api/orders] PATCH failed:', message);
        return res.status(500).json({ error: message });
      }
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[api/orders] Unhandled error:', message);
    return res.status(500).json({ error: message });
  }
}