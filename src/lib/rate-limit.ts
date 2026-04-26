import "server-only";
import { Redis } from "@upstash/redis";
import { env } from "@/lib/config/env";
import { logger } from "@/lib/logger";

/**
 * Rate Limit 実装
 *
 * dev / test: インメモリ（プロセス再起動で消える）
 * production: Upstash Redis（env.ts superRefine で URL/TOKEN pair を強制）
 *
 * 外部 API は以前と後方互換:
 *   `checkRateLimit(key, RATE_LIMIT_PRESETS.STRICT)` → `{success, remaining, resetAt}`
 */

interface RateLimitConfig {
  interval: number; // ミリ秒
  maxRequests: number; // interval 内の最大リクエスト数
}

interface RateLimitResult {
  success: boolean;
  remaining: number;
  resetAt: number;
}

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

// メモリストア（dev / test 用）
const memoryStore = new Map<string, RateLimitRecord>();

// Upstash クライアントは起動時に 1 回だけ生成。env.ts の superRefine で URL/TOKEN は
// 両方揃うかゼロかが強制されているため、片方だけの状態はここに到達しない。
const redis =
  env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: env.UPSTASH_REDIS_REST_URL,
        token: env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

function checkMemory(key: string, config: RateLimitConfig): RateLimitResult {
  const now = Date.now();
  const record = memoryStore.get(key);

  if (!record || now >= record.resetAt) {
    const newRecord: RateLimitRecord = {
      count: 1,
      resetAt: now + config.interval,
    };
    memoryStore.set(key, newRecord);
    return {
      success: true,
      remaining: config.maxRequests - 1,
      resetAt: newRecord.resetAt,
    };
  }

  if (record.count >= config.maxRequests) {
    return { success: false, remaining: 0, resetAt: record.resetAt };
  }

  record.count++;
  memoryStore.set(key, record);
  return {
    success: true,
    remaining: config.maxRequests - record.count,
    resetAt: record.resetAt,
  };
}

async function checkUpstash(
  key: string,
  config: RateLimitConfig,
): Promise<RateLimitResult> {
  if (!redis) return checkMemory(key, config);
  try {
    const redisKey = `ratelimit:${key}`;
    const now = Date.now();
    const resetAt = now + config.interval;

    const pipeline = redis.pipeline();
    pipeline.incr(redisKey);
    pipeline.pexpire(redisKey, config.interval);
    const results = await pipeline.exec();
    const count = typeof results[0] === "number" ? results[0] : 0;

    if (count > config.maxRequests) {
      return { success: false, remaining: 0, resetAt };
    }
    return {
      success: true,
      remaining: config.maxRequests - count,
      resetAt,
    };
  } catch (error) {
    // Redis 障害時はメモリベースにフォールバック（完全失敗より degraded の方がマシ）。
    logger.error({ err: error }, "Redis rate limit error, falling back to memory");
    return checkMemory(key, config);
  }
}

export async function checkRateLimit(
  key: string,
  config: RateLimitConfig,
): Promise<RateLimitResult> {
  if (env.NODE_ENV === "production") {
    if (!redis) {
      // env.ts の validation を通過していれば到達不可。防御的に throw。
      throw new Error(
        "Redis required for production rate limiting but UPSTASH_* env is not configured",
      );
    }
    return checkUpstash(key, config);
  }
  return checkMemory(key, config);
}

/**
 * Rate Limit プリセット
 */
export const RATE_LIMIT_PRESETS = {
  // 厳格（認証、決済等）
  STRICT: { interval: 60 * 1000, maxRequests: 5 },
  // 標準（一般的な API）
  STANDARD: { interval: 60 * 1000, maxRequests: 30 },
  // 緩和（読み取り専用）
  RELAXED: { interval: 60 * 1000, maxRequests: 100 },
  // 検索（検索 API 用）
  SEARCH: { interval: 60 * 1000, maxRequests: 50 },
  // 書き込み（作成・更新・削除）
  WRITE: { interval: 60 * 1000, maxRequests: 20 },
} as const;
