import { put } from '@vercel/blob';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getHeader } from './_headers.js';
import { timingSafeEqual, createHash, randomUUID } from 'node:crypto';
import { rateLimit } from './_rateLimit.js';

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

// Magic-byte signatures for allowed image types.
// Used to verify that decoded bytes actually match the claimed MIME type,
// preventing spoofed/mismatched uploads (e.g. a PHP script renamed to .png).
const MAGIC_BYTES: Record<string, Buffer> = {
  'image/png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  'image/jpeg': Buffer.from([0xff, 0xd8, 0xff]),
  'image/webp': Buffer.from([0x52, 0x49, 0x46, 0x46]), // "RIFF"
};

const WEBP_FOOTER_OFFSET = 8;
const WEBP_FOOTER = Buffer.from([0x57, 0x45, 0x42, 0x50]); // "WEBP"

const EXTENSION_BY_MIME: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

function verifyImageMagicBytes(mimeType: string, buffer: Buffer): boolean {
  const magic = MAGIC_BYTES[mimeType];
  if (!magic || buffer.length < magic.length) return false;

  if (mimeType === 'image/webp') {
    // WebP files start with "RIFF" and contain "WEBP" at offset 8.
    if (buffer.length < WEBP_FOOTER_OFFSET + WEBP_FOOTER.length) return false;
    return (
      buffer.subarray(0, magic.length).equals(magic) &&
      buffer
        .subarray(WEBP_FOOTER_OFFSET, WEBP_FOOTER_OFFSET + WEBP_FOOTER.length)
        .equals(WEBP_FOOTER)
    );
  }

  return buffer.subarray(0, magic.length).equals(magic);
}

function checkAdminPin(req: VercelRequest): { valid: boolean; status?: number; error?: string } {
  const adminPin = getHeader(req, 'x-admin-pin')?.trim();
  const expectedPin = process.env.ADMIN_PIN?.trim();

  if (!expectedPin) {
    console.error('[api/upload] ADMIN_PIN environment variable is not set');
    return { valid: false, status: 500, error: 'Server configuration error' };
  }

  // Constant-time comparison to prevent timing attacks. Hash both values to
  // fixed-length SHA-256 digests before comparing with timingSafeEqual.
  const expectedHash = createHash('sha256').update(expectedPin).digest();
  const providedHash = createHash('sha256').update(adminPin ?? '').digest();

  if (!timingSafeEqual(expectedHash, providedHash)) {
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
    // Verify admin PIN BEFORE applying rate limiting so failed PIN attempts
    // are scoped separately and do not consume the shared upload budget.
    const pinCheck = checkAdminPin(req);
    if (!pinCheck.valid) {
      return res.status(pinCheck.status ?? 500).json({ error: pinCheck.error });
    }

    // Per-IP rate limiting to throttle rapid upload attempts (after auth).
    const rateLimitResult = rateLimit(req);
    if (!rateLimitResult.allowed) {
      res.setHeader('Retry-After', String(rateLimitResult.retryAfter));
      return res.status(429).json({
        error: 'Too many requests. Please try again later.',
        retryAfter: rateLimitResult.retryAfter,
      });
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

      // Strip optional data:image/...;base64, prefix if present before decoding.
      const cleanBase64 = fileData.replace(/^data:image\/[^;]+;base64,/, '');
      const buffer = Buffer.from(cleanBase64, 'base64');
      if (!buffer.length || buffer.length > MAX_FILE_SIZE) {
        return res.status(400).json({ error: 'File too large. Maximum size: 5MB' });
      }

      // Verify decoded bytes actually match the claimed MIME type via magic bytes.
      if (!verifyImageMagicBytes(mimeType, buffer)) {
        return res.status(400).json({ error: 'File contents do not match the declared image type.' });
      }

      // Ignore user-supplied directory paths / raw filenames. Derive the
      // extension strictly from the verified image type and generate a
      // randomized filename to prevent path traversal and collisions.
      const extension = EXTENSION_BY_MIME[mimeType];
      const randomName = `${randomUUID()}${extension}`;
      const path = `shoes/${randomName}`;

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
