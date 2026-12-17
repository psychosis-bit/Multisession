import { put } from '@vercel/blob';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getHeader } from './_headers.js';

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
  const adminPin = getHeader(req, 'x-admin-pin')?.trim();
  const expectedPin = process.env.ADMIN_PIN?.trim();

  if (!expectedPin) {
    console.error('[api/upload] ADMIN_PIN environment variable is not set');
    return { valid: false, status: 500, error: 'Server configuration error' };
  }

  if (!adminPin || adminPin !== expectedPin) {
    return { valid: false, status: 401, error: 'Invalid admin PIN' };
  }

  return { valid: true };
}

interface UploadBody {
  fileName: string;
  contentType: string;
  fileData: string; // base64
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse
) {
  try {
    const pinCheck = checkAdminPin(req);
    if (!pinCheck.valid) {
      return res.status(pinCheck.status ?? 500).json({ error: pinCheck.error });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
      const contentType = req.headers['content-type'] || '';
      if (!contentType.includes('application/json')) {
        return res.status(400).json({ error: 'Content-Type must be application/json' });
      }

      let body: UploadBody;
      try {
        const raw = await new Promise<string>((resolve, reject) => {
          const chunks: Buffer[] = [];
          req.on('data', (chunk: Buffer) => chunks.push(chunk));
          req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
          req.on('error', reject);
        });
        body = JSON.parse(raw);
      } catch {
        return res.status(400).json({ error: 'Invalid JSON body' });
      }

      const { fileName, contentType: mimeType, fileData } = body;

      if (!fileName || typeof fileName !== 'string') {
        return res.status(400).json({ error: 'fileName is required' });
      }
      if (!mimeType || !ALLOWED_MIME_TYPES.has(mimeType)) {
        return res.status(400).json({ error: `Invalid file type. Allowed types: ${Array.from(ALLOWED_MIME_TYPES).join(', ')}` });
      }
      if (!fileData || typeof fileData !== 'string') {
        return res.status(400).json({ error: 'fileData (base64) is required' });
      }

      const buffer = Buffer.from(fileData, 'base64');
      if (!buffer.length || buffer.length > MAX_FILE_SIZE) {
        return res.status(400).json({ error: 'File too large. Maximum size: 5MB' });
      }

      const sanitizedName = sanitizeFilename(fileName);
      const path = `shoes/${Date.now()}-${sanitizedName}`;

      const blob = await put(path, buffer, {
        access: 'public',
        cacheControlMaxAge: 3600,
      });

      return res.status(200).json({ url: blob.url });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error('[api/upload] Error:', message);
      return res.status(500).json({ error: message });
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[api/upload] Unhandled error:', message);
    if (!res.headersSent) {
      return res.status(500).json({ error: message });
    }
  }
}
