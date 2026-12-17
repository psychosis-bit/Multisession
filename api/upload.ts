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

// Simple multipart form data parser for Vercel Node.js runtime
async function parseMultipartFormData(req: VercelRequest): Promise<{ fields: Record<string, string>; files: Record<string, { buffer: Buffer; mimetype: string; size: number; name: string }> }> {
  const contentType = req.headers['content-type'] || '';
  const boundaryMatch = contentType.match(/boundary=(.+)$/);
  if (!boundaryMatch) {
    throw new Error('Missing multipart boundary');
  }
  const boundary = boundaryMatch[1];

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const body = Buffer.concat(chunks);

  const boundaryBytes = Buffer.from(`\r\n--${boundary}\r\n`);

  const parts: Array<{ headers: Record<string, string>; body: Buffer }> = [];
  let start = 0;

  while (true) {
    const partStart = body.indexOf(boundaryBytes, start);
    if (partStart === -1) break;
    const partEnd = body.indexOf(boundaryBytes, partStart + boundary.length + 6);
    if (partEnd === -1) break;

    const part = body.subarray(partStart + boundary.length + 6, partEnd);
    const headerEnd = part.indexOf('\r\n\r\n');
    if (headerEnd === -1) continue;

    const headersText = part.subarray(0, headerEnd).toString('utf8');
    const bodyPart = part.subarray(headerEnd + 4);

    const headers: Record<string, string> = {};
    for (const line of headersText.split('\r\n')) {
      const colonIndex = line.indexOf(':');
      if (colonIndex > 0) {
        const key = line.slice(0, colonIndex).toLowerCase().trim();
        const value = line.slice(colonIndex + 1).trim();
        headers[key] = value;
      }
    }

    parts.push({ headers, body: bodyPart });
    start = partStart + boundary.length + 6;
  }

  const fields: Record<string, string> = {};
  const files: Record<string, { buffer: Buffer; mimetype: string; size: number; name: string }> = {};

  for (const part of parts) {
    const disposition = part.headers['content-disposition'] || '';
    const nameMatch = disposition.match(/name="([^"]+)"/);
    const filenameMatch = disposition.match(/filename="([^"]+)"/);
    const name = nameMatch?.[1];
    const filename = filenameMatch?.[1];

    if (!name) continue;

    if (filename) {
      files[name] = {
        buffer: part.body,
        mimetype: part.headers['content-type'] || 'application/octet-stream',
        size: part.body.length,
        name: filename,
      };
    } else {
      fields[name] = part.body.toString('utf8');
    }
  }

  return { fields, files };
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
      if (!contentType.includes('multipart/form-data')) {
        return res.status(400).json({ error: 'Content-Type must be multipart/form-data' });
      }

      const formData = await parseMultipartFormData(req);
      const file = formData.files?.file;

      if (!file) {
        return res.status(400).json({ error: 'No file provided' });
      }

      if (!file.mimetype || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
        return res.status(400).json({ error: 'Invalid file type. Allowed types: image/png, image/jpeg, image/webp' });
      }

      if (!file.size || file.size > MAX_FILE_SIZE) {
        return res.status(400).json({ error: 'File too large. Maximum size: 5MB' });
      }

      const sanitizedName = sanitizeFilename(file.name);
      const path = `shoes/${Date.now()}-${sanitizedName}`;

      const blob = await put(path, file.buffer, {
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