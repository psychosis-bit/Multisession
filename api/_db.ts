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
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;

  // Ensure accent_color column has default for existing tables
  await sql`
    ALTER TABLE public.shoes
    ALTER COLUMN accent_color SET DEFAULT '#c8ff00'
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS public.orders (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      items JSONB NOT NULL,
      total NUMERIC(10, 2) NOT NULL,
      customer_email TEXT,
      customer_name TEXT,
      status TEXT DEFAULT 'completed',
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;

  tablesInitialized = true;
}