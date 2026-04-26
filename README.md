# next-app-shop

Next.js (App Router) と Prisma で構築した EC サイトのリファレンス実装です。商品閲覧・カート・注文・レビュー・クーポン / ポイント・通知といった一般的なショップ機能を一通り備えています。

## 主な機能

- 認証 (NextAuth v5 / Credentials + Google / GitHub OAuth)
- 商品カタログ (カテゴリ・タグ・検索・並び替え・ページング)
- ウィッシュリスト / 商品比較
- カート / 注文 / 注文履歴 (ユーザー向け)
- レビュー投稿・表示
- クーポン適用 / ポイント付与・利用 / 会員ランク
- 通知 (アプリ内 + メール)
- サブスクリプション (Stripe)
- 管理画面 (`/products` / `/orders` / `/customers` — `User.isAdmin` でガード)
- 多言語対応 (i18n: ja / en)

## 技術スタック

| 領域           | 採用技術                                                       |
| -------------- | -------------------------------------------------------------- |
| フレームワーク | Next.js 16 (App Router, React 19)                              |
| 言語           | TypeScript 5                                                   |
| DB / ORM       | Prisma 6 + PostgreSQL 16                                       |
| 認証           | NextAuth.js v5 (`@auth/prisma-adapter`)                        |
| UI             | Tailwind CSS 4, Radix UI, lucide-react, shadcn/ui コンポーネント |
| データ取得     | TanStack Query, React Hook Form + Zod                          |
| バリデーション | Zod                                                            |
| 決済           | Stripe (ローカルは stripe-mock)                                |
| メール         | Nodemailer (SMTP)                                              |
| ストレージ     | Cloudflare R2 (本番) / MinIO (ローカル)                        |
| レート制限     | Upstash Redis                                                  |
| ロギング       | pino                                                           |
| テスト         | Vitest + Testing Library, Playwright (E2E)                     |
| Lint / Format  | ESLint 9, Prettier 3                                           |
| コンテナ       | Docker (multi-stage, Node 22 alpine)                           |

## ディレクトリ構成

```
.
├── prisma/              # Prisma schema / migrations / seeds (dev・prod)
├── src/
│   ├── app/             # App Router (page / layout / route handler)
│   │   ├── api/         # Route Handlers
│   │   ├── shop/, cart/, order-history/, settings/, users/ ...
│   │   └── orders/, products/, customers/ (admin 専用)
│   ├── features/        # ドメイン別ロジック (cart, order, product, ...)
│   ├── components/      # 共通 UI / shadcn ベースのコンポーネント
│   ├── lib/             # auth, prisma, i18n, config (env Zod 検証) ほか
│   └── tests/           # Vitest 用 setup / integration / factories
├── tests/e2e/           # Playwright E2E
├── scripts/             # 補助スクリプト (画像アップロードなど)
├── docs/
│   ├── ai-dev-os/       # 開発ガイドライン (submodule)
│   └── usages/          # 利用手順 (ローカル構築など)
├── docker-compose.yml   # ローカル DB / MinIO / stripe-mock
├── Dockerfile           # 本番用 multi-stage ビルド
├── playwright.config.ts
├── vitest.config.ts
└── next.config.ts
```

## クイックスタート

```bash
# 1. 依存インストール (postinstall で prisma generate が走る)
npm install

# 2. 環境変数を準備
cp .env.example .env
#    NEXTAUTH_SECRET は `openssl rand -base64 48` で生成して設定

# 3. インフラ起動 (PostgreSQL + MinIO + stripe-mock)
docker compose up -d

# 4. DB 初期化 + シード (dev データ)
npm run db:migrate:dev
npm run db:seed

# 5. 開発サーバー起動
npm run dev
```

`http://localhost:3000` を開けばアプリにアクセスできます。詳細は [`docs/usages/local-setup.md`](./docs/usages/local-setup.md) を参照してください。

## 主要コマンド

| コマンド                  | 内容                                          |
| ------------------------- | --------------------------------------------- |
| `npm run dev`             | 開発サーバー起動                              |
| `npm run build`           | プロダクションビルド                          |
| `npm start`               | ビルド済みアプリの起動                        |
| `npm run type-check`      | `tsc --noEmit` で型検査                       |
| `npm run lint`            | ESLint 実行                                   |
| `npm run format`          | Prettier で整形                               |
| `npm run format:check`    | Prettier で差分チェックのみ                   |
| `npm test`                | Vitest (watch)                                |
| `npm run test:run`        | Vitest (一度だけ)                             |
| `npm run test:integration`| Vitest 統合テストのみ                         |
| `npm run test:coverage`   | Vitest + カバレッジ                           |
| `npm run test:e2e`        | Playwright E2E                                |
| `npm run analyze`         | Bundle Analyzer 付きビルド                    |
| `npm run db:migrate:dev`  | Prisma マイグレーション (開発)                |
| `npm run db:migrate:deploy` | Prisma マイグレーション (本番 / CI)         |
| `npm run db:migrate:status` | マイグレーション状態確認                    |
| `npm run db:seed`         | NODE_ENV で dev / prod を自動判定して投入     |
| `npm run db:seed:dev`     | dev 用シード (テストユーザー・商品・注文等)   |
| `npm run db:seed:prod`    | prod 用シード (会員ランク・クーポンマスタ等)  |
| `npm run upload:static`   | 静的画像を R2 / MinIO にアップロード          |

