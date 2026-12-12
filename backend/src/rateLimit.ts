import type { Env } from './types';

// In-memory fallback for local dev or deployments without KV configured.
const memoryCounts = new Map<string, number>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  limit: number;
}

function getTodayKey(installId: string): string {
  const date = new Date().toISOString().slice(0, 10);
  return `rate:${installId}:${date}`;
}

export async function consumeDailyQuota(
  installId: string,
  env: Env
): Promise<RateLimitResult> {
  const limit = Math.max(1, Number(env.DAILY_LIMIT ?? '20') || 20);
  const key = getTodayKey(installId);

  if (env.SPAC_KV) {
    const raw = await env.SPAC_KV.get(key);
    const current = raw ? parseInt(raw, 10) || 0 : 0;
    if (current >= limit) {
      return { allowed: false, remaining: 0, limit };
    }
    const next = current + 1;
    // Expire after 48 hours so old daily keys clean up automatically.
    await env.SPAC_KV.put(key, String(next), { expirationTtl: 172800 });
    return { allowed: true, remaining: Math.max(0, limit - next), limit };
  }

  const current = memoryCounts.get(key) ?? 0;
  if (current >= limit) {
    return { allowed: false, remaining: 0, limit };
  }
  const next = current + 1;
  memoryCounts.set(key, next);
  return { allowed: true, remaining: Math.max(0, limit - next), limit };
}
