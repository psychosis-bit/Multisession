import { neon, NeonQueryFunction } from '@neondatabase/serverless';

let sql: NeonQueryFunction<unknown[], unknown> | null = null;
let ensureTablesPromise: Promise<void> | null = null;

/**
 * Returns the cached Neon SQL client, initializing it on first call.
 * Throws a clear error if DATABASE_URL is not configured.
 */
export function getSql(): NeonQueryFunction<unknown[], unknown> {
  if (sql) return sql;

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    const error = new Error('DATABASE_URL is not configured. Set it in Vercel Project Settings > Environment Variables.');
    console.error('[db] Configuration error:', error.message);
    throw error;
  }

  try {
    sql = neon(databaseUrl);
    return sql;
  } catch (err) {
    const error = err instanceof Error ? err : new Error(String(err));
    console.error('[db] Failed to initialize Neon client:', error.message);
    throw new Error(`Database client initialization failed: ${error.message}`);
  }
}

/**
 * Ensures database tables exist with proper schema.
 * Runs once per cold/warm lifecycle and caches the promise to prevent
 * concurrent schema migrations. All statements are guarded with proper
 * PostgreSQL syntax to avoid "column already exists" errors.
 */
export async function ensureTables(): Promise<void> {
  if (ensureTablesPromise) return ensureTablesPromise;

  ensureTablesPromise = (async () => {
    const sql = getSql();

    try {
      // --- shoes table ---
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

      // Safe additive columns for shoes
      await safeAlterAddColumn(sql, 'public.shoes', 'sold_out', 'BOOLEAN NOT NULL DEFAULT false');
      await safeAlterAddColumn(sql, 'public.shoes', 'accent_color', 'TEXT NOT NULL DEFAULT \'#c8ff00\'');
      await safeAlterAddColumn(sql, 'public.shoes', 'badge', 'TEXT');
      await safeAlterAddColumn(sql, 'public.shoes', 'sku', 'TEXT');
      await safeAlterAddColumn(sql, 'public.shoes', 'fit_note', 'TEXT');

      // --- orders table ---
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

      // Safe additive columns for orders
      await safeAlterAddColumn(sql, 'public.orders', 'order_ref', 'TEXT UNIQUE');
      await safeAlterAddColumn(sql, 'public.orders', 'customer_phone', 'TEXT');
      await safeAlterAddColumn(sql, 'public.orders', 'shipping_address', 'JSONB NOT NULL DEFAULT \'{}\'::jsonb');
      await safeAlterAddColumn(sql, 'public.orders', 'items', 'JSONB NOT NULL DEFAULT \'[]\'::jsonb');
      await safeAlterAddColumn(sql, 'public.orders', 'subtotal', 'NUMERIC(10, 2) NOT NULL DEFAULT 0');
      await safeAlterAddColumn(sql, 'public.orders', 'total', 'NUMERIC(10, 2) NOT NULL DEFAULT 0');

      // Set NOT NULL constraints on orders columns that should have them
      // Only if they aren't already NOT NULL (PostgreSQL 15+ supports ALTER COLUMN SET NOT NULL with IF NOT EXISTS pattern via DO block)
      await safeSetNotNull(sql, 'public.orders', 'customer_name');
      await safeSetNotNull(sql, 'public.orders', 'shipping_address');
      await safeSetNotNull(sql, 'public.orders', 'items');
      await safeSetNotNull(sql, 'public.orders', 'subtotal');
      await safeSetNotNull(sql, 'public.orders', 'total');

      console.log('[db] Schema initialization complete');
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      console.error('[db] Schema initialization failed:', error.message);
      // Reset promise so callers can retry on next request
      ensureTablesPromise = null;
      throw error;
    }
  })();

  return ensureTablesPromise;
}

/**
 * Safely adds a column if it doesn't exist, using a DO block to avoid
 * "column already exists" errors.
 */
async function safeAlterAddColumn(
  sql: NeonQueryFunction<unknown[], unknown>,
  table: string,
  column: string,
  typeDef: string
): Promise<void> {
  try {
    await sql.unsafe(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = '${table}' AND column_name = '${column}'
        ) THEN
          ALTER TABLE public.${table} ADD COLUMN ${column} ${typeDef};
        END IF;
      END
      $$;
    `);
  } catch (err) {
    // Log but don't throw - non-fatal if column already exists
    console.warn(`[db] safeAlterAddColumn(${table}.${column}):`, err instanceof Error ? err.message : String(err));
  }
}

/**
 * Safely sets NOT NULL on a column if the column exists and isn't already NOT NULL.
 */
async function safeSetNotNull(
  sql: NeonQueryFunction<unknown[], unknown>,
  table: string,
  column: string
): Promise<void> {
  try {
    await sql.unsafe(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_schema = 'public' AND table_name = '${table}' AND column_name = '${column}'
            AND is_nullable = 'YES'
        ) THEN
          ALTER TABLE public.${table} ALTER COLUMN ${column} SET NOT NULL;
        END IF;
      END
      $$;
    `);
  } catch (err) {
    console.warn(`[db] safeSetNotNull(${table}.${column}):`, err instanceof Error ? err.message : String(err));
  }
}