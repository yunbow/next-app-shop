import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runInParallel } from "@/tests/helpers/race-case";

/**
 * Race-safety contract for shop inventory decrement.
 *
 * The stock-decrement pathway in `src/features/product/server/stock-helpers.ts`
 * protects against overselling under concurrent orders via a single-statement
 * conditional atomic update:
 *
 *   tx.product.updateMany({
 *     where: { id, stock: { gte: qty } },
 *     data:  { stock: { decrement: qty } },
 *   })
 *
 * This is the canonical shape a real integration test (with a live Postgres)
 * would exercise by firing N parallel `decrementStockInTx` calls and
 * asserting exactly `stock / qty` succeed. We lock that shape in at the
 * source level so a naive "read → check → update" regression is caught
 * even without spinning up the DB.
 */

const HELPER = "src/features/product/server/stock-helpers.ts";

describe("stock decrement race-safety", () => {
  const source = readFileSync(join(process.cwd(), HELPER), "utf8");

  it("uses `updateMany` rather than `update` for the decrement site", () => {
    // A bare `product.update({ ..., data: { stock: { decrement } } })`
    // would still be atomic per-row but cannot express the `stock >= qty`
    // guard — the row would decrement into negative territory. `updateMany`
    // with a `where` clause is the canonical race-free path.
    expect(source).toMatch(/updateMany\s*\(/);
  });

  it("guards the decrement with `stock: { gte }` so oversells return 0 rows", () => {
    expect(source).toMatch(/stock:\s*\{\s*gte:/);
  });

  it("performs the decrement as a Prisma atomic op (not a literal assignment)", () => {
    expect(source).toMatch(/stock:\s*\{\s*decrement:/);
  });

  it("distinguishes not-found from insufficient-stock after a 0-row update", () => {
    // When updateMany returns count=0 we need a second query to tell
    // apart "product row missing" from "stock guard failed". Both error
    // cases must exist as named classes so callers can react.
    expect(source).toMatch(/InsufficientStockError/);
    expect(source).toMatch(/ProductNotFoundError/);
  });

  it("provides a working runInParallel for future live-DB integration tests", async () => {
    // Smoke check that the helper import path resolves and the N-way
    // parallel primitive works. The real concurrent assertion (fire N
    // orders against stock=N-1, assert exactly one fails) requires a
    // live Postgres and belongs in the integration suite this harness
    // is being prepared for.
    const results = await runInParallel(4, async (i) => i * 10);
    expect(results.map((r) => (r.status === "fulfilled" ? r.value : null))).toEqual([
      0, 10, 20, 30,
    ]);
  });
});
