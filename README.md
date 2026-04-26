# next-app-shop

Next.js (App Router) と Prisma で構築した EC サイトのリファレンス実装です。商品閲覧・カート・注文・レビュー・クーポン / ポイント・通知といった一般的なショップ機能を一通り備えています。

## 主な機能

- 認証 (NextAuth v5 / Email + Google / GitHub OAuth)
- 商品カタログ (カテゴリ・タグ・検索・お気に入り・比較)
- カート / 注文 / 注文ステータス管理
- レビュー投稿・表示
- クーポン適用 / ポイント付与・利用
- 通知 (アプリ内 + メール)
- Stripe による決済 (オプション)
- 管理者向けダッシュボード (`/(protected)` 配下)

## 技術スタック

| 領域           | 採用技術                                                       |
| -------------- | -------------------------------------------------------------- |
| フレームワーク | Next.js 16 (App Router, React 19)                              |
| 言語           | TypeScript 5                                                   |
| DB / ORM       | Prisma 6 + SQLite (開発) / PostgreSQL (本番想定)               |
| 認証           | NextAuth.js v5 (`@auth/prisma-adapter`)                        |
| UI             | Tailwind CSS 4, Radix UI, lucide-react, shadcn/ui コンポーネント |
| 状態管理       | TanStack Query, React Hook Form + Zod                          |
| バリデーション | Zod                                                            |
| 決済           | Stripe                                                         |
| メール         | Nodemailer (SMTP)                                              |
| キャッシュ     | Upstash Redis                                                  |
| ロギング       | pino                                                           |
| テスト         | Vitest + Testing Library, Playwright (E2E), MSW                |
| Lint / Format  | ESLint 9, Prettier 3                                           |
| コンテナ       | Docker (multi-stage, Node 22 alpine)                           |

## ディレクトリ構成

```
.
├── prisma/              # Prisma schema / migrations / seed
├── src/
│   ├── app/             # App Router (page / layout / route handler)
│   │   ├── (protected)/ # 認証必須エリア (管理画面など)
│   │   ├── api/         # Route Handlers
│   │   └── ...          # products, cart, orders, login, register など
│   └── tests/           # Vitest 用 setup / integration / factories
├── tests/e2e/           # Playwright E2E
├── docs/
│   ├── ai-dev-os/       # 開発ガイドライン (submodule)
│   └── usages/          # 利用手順 (ローカル構築など)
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
cp .env.example .env.local
#    NEXTAUTH_SECRET は `openssl rand -base64 32` で生成して設定

# 3. DB 初期化 + シード
npm run db:migrate:dev
npm run db:seed

# 4. 開発サーバー起動
npm run dev
```

`http://localhost:3000` を開けばアプリにアクセスできます。詳細は [`docs/usages/local-setup.md`](./docs/usages/local-setup.md) を参照してください。

## 主要コマンド

| コマンド                  | 内容                                          |
| ------------------------- | --------------------------------------------- |
| `npm run dev`             | 開発サーバー起動                              |
| `npm run build`           | プロダクションビルド                          |
| `npm start`               | ビルド済みアプリの起動                        |
| `npm run lint`            | ESLint 実行                                   |
| `npm run format`          | Prettier で整形                               |
| `npm test`                | Vitest (watch)                                |
| `npm run test:run`        | Vitest (一度だけ)                             |
| `npm run test:coverage`   | Vitest + カバレッジ                           |
| `npm run test:e2e`        | Playwright E2E                                |
| `npm run analyze`         | Bundle Analyzer 付きビルド                    |
| `npm run db:migrate:dev`  | Prisma マイグレーション (開発)                |
| `npm run db:migrate:deploy` | Prisma マイグレーション (本番 / CI)         |
| `npm run db:migrate:status` | マイグレーション状態確認                    |
| `npm run db:seed`         | シードデータ投入 (クーポン / ポイント)        |

## 環境変数

`.env.example` を `.env.local` にコピーして使用します。代表的な変数:

| 変数                              | 用途                                          |
| --------------------------------- | --------------------------------------------- |
| `DATABASE_URL`                    | Prisma 接続先 (開発は `file:./dev.db`)        |
| `NEXTAUTH_SECRET`                 | NextAuth のセッション暗号化鍵                 |
| `NEXTAUTH_URL`                    | アプリのベース URL                            |
| `GOOGLE_CLIENT_ID` / `_SECRET`    | Google OAuth (任意)                           |
| `GITHUB_CLIENT_ID` / `_SECRET`    | GitHub OAuth (任意)                           |
| `SMTP_HOST` / `_PORT` / `_USER` / `_PASSWORD` / `_FROM_EMAIL` / `_FROM_NAME` | メール送信 |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` / `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | 決済 |
| `NEXT_PUBLIC_APP_URL`             | クライアント側で参照する公開 URL              |

## データベース

- 開発: SQLite (`prisma/dev.db`)
- 本番: PostgreSQL を想定 (`DATABASE_URL` を差し替え)
- スキーマ: [`prisma/schema.prisma`](./prisma/schema.prisma)
- 主なモデル: `User` / `Product` / `Cart` / `Order` / `Review` / `Coupon` / `Point` / `Notification`

DB をリセットしたい場合は `prisma/dev.db` を削除して `npm run db:migrate:dev` を再実行してください。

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
