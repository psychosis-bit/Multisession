import { neon, NeonQueryFunction } from '@neondatabase/serverless';

let sql: ReturnType<typeof neon> | null = null;
let tablesInitialized = false;

export function getSql(): NeonQueryFunction<unknown[], unknown> {
  if (!sql) {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL environment variable is not set');
    }
    sql = neon(process.env.DATABASE_URL);
  }
  return sql;
}

export async function ensureTables(): Promise<void> {
  if (tablesInitialized) return;

  const sql = getSql();

  await sql`
    CREATE TABLE IF NOT EXISTS public.shoes (
      id TEXT PRIMARY KEY,
      brand TEXT NOT NULL,
      model TEXT NOT NULL,
      colorway TEXT NOT NULL,
      category TEXT NOT NULL,
      release_year INTEGER NOT NULL,
      price NUMERIC(10, 2) NOT NULL,
      image TEXT NOT NULL,
      accent_color TEXT NOT NULL DEFAULT '#c8ff00',
      sizes TEXT[] NOT NULL,
      materials TEXT[] NOT NULL,
      story TEXT NOT NULL,
      badge TEXT,
      sku TEXT,
      fit_note TEXT,
      sold_out BOOLEAN NOT NULL DEFAULT false,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;

  await sql`
    ALTER TABLE public.shoes
    ALTER COLUMN accent_color SET DEFAULT '#c8ff00'
  `;

  await sql`
    ALTER TABLE public.shoes
    ADD COLUMN IF NOT EXISTS sold_out BOOLEAN NOT NULL DEFAULT false
  `;

  await sql`
    ALTER TABLE public.shoes
    ADD COLUMN IF NOT EXISTS accent_color TEXT NOT NULL DEFAULT '#c8ff00'
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS public.orders (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      order_ref TEXT UNIQUE,
      customer_name TEXT NOT NULL,
      customer_email TEXT,
      customer_phone TEXT,
      shipping_address JSONB NOT NULL,
      items JSONB NOT NULL,
      subtotal NUMERIC(10, 2) NOT NULL,
      total NUMERIC(10, 2) NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    ALTER TABLE public.orders
    ALTER COLUMN status SET DEFAULT 'pending'
  `;

  await sql`
    ALTER TABLE public.orders
    ALTER COLUMN customer_name SET NOT NULL
  `;

  await sql`
    ALTER TABLE public.orders
    ALTER COLUMN shipping_address SET NOT NULL
  `;

  await sql`
    ALTER TABLE public.orders
    ALTER COLUMN items SET NOT NULL
  `;

  await sql`
    ALTER TABLE public.orders
    ALTER COLUMN subtotal SET NOT NULL
  `;

  await sql`
    ALTER TABLE public.orders
    ALTER COLUMN total SET NOT NULL
  `;

  await sql`
    ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS order_ref TEXT UNIQUE
  `;

  await sql`
    ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS customer_phone TEXT
  `;

  await sql`
    ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS shipping_address JSONB NOT NULL
  `;

  await sql`
    ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS items JSONB NOT NULL
  `;

  await sql`
    ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS subtotal NUMERIC(10, 2) NOT NULL
  `;

  await sql`
    ALTER TABLE public.orders
    ADD COLUMN IF NOT EXISTS total NUMERIC(10, 2) NOT NULL
  `;

  await sql`
    ALTER TABLE public.orders
    ALTER COLUMN status SET DEFAULT 'pending'
  `;

  tablesInitialized = true;
}
