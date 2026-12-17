import type { VercelRequest } from '@vercel/node';

/**
 * Safely extracts a header value from VercelRequest.
 * Vercel's req.headers is a plain object (not Web Headers), with keys lowercased.
 * Values can be string | string[] | undefined.
 */
export function getHeader(req: VercelRequest, name: string): string | undefined {
  const key = name.toLowerCase();
  const value = req.headers[key];
  if (Array.isArray(value)) return value[0];
  return value;
}