import pino from "pino";
import { getRequestContext } from "./request-context";

export const logger = pino({
  level: process.env.NODE_ENV === "production" ? "info" : "debug",
  // ALS に乗っている requestId / userId を全ログ行へ自動付与。
  // 呼び出し側は `logger.info({...}, "msg")` のままで、深い呼び出し先でも相関IDが出る。
  mixin() {
    const ctx = getRequestContext();
    if (!ctx) return {};
    return ctx.userId
      ? { requestId: ctx.requestId, userId: ctx.userId }
      : { requestId: ctx.requestId };
  },
  transport:
    process.env.NODE_ENV !== "production"
      ? {
          target: "pino-pretty",
          options: {
            colorize: true,
          },
        }
      : undefined,
});

/**
 * セキュリティイベントをログに記録
 */
export function logSecurityEvent(
  eventType: string,
  details: Record<string, unknown>,
): void {
  logger.error(
    {
      securityEvent: eventType,
      ...details,
      timestamp: new Date().toISOString(),
    },
    `Security Event: ${eventType}`,
  );
}
