import type { VercelRequest, VercelResponse } from '@vercel/node';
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

function checkAdminPin(req: VercelRequest): { valid: boolean; status?: number; error?: string } {
  const adminPin = req.headers.get('x-admin-pin');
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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const pinCheck = checkAdminPin(req);
  if (!pinCheck.valid) {
    return res.status(pinCheck.status!).json({ error: pinCheck.error });
  }

  try {
    const formData = await req.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return res.status(400).json({ error: 'No file provided' });
    }

    // Validate MIME type
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return res.status(400).json({
        error: `Invalid file type. Allowed types: ${Array.from(ALLOWED_MIME_TYPES).join(', ')}`,
      });
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
      return res.status(400).json({
        error: `File too large. Maximum size: ${MAX_FILE_SIZE / (1024 * 1024)}MB`,
      });
    }

    const sanitizedName = sanitizeFilename(file.name);
    const path = `shoes/${Date.now()}-${sanitizedName}`;

    const blob = await put(path, file, {
      access: 'public',
      cacheControlMaxAge: 3600,
    });

    return res.status(200).json({ url: blob.url });
  } catch (err) {
    console.error('[api/upload] Error:', err);
    return res.status(500).json({ error: String(err) });
  }
}