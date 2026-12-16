import type { VercelRequest, VercelResponse } from '@vercel/node';
import { put } from '@vercel/blob';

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

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const adminPin = req.headers.get('x-admin-pin') as string;
    const expectedPin = process.env.ADMIN_PIN || process.env.VITE_ADMIN_PIN || '2026';
    if (adminPin !== expectedPin) {
      return res.status(401).json({ error: 'Invalid admin PIN' });
    }

    const formData = await req.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return res.status(400).json({ error: 'No file provided' });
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