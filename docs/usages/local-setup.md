# ローカル環境構築手順

next-app-shop をローカルで開発・テスト実行するための手順をまとめます。

## 1. 前提ソフトウェア

| ツール     | バージョン      | 備考                                                |
| ---------- | --------------- | --------------------------------------------------- |
| Node.js    | 22.x            | Dockerfile が `node:22-alpine` を使用 (本番と同一) |
| npm        | 10.x 以上       | Node.js 22 に同梱                                   |
| Git        | 任意の最新版    | サブモジュール (`docs/ai-dev-os` 等) があるため必須 |
| OpenSSL    | 任意            | NextAuth シークレット生成に使用                     |

任意 (使う場合):

- Docker / Docker Desktop — コンテナでの動作確認をしたい場合
- Playwright 用ブラウザ — E2E を回す場合 (後述)

## 2. リポジトリ取得

```bash
git clone <repository-url> next-app-shop
cd next-app-shop

# .gitmodules があるためサブモジュールも取得
git submodule update --init --recursive
```

## 3. 依存関係のインストール

```bash
npm install
```

`postinstall` に `prisma generate` が登録されているため、Prisma Client もここで自動生成されます。

## 4. 環境変数の設定

`.env.example` を `.env.local` にコピーし、必要な値を埋めます。

```bash
cp .env.example .env.local
```

最低限ローカル開発で必要なのは以下です。それ以外は使う機能に応じて設定してください。

| 変数               | ローカル既定値                                | 用途                          |
| ------------------ | --------------------------------------------- | ----------------------------- |
| `NODE_ENV`         | `development`                                 | Node 実行モード               |
| `DATABASE_URL`     | `file:./dev.db`                               | SQLite ファイルへのパス       |
| `NEXTAUTH_SECRET`  | `openssl rand -base64 32` で生成した値        | NextAuth セッション暗号化キー |
| `NEXTAUTH_URL`     | `http://localhost:3000`                       | 認証コールバック先            |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000`                    | クライアントから参照する URL  |

OAuth (Google / GitHub)、SMTP、Stripe は機能を使うときのみ設定すれば OK です。

`NEXTAUTH_SECRET` の生成例:

```bash
openssl rand -base64 32
```

## 5. データベース初期化

開発環境では SQLite (`prisma/dev.db`) を使います。

```bash
# マイグレーション適用 (初回 / スキーマ変更時)
npm run db:migrate:dev

# シードデータ投入 (クーポン・ポイント等)
npm run db:seed
```

状態を確認したいときは `npm run db:migrate:status`、リセットしたいときは `prisma/dev.db` を削除して `npm run db:migrate:dev` を再実行してください。

## 6. 開発サーバー起動

```bash
npm run dev
```

`http://localhost:3000` でアプリにアクセスできます。

## 7. テスト実行

| コマンド               | 対象                                        |
| ---------------------- | ------------------------------------------- |
| `npm test`             | Vitest を watch モードで起動                |
| `npm run test:run`     | Vitest を一回だけ実行 (CI 想定)             |
| `npm run test:coverage` | Vitest + カバレッジ                         |
| `npm run test:e2e`     | Playwright で E2E (`tests/e2e/**`)         |

E2E を初めて実行するときは、Playwright ブラウザのインストールが必要です。

```bash
npx playwright install --with-deps
```

`playwright.config.ts` の `webServer` 設定により、`npm run dev` が自動で起動します。既に dev server が動いている場合はそのまま再利用されます。

> Vitest と Playwright のテストファイルはどちらも `*.spec.ts` ですが、`vitest.config.ts` で `tests/e2e/**` を除外しているため、`npm test` 側で E2E を誤って拾うことはありません。

## 8. 静的解析・整形

```bash
npm run lint           # ESLint
npm run format         # Prettier 書式整形
npm run format:check   # 整形差分の確認のみ
```

## 9. プロダクションビルドのローカル確認

```bash
npm run build
npm start              # http://localhost:3000 で本番ビルドを起動
npm run analyze        # Webpack Bundle Analyzer (ANALYZE=true で build)
```

## 10. Docker でのローカル動作確認 (任意)

```bash
docker build -t next-app-shop .
docker run --rm -p 3000:3000 \
  --env-file .env.local \
  next-app-shop
```

`Dockerfile` の HEALTHCHECK が `/api/health` を叩くため、起動後 15 秒程度で healthy 判定になります。

## トラブルシューティング

- **`prisma generate` で失敗する** — `node_modules` を削除してから `npm install` を再実行。Prisma engine は OpenSSL に依存するため、Linux 環境では `libssl` 系パッケージが必要です。
- **Vitest が Playwright の `test.describe()` でエラー** — `vitest.config.ts` の `exclude` に `tests/e2e/**` が含まれているか確認。
- **Playwright が `webServer` でタイムアウト** — `npm run dev` 単体で起動するか確認し、`http://localhost:3000` が手元で開ける状態にしてから再実行。
- **NextAuth 関連の 500** — `NEXTAUTH_SECRET` / `NEXTAUTH_URL` が未設定の可能性。`.env.local` を確認し dev server を再起動。
