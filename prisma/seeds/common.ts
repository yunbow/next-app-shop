import { PrismaClient } from "@prisma/client";

export async function seedCommon(prisma: PrismaClient): Promise<void> {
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
  console.log("  ✓ Membership tiers (4)");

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
    },
  ];
  for (const coupon of coupons) {
    await prisma.coupon.upsert({
      where: { code: coupon.code },
      update: coupon,
      create: coupon,
    });
  }
  console.log("  ✓ Coupons (3)");

  const categories = [
    { name: "エレクトロニクス", slug: "electronics" },
    { name: "アパレル", slug: "clothing" },
    { name: "本・雑誌", slug: "books" },
  ];
  for (const cat of categories) {
    await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name },
      create: cat,
    });
  }
  console.log("  ✓ Categories (3)");

  for (const name of ["新着", "セール", "人気"]) {
    await prisma.tag.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }
  console.log("  ✓ Tags (3)");
}