## 環境変数

`.env.example` を `.env` にコピーして使用します。検証スキーマは [`src/lib/config/env.ts`](./src/lib/config/env.ts) (Zod)。代表的な変数:

| 変数                              | 必須 / 任意 | 用途                                          |
| --------------------------------- | ----------- | --------------------------------------------- |
| `DATABASE_URL`                    | 必須        | Prisma 接続先 (`postgresql://...`)            |
| `NEXTAUTH_SECRET`                 | 必須        | NextAuth セッション暗号化鍵 (32 文字以上)     |
| `NEXTAUTH_URL`                    | 必須        | アプリのベース URL                            |
| `NEXT_PUBLIC_APP_URL`             | 必須        | クライアント側で参照する公開 URL              |
| `GOOGLE_CLIENT_ID` / `_SECRET`    | 任意 (両方) | Google OAuth                                  |
| `GITHUB_CLIENT_ID` / `_SECRET`    | 任意 (両方) | GitHub OAuth                                  |
| `SMTP_HOST` / `_USER` / `_PASSWORD` (+ `_PORT` / `_FROM_EMAIL` / `_FROM_NAME`) | 任意 (3 つ揃え) | メール送信 |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` / `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | 任意 (3 つ揃え) | Stripe 決済 |
| `STRIPE_PRICE_ID_BASIC` / `STRIPE_PRICE_ID_PREMIUM` | 任意 | サブスクリプションプランの Price ID         |
| `STRIPE_API_BASE_URL`             | 任意        | stripe-mock 等のエンドポイント (本番は空欄)   |
| `R2_ACCESS_KEY_ID` / `_SECRET_ACCESS_KEY` / `_BUCKET_NAME` / `_ENDPOINT` (+ `_PUBLIC_URL`) | 任意 (4 つ揃え) | 画像ストレージ (R2 / MinIO) |
| `UPSTASH_REDIS_REST_URL` / `_TOKEN` | 任意 (両方) | レート制限                                  |

オプション項目は **同一機能に属する変数をすべてセットするか、すべて未設定** にしてください。片欠けは起動時の env 検証で失敗します。

## データベース

- 開発・本番ともに PostgreSQL 16 (開発はローカル Docker、本番は外部サービス想定)
- スキーマ: [`prisma/schema.prisma`](./prisma/schema.prisma)
- 主なモデル: `User` / `Product` / `Category` / `Tag` / `CartItem` / `Order` / `OrderItem` / `Review` / `WishlistItem` / `ProductComparison` / `Coupon` / `UserPoint` / `MembershipTier` / `Subscription` / `Notification`

DB をリセットしたい場合は次のいずれか:

```bash
# データだけ消したい (Prisma migrate reset)
npx prisma migrate reset

# ボリュームごと消したい (Docker)
docker compose down -v
docker compose up -d
npm run db:migrate:dev
npm run db:seed
```

### 管理者ユーザーの作成

`/orders` などの管理画面は `User.isAdmin = true` のユーザーのみアクセスできます。dev シードでは管理者は作られないため、必要に応じて手動で昇格してください:

```bash
npx prisma studio
# users テーブルで対象レコードの isAdmin を true に → 一度ログアウトして再ログイン
```

## テスト

| 種別             | 場所            | 実行方法                |
| ---------------- | --------------- | ----------------------- |
| Unit / Integration | `src/tests/`   | `npm test`              |
| E2E              | `tests/e2e/`    | `npm run test:e2e`      |

Playwright を初回実行する際はブラウザのインストールが必要です。

```bash
npx playwright install --with-deps
```

`vitest.config.ts` で `tests/e2e/**` は除外しているため、Vitest 側が Playwright スペックを誤って拾うことはありません。

## Docker

```bash
docker build -t next-app-shop .
docker run --rm -p 3000:3000 --env-file .env.local next-app-shop
```

Multi-stage ビルドで Prisma Client 生成済みの本番イメージが作られます。`HEALTHCHECK` は `/api/health` を参照しています。

## ドキュメント

- [ローカル環境構築](./docs/usages/local-setup.md)
- [AI DEV OS 開発ガイドライン](./docs/ai-dev-os) (submodule)

## ライセンス

[MIT License](./LICENSE)
