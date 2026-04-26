import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding coupon and point data...");

  // 会員ランクの作成
  const tiers = [
    {
      name: "bronze",
      minPoints: 0,
      pointMultiplier: 1.0,
      benefits: JSON.stringify({
        description: "ブロンズ会員",
        features: ["基本ポイント付与"],
      }),
    },
    {
      name: "silver",
      minPoints: 1000,
      pointMultiplier: 1.2,
      benefits: JSON.stringify({
        description: "シルバー会員",
        features: ["ポイント1.2倍", "誕生日クーポン"],
      }),
    },
    {
      name: "gold",
      minPoints: 5000,
      pointMultiplier: 1.5,
      benefits: JSON.stringify({
        description: "ゴールド会員",
        features: ["ポイント1.5倍", "送料無料", "限定セール"],
      }),
    },
    {
      name: "platinum",
      minPoints: 10000,
      pointMultiplier: 2.0,
      benefits: JSON.stringify({
        description: "プラチナ会員",
        features: ["ポイント2倍", "送料無料", "優先サポート", "限定商品"],
      }),
    },
  ];

  for (const tier of tiers) {
    await prisma.membershipTier.upsert({
      where: { name: tier.name },
      update: tier,
      create: tier,
    });
  }

  console.log("Created membership tiers");

  // サンプルクーポンの作成
  const now = new Date();
  const oneMonthLater = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const coupons = [
    {
      code: "WELCOME10",
      name: "新規会員10%OFF",
      description: "初回購入限定の10%割引クーポン",
      type: "percentage",
      value: 10,
      minAmount: 1000,
      maxDiscount: 1000,
      usageLimit: 100,
      startDate: now,
      endDate: oneMonthLater,
      isActive: true,
    },
    {
      code: "SAVE500",
      name: "500円OFF",
      description: "3000円以上のお買い物で500円割引",
      type: "fixed",
      value: 500,
      minAmount: 3000,
      maxDiscount: null,
      usageLimit: 50,
      startDate: now,
      endDate: oneMonthLater,
      isActive: true,
    },
    {
      code: "FREESHIP",
      name: "送料無料",
      description: "全商品送料無料",
      type: "free_shipping",
      value: 0,
      minAmount: 2000,
      maxDiscount: null,
      usageLimit: null,
      startDate: now,
      endDate: oneMonthLater,
      isActive: true,
    },
  ];

  for (const coupon of coupons) {
    await prisma.coupon.upsert({
      where: { code: coupon.code },
      update: coupon,
      create: coupon,
    });
  }

  console.log("Created sample coupons");
  console.log("Seeding completed!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
