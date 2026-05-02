import pino from "pino";
import { env } from "@/lib/config/env";
import { getRequestContext } from "./request-context";

export const logger = pino({
  level: env.LOG_LEVEL ?? (env.NODE_ENV === "development" ? "debug" : "info"),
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
    env.NODE_ENV !== "production"
      ? {
          target: "pino-pretty",
          options: {
            colorize: true,
          },
        }
      : undefined,
  formatters: {
    level: (label) => ({ level: label }),
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      "password", "*.password",
      "secret", "*.secret",
      "token", "*.token",
      "accessToken", "*.accessToken",
      "refreshToken", "*.refreshToken",
      "creditCard", "*.creditCard",
      "authorization", "*.authorization",
      "headers.cookie", "headers['set-cookie']", "headers.authorization",
      "req.headers.cookie", "req.headers.authorization",
    ],
    censor: "[REDACTED]",
  },
  base: { service: "next-app-shop", env: env.NODE_ENV },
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
