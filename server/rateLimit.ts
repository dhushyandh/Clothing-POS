import { getSql } from './db.ts'

const memBuckets = new Map<string, { count: number; expiresAtMs: number }>()

/**
 * Enforces sliding-window rate limits backed by Neon PostgreSQL (with automatic in-memory fallback).
 */
export async function checkRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowSeconds: number
): Promise<{ allowed: boolean; remaining: number }> {
  try {
    const sql = getSql()
    const rows = await sql`
      INSERT INTO reward_rate_limits (bucket_key, request_count, window_expires_at)
      VALUES (${bucketKey}, 1, NOW() + (${windowSeconds} * INTERVAL '1 second'))
      ON CONFLICT (bucket_key) DO UPDATE SET
        request_count = CASE
          WHEN reward_rate_limits.window_expires_at < NOW() THEN 1
          ELSE reward_rate_limits.request_count + 1
        END,
        window_expires_at = CASE
          WHEN reward_rate_limits.window_expires_at < NOW() THEN NOW() + (${windowSeconds} * INTERVAL '1 second')
          ELSE reward_rate_limits.window_expires_at
        END
      RETURNING request_count;
    `
    const count = Number(rows[0]?.request_count || 1)
    return {
      allowed: count <= maxRequests,
      remaining: Math.max(0, maxRequests - count),
    }
  } catch {
    // Graceful in-memory fallback if DB rate-limit write fails
    const now = Date.now()
    const cur = memBuckets.get(bucketKey)
    if (!cur || cur.expiresAtMs < now) {
      memBuckets.set(bucketKey, { count: 1, expiresAtMs: now + windowSeconds * 1000 })
      return { allowed: true, remaining: maxRequests - 1 }
    }
    cur.count += 1
    return { allowed: cur.count <= maxRequests, remaining: Math.max(0, maxRequests - cur.count) }
  }
}
