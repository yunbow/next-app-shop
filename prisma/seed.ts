import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { seedDev } from "./seeds/dev";
import { seedProd } from "./seeds/prod";

const prisma = new PrismaClient();

function resolveMode(): "dev" | "prod" {
  // CLI argument takes highest priority: tsx seed.ts dev | prod
  const cliArg = process.argv[2];
  if (cliArg === "dev" || cliArg === "prod") return cliArg;
  if (cliArg !== undefined) {
    throw new Error(`Invalid seed mode: "${cliArg}". Expected "dev" or "prod".`);
  }

  // SEED_MODE env var (enables: SEED_MODE=dev tsx prisma/seed.ts)
  const envMode = process.env.SEED_MODE;
  if (envMode === "dev" || envMode === "prod") return envMode;
  if (envMode !== undefined) {
    throw new Error(`Invalid SEED_MODE: "${envMode}". Expected "dev" or "prod".`);
  }

  // Fail-safe default: only NODE_ENV=development triggers dev seed;
  // undefined / "production" / "test" all fall back to prod.
  return process.env.NODE_ENV === "development" ? "dev" : "prod";
}

async function main() {
  const mode = resolveMode();

  if (process.env.NODE_ENV === "production" && mode === "dev") {
    throw new Error(
      "Safety: cannot run dev seed in production (NODE_ENV=production with mode=dev)"
    );
  }

  console.log(`\nSeed mode: ${mode}\n`);

  if (mode === "prod") {
    await seedProd(prisma);
  } else {
    await seedDev(prisma);
  }

  console.log("\nSeed completed successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
