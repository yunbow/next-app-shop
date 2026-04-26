import "server-only";
import { z } from "zod";

const EnvSchema = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace"]).optional(),

    DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),

    NEXTAUTH_SECRET: z
      .string()
      .min(32, "NEXTAUTH_SECRET must be at least 32 chars"),
    NEXTAUTH_URL: z.url("NEXTAUTH_URL must be a valid URL"),

    GOOGLE_CLIENT_ID: z.string().optional(),
    GOOGLE_CLIENT_SECRET: z.string().optional(),
    GITHUB_CLIENT_ID: z.string().optional(),
    GITHUB_CLIENT_SECRET: z.string().optional(),

    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.string().optional(),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    SMTP_FROM_EMAIL: z.preprocess(
      (v) => (v === "" ? undefined : v),
      z.email().optional()
    ),
    SMTP_FROM_NAME: z.string().optional(),

    STRIPE_SECRET_KEY: z.string().optional(),
    STRIPE_WEBHOOK_SECRET: z.string().optional(),
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: z.string().optional(),
    STRIPE_PRICE_ID_BASIC: z.string().optional(),
    STRIPE_PRICE_ID_PREMIUM: z.string().optional(),
    // stripe-mock など代替エンドポイントを使う場合に設定 (例: http://localhost:12111)
    STRIPE_API_BASE_URL: z.preprocess(
      (v) => (v === "" ? undefined : v),
      z.url().optional(),
    ),

    UPSTASH_REDIS_REST_URL: z.preprocess(
      (v) => (v === "" ? undefined : v),
      z.url().optional()
    ),
    UPSTASH_REDIS_REST_TOKEN: z.string().optional(),

    NEXT_PUBLIC_APP_URL: z.url("NEXT_PUBLIC_APP_URL must be a valid URL"),
  })
  .superRefine((v, ctx) => {
    // Stripe 三点セットは all-set or all-unset のみ許容。
    // 片欠けで本番を起動すると、決済ページ表示は成功するが Webhook 署名検証だけが
    // 黙って失敗する、といった debug しづらい状態になるため入口で弾く。
    const keys = [
      v.STRIPE_SECRET_KEY,
      v.STRIPE_WEBHOOK_SECRET,
      v.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
    ];
    const setCount = keys.filter((k) => k && k.length > 0).length;
    if (setCount !== 0 && setCount !== 3) {
      ctx.addIssue({
        code: "custom",
        message:
          "Stripe keys must be all-set or all-unset (STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY)",
      });
    }

    // Upstash Redis is used by src/lib/rate-limit.ts. In production it is
    // required; url/token must both be set or both be unset.
    const upstash = [v.UPSTASH_REDIS_REST_URL, v.UPSTASH_REDIS_REST_TOKEN];
    const upstashSet = upstash.filter((k) => k && k.length > 0).length;
    if (upstashSet !== 0 && upstashSet !== 2) {
      ctx.addIssue({
        code: "custom",
        message:
          "Upstash keys must be all-set or all-unset (UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN)",
      });
    }
  });

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  const formatted = JSON.stringify(
    z.flattenError(parsed.error).fieldErrors,
    null,
    2,
  );
  throw new Error(`Invalid environment variables:\n${formatted}`);
}

export const env = parsed.data;
