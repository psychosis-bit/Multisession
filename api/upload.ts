import { put } from '@vercel/blob';

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

function sanitizeFilename(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  const name = filename
    .slice(0, -(ext.length + 1))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 80);
  return `${name}.${ext}`;
}

function getHeader(request: Request, name: string): string | null {
  const value = request.headers.get(name);
  return value;
}

function checkAdminPin(request: Request): { valid: boolean; status?: number; error?: string } {
  const adminPin = getHeader(request, 'x-admin-pin');
  const expectedPin = process.env.ADMIN_PIN;

  if (!expectedPin) {
    console.error('[api/upload] ADMIN_PIN environment variable is not set');
    return { valid: false, status: 500, error: 'Server configuration error' };
  }

  if (adminPin !== expectedPin) {
    return { valid: false, status: 401, error: 'Invalid admin PIN' };
  }

  return { valid: true };
}

export async function POST(request: Request) {
  const pinCheck = checkAdminPin(request);
  if (!pinCheck.valid) {
    return new Response(JSON.stringify({ error: pinCheck.error }), {
      status: pinCheck.status,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return new Response(JSON.stringify({ error: 'No file provided' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Validate MIME type
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return new Response(JSON.stringify({
        error: `Invalid file type. Allowed types: ${Array.from(ALLOWED_MIME_TYPES).join(', ')}`,
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return new Response(JSON.stringify({
        error: `File too large. Maximum size: ${MAX_FILE_SIZE / (1024 * 1024)}MB`,
      }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const sanitizedName = sanitizeFilename(file.name);
    const path = `shoes/${Date.now()}-${sanitizedName}`;

    const blob = await put(path, file, {
      access: 'public',
      cacheControlMaxAge: 3600,
    });

    return new Response(JSON.stringify({ url: blob.url }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('[api/upload] Error:', err);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
}

// Disable other methods
export async function GET() {
  return new Response(JSON.stringify({ error: 'Method not allowed' }), {
    status: 405,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function PUT() {
  return new Response(JSON.stringify({ error: 'Method not allowed' }), {
    status: 405,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function DELETE() {
  return new Response(JSON.stringify({ error: 'Method not allowed' }), {
    status: 405,
    headers: { 'Content-Type': 'application/json' },
  });
}

export async function PATCH() {
  return new Response(JSON.stringify({ error: 'Method not allowed' }), {
    status: 405,
    headers: { 'Content-Type': 'application/json' },
  });
}