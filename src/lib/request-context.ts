import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { headers } from "next/headers";

export type RequestContext = {
  requestId: string;
  userId?: string;
};

// Node ランタイムでのみ生成される。Edge middleware から本モジュールを読み込むと
// async_hooks が解決できず失敗するため、middleware 側では参照しないこと
// （middleware は `x-request-id` ヘッダの注入だけを担う）。
const storage = new AsyncLocalStorage<RequestContext>();

export function getRequestContext(): RequestContext | undefined {
  return storage.getStore();
}

export function getRequestId(): string | undefined {
  return storage.getStore()?.requestId;
}

/**
 * Route Handler / Server Action のエントリでラップする。
 *
 * 1. `x-request-id` ヘッダを読み、無ければ採番。
 * 2. AsyncLocalStorage に requestId を積み、ハンドラ実行中はどの深さからでも
 *    `getRequestId()` / logger の mixin 経由で取得できる。
 *
 * 呼び出し例:
 *   export async function POST() {
 *     return withRequestContext(async () => {
 *       // ここから下で logger.info(...) すると自動で requestId 付与
 *     });
 *   }
 */
export async function withRequestContext<T>(
  fn: (ctx: RequestContext) => Promise<T>,
  seed?: Partial<RequestContext>,
): Promise<T> {
  const h = await headers();
  const requestId =
    seed?.requestId ?? h.get("x-request-id") ?? crypto.randomUUID();
  const ctx: RequestContext = { requestId, userId: seed?.userId };
  return storage.run(ctx, () => fn(ctx));
}

/**
 * 現在の ALS store に userId を追記する。session 取得後に呼ぶことで、
 * 以降のログに userId が自動で乗る。store が無ければ no-op。
 */
export function setRequestUserId(userId: string): void {
  const store = storage.getStore();
  if (store) store.userId = userId;
}
