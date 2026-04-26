import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { seedCommon } from "./common";

// Deterministic IDs ensure the seed is fully idempotent across repeated runs
const SEED_IDS = {
  products: {
    headphones: "seed-prod-headphones",
    keyboard: "seed-prod-keyboard",
    tshirt: "seed-prod-tshirt",
    hoodie: "seed-prod-hoodie",
    typescript: "seed-prod-typescript",
    react: "seed-prod-react",
  },
  orders: {
    alice: "seed-order-alice-01",
    bob: "seed-order-bob-01",
    charlie: "seed-order-charlie-01",
  },
  orderItems: {
    alice1: "seed-oi-alice-01",
    alice2: "seed-oi-alice-02",
    bob1: "seed-oi-bob-01",
    bob2: "seed-oi-bob-02",
    charlie1: "seed-oi-charlie-01",
    charlie2: "seed-oi-charlie-02",
  },
  pointTransactions: {
    alice: "seed-pt-alice-01",
    bob: "seed-pt-bob-01",
    charlie: "seed-pt-charlie-01",
  },
};

export async function seedDev(prisma: PrismaClient): Promise<void> {
  await seedCommon(prisma);

  // --- Users ---
  const passwordHash = await bcrypt.hash("password123", 10);

  const alice = await prisma.user.upsert({
    where: { email: "alice@example.com" },
    update: {},
    create: {
      email: "alice@example.com",
      username: "alice",
      name: "Alice Tanaka",
      password: passwordHash,
      emailVerified: new Date(),
    },
  });

  const bob = await prisma.user.upsert({
    where: { email: "bob@example.com" },
    update: {},
    create: {
      email: "bob@example.com",
      username: "bob",
      name: "Bob Suzuki",
      password: passwordHash,
      emailVerified: new Date(),
    },
  });

  const charlie = await prisma.user.upsert({
    where: { email: "charlie@example.com" },
    update: {},
    create: {
      email: "charlie@example.com",
      username: "charlie",
      name: "Charlie Yamada",
      password: passwordHash,
      emailVerified: new Date(),
    },
  });
  console.log("  ✓ Users (alice@example.com, bob@example.com, charlie@example.com)");

  // --- Subscriptions ---
  await prisma.subscription.upsert({
    where: { userId: alice.id },
    update: { plan: "premium", status: "active" },
    create: { userId: alice.id, plan: "premium", status: "active" },
  });
  await prisma.subscription.upsert({
    where: { userId: charlie.id },
    update: { plan: "basic", status: "active" },
    create: { userId: charlie.id, plan: "basic", status: "active" },
  });
  console.log("  ✓ Subscriptions (Alice: premium, Charlie: basic)");

  // --- Master data lookups ---
  const [catElec, catCloth, catBooks] = await Promise.all([
    prisma.category.findUniqueOrThrow({ where: { slug: "electronics" } }),
    prisma.category.findUniqueOrThrow({ where: { slug: "clothing" } }),
    prisma.category.findUniqueOrThrow({ where: { slug: "books" } }),
  ]);
  const [tagNew, tagSale, tagPopular] = await Promise.all([
    prisma.tag.findUniqueOrThrow({ where: { name: "新着" } }),
    prisma.tag.findUniqueOrThrow({ where: { name: "セール" } }),
    prisma.tag.findUniqueOrThrow({ where: { name: "人気" } }),
  ]);

  // --- Products ---
  const productDefs = [
    {
      id: SEED_IDS.products.headphones,
      name: "ワイヤレスヘッドフォン",
      description:
        "高音質ノイズキャンセリング機能付きワイヤレスヘッドフォン。最大30時間のバッテリー持続。",
      price: 15800,
      stock: 50,
      categoryId: catElec.id,
      tagId: tagPopular.id,
    },
    {
      id: SEED_IDS.products.keyboard,
      name: "メカニカルキーボード",
      description: "Cherry MX赤軸採用の高耐久メカニカルキーボード。RGBバックライト対応。",
      price: 25000,
      stock: 30,
      categoryId: catElec.id,
      tagId: tagNew.id,
    },
    {
      id: SEED_IDS.products.tshirt,
      name: "オーガニックコットンTシャツ",
      description:
        "環境に優しいオーガニックコットン100%使用。柔らかな肌触りと豊富なカラーバリエーション。",
      price: 3500,
      stock: 100,
      categoryId: catCloth.id,
      tagId: tagSale.id,
    },
    {
      id: SEED_IDS.products.hoodie,
      name: "スウェットパーカー",
      description:
        "裏起毛で暖かいスウェットパーカー。カジュアルからスポーツまで幅広く使えるデザイン。",
      price: 8900,
      stock: 80,
      categoryId: catCloth.id,
      tagId: tagPopular.id,
    },
    {
      id: SEED_IDS.products.typescript,
      name: "TypeScript実践入門",
      description:
        "TypeScriptの基礎から応用まで体系的に学べる入門書。豊富なサンプルコードとハンズオン演習付き。",
      price: 3200,
      stock: 200,
      categoryId: catBooks.id,
      tagId: tagNew.id,
    },
    {
      id: SEED_IDS.products.react,
      name: "Reactフロントエンド開発ガイド",
      description:
        "React 18の新機能からNext.jsまで網羅した実践的な開発ガイド。現場で即使えるTipsも満載。",
      price: 2800,
      stock: 150,
      categoryId: catBooks.id,
      tagId: tagPopular.id,
    },
  ];

  for (const pd of productDefs) {
    const { categoryId, tagId, ...fields } = pd;
    await prisma.product.upsert({
      where: { id: fields.id },
      update: {
        name: fields.name,
        description: fields.description,
        price: fields.price,
        stock: fields.stock,
      },
      create: fields,
    });
    await prisma.productCategory.upsert({
      where: { productId_categoryId: { productId: fields.id, categoryId } },
      update: {},
      create: { productId: fields.id, categoryId },
    });
    await prisma.productTag.upsert({
      where: { productId_tagId: { productId: fields.id, tagId } },
      update: {},
      create: { productId: fields.id, tagId },
    });
  }
  console.log(`  ✓ Products (${productDefs.length})`);

  // --- Reviews (3 per user) ---
  const reviews = [
    {
      userId: alice.id,
      productId: SEED_IDS.products.headphones,
      rating: 5,
      comment: "音質が素晴らしく、ノイズキャンセリングも優秀です。毎日愛用しています！",
    },
    {
      userId: alice.id,
      productId: SEED_IDS.products.keyboard,
      rating: 4,
      comment: "打鍵感が最高です。少し値が張りますがそれだけの価値あり。",
    },
    {
      userId: alice.id,
      productId: SEED_IDS.products.tshirt,
      rating: 5,
      comment: "生地が柔らかくて着心地抜群。色も豊富で気に入っています。",
    },
    {
      userId: bob.id,
      productId: SEED_IDS.products.hoodie,
      rating: 4,
      comment: "暖かくて動きやすい。デザインもシンプルで使いやすいです。",
    },
    {
      userId: bob.id,
      productId: SEED_IDS.products.typescript,
      rating: 5,
      comment: "TypeScriptの理解が深まりました。サンプルコードが豊富で実践的。",
    },
    {
      userId: bob.id,
      productId: SEED_IDS.products.react,
      rating: 4,
      comment: "Reactの最新情報がまとまっており、リファレンスとして重宝しています。",
    },
    {
      userId: charlie.id,
      productId: SEED_IDS.products.react,
      rating: 5,
      comment: "Next.jsの章が特に参考になりました。実務でそのまま使えるTipsが満載です。",
    },
    {
      userId: charlie.id,
      productId: SEED_IDS.products.typescript,
      rating: 4,
      comment: "型システムの解説が丁寧で、初学者にもおすすめできる一冊です。",
    },
    {
      userId: charlie.id,
      productId: SEED_IDS.products.hoodie,
      rating: 5,
      comment: "在宅勤務の必需品になりました。生地もしっかりしていて長持ちしそうです。",
    },
  ];
  for (const r of reviews) {
    await prisma.review.upsert({
      where: { userId_productId: { userId: r.userId, productId: r.productId } },
      update: { rating: r.rating, comment: r.comment },
      create: r,
    });
  }
  console.log("  ✓ Reviews (3 per user)");

  // --- Orders (1 per user, 2 items each) ---
  await prisma.order.upsert({
    where: { id: SEED_IDS.orders.alice },
    update: {},
    create: {
      id: SEED_IDS.orders.alice,
      userId: alice.id,
      status: "delivered",
      totalAmount: 40800,
      pointsEarned: 408,
    },
  });
  await prisma.orderItem.upsert({
    where: { id: SEED_IDS.orderItems.alice1 },
    update: {},
    create: {
      id: SEED_IDS.orderItems.alice1,
      orderId: SEED_IDS.orders.alice,
      productId: SEED_IDS.products.headphones,
      quantity: 1,
      price: 15800,
    },
  });
  await prisma.orderItem.upsert({
    where: { id: SEED_IDS.orderItems.alice2 },
    update: {},
    create: {
      id: SEED_IDS.orderItems.alice2,
      orderId: SEED_IDS.orders.alice,
      productId: SEED_IDS.products.keyboard,
      quantity: 1,
      price: 25000,
    },
  });

  await prisma.order.upsert({
    where: { id: SEED_IDS.orders.bob },
    update: {},
    create: {
      id: SEED_IDS.orders.bob,
      userId: bob.id,
      status: "shipped",
      totalAmount: 12400,
      pointsEarned: 124,
    },
  });
  await prisma.orderItem.upsert({
    where: { id: SEED_IDS.orderItems.bob1 },
    update: {},
    create: {
      id: SEED_IDS.orderItems.bob1,
      orderId: SEED_IDS.orders.bob,
      productId: SEED_IDS.products.tshirt,
      quantity: 1,
      price: 3500,
    },
  });
  await prisma.orderItem.upsert({
    where: { id: SEED_IDS.orderItems.bob2 },
    update: {},
    create: {
      id: SEED_IDS.orderItems.bob2,
      orderId: SEED_IDS.orders.bob,
      productId: SEED_IDS.products.hoodie,
      quantity: 1,
      price: 8900,
    },
  });

  await prisma.order.upsert({
    where: { id: SEED_IDS.orders.charlie },
    update: {},
    create: {
      id: SEED_IDS.orders.charlie,
      userId: charlie.id,
      status: "delivered",
      totalAmount: 6000,
      pointsEarned: 60,
    },
  });
  await prisma.orderItem.upsert({
    where: { id: SEED_IDS.orderItems.charlie1 },
    update: {},
    create: {
      id: SEED_IDS.orderItems.charlie1,
      orderId: SEED_IDS.orders.charlie,
      productId: SEED_IDS.products.react,
      quantity: 1,
      price: 2800,
    },
  });
  await prisma.orderItem.upsert({
    where: { id: SEED_IDS.orderItems.charlie2 },
    update: {},
    create: {
      id: SEED_IDS.orderItems.charlie2,
      orderId: SEED_IDS.orders.charlie,
      productId: SEED_IDS.products.typescript,
      quantity: 1,
      price: 3200,
    },
  });
  console.log("  ✓ Orders (1 per user, 2 items each)");

  // --- Cart items ---
  await prisma.cartItem.upsert({
    where: { userId_productId: { userId: alice.id, productId: SEED_IDS.products.typescript } },
    update: {},
    create: { userId: alice.id, productId: SEED_IDS.products.typescript, quantity: 1 },
  });
  await prisma.cartItem.upsert({
    where: { userId_productId: { userId: bob.id, productId: SEED_IDS.products.headphones } },
    update: {},
    create: { userId: bob.id, productId: SEED_IDS.products.headphones, quantity: 1 },
  });
  await prisma.cartItem.upsert({
    where: { userId_productId: { userId: charlie.id, productId: SEED_IDS.products.keyboard } },
    update: {},
    create: { userId: charlie.id, productId: SEED_IDS.products.keyboard, quantity: 1 },
  });
  console.log("  ✓ Cart items");

  // --- Wishlist items ---
  const wishlistItems = [
    { userId: alice.id, productId: SEED_IDS.products.react },
    { userId: alice.id, productId: SEED_IDS.products.hoodie },
    { userId: bob.id, productId: SEED_IDS.products.keyboard },
    { userId: bob.id, productId: SEED_IDS.products.tshirt },
    { userId: charlie.id, productId: SEED_IDS.products.headphones },
    { userId: charlie.id, productId: SEED_IDS.products.tshirt },
  ];
  for (const item of wishlistItems) {
    await prisma.wishlistItem.upsert({
      where: { userId_productId: { userId: item.userId, productId: item.productId } },
      update: {},
      create: item,
    });
  }
  console.log("  ✓ Wishlist items");

  // --- User points ---
  const alicePoint = await prisma.userPoint.upsert({
    where: { userId: alice.id },
    update: {},
    create: {
      userId: alice.id,
      totalPoints: 1500,
      currentPoints: 1500,
      membershipTier: "silver",
    },
  });
  await prisma.pointTransaction.upsert({
    where: { id: SEED_IDS.pointTransactions.alice },
    update: {},
    create: {
      id: SEED_IDS.pointTransactions.alice,
      userPointId: alicePoint.id,
      type: "earn",
      amount: 1500,
      description: "初回購入ボーナスポイント",
      orderId: SEED_IDS.orders.alice,
    },
  });

  const bobPoint = await prisma.userPoint.upsert({
    where: { userId: bob.id },
    update: {},
    create: {
      userId: bob.id,
      totalPoints: 350,
      currentPoints: 350,
      membershipTier: "bronze",
    },
  });
  await prisma.pointTransaction.upsert({
    where: { id: SEED_IDS.pointTransactions.bob },
    update: {},
    create: {
      id: SEED_IDS.pointTransactions.bob,
      userPointId: bobPoint.id,
      type: "earn",
      amount: 350,
      description: "購入ポイント",
      orderId: SEED_IDS.orders.bob,
    },
  });

  const charliePoint = await prisma.userPoint.upsert({
    where: { userId: charlie.id },
    update: {},
    create: {
      userId: charlie.id,
      totalPoints: 600,
      currentPoints: 600,
      membershipTier: "bronze",
    },
  });
  await prisma.pointTransaction.upsert({
    where: { id: SEED_IDS.pointTransactions.charlie },
    update: {},
    create: {
      id: SEED_IDS.pointTransactions.charlie,
      userPointId: charliePoint.id,
      type: "earn",
      amount: 600,
      description: "購入ポイント",
      orderId: SEED_IDS.orders.charlie,
    },
  });
  console.log(
    "  ✓ User points (Alice: 1500pts/silver, Bob: 350pts/bronze, Charlie: 600pts/bronze)"
  );
}
