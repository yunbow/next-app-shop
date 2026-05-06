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

# シードデータ投入 (開発用ユーザー・商品・レビュー等)
npm run db:seed
```

状態を確認したいときは `npm run db:migrate:status`、リセットしたいときは `prisma/dev.db` を削除して `npm run db:migrate:dev` を再実行してください。

### シードコマンド一覧

| コマンド | 内容 |
| --- | --- |
| `npm run db:seed` | `NODE_ENV` で自動判定（`development` → dev、それ以外 → prod） |
| `npm run db:seed:dev` | 開発用データを明示的に投入（ユーザー・商品・レビュー等） |
| `npm run db:seed:prod` | 本番用マスタデータのみ投入（会員ランク・クーポン等） |
| `prisma db seed` | `NODE_ENV` で自動判定（`package.json` の `prisma.seed` 経由） |

> **安全装置**: `NODE_ENV=production` かつ dev モードの組み合わせは起動時にエラーで拒否されます。シードはすべて upsert / 存在チェックで冪等なため、複数回実行しても重複しません。

### 開発用ログイン情報

シード後すぐにブラウザで動作確認できます。

| ユーザー | メールアドレス | パスワード | ロール | ポイント |
| --- | --- | --- | --- | --- |
| Alice Tanaka | `alice@example.com` | `password123` | 一般 | 1,500pt（シルバー） |
| Bob Suzuki | `bob@example.com` | `password123` | 一般 | 350pt（ブロンズ） |

#### 投入済みテストデータ

- **商品**: 6点（エレクトロニクス×2、アパレル×2、本・雑誌×2）
- **レビュー**: 各ユーザーが3件ずつ投稿済み
- **注文**: Alice → 配達済み（¥40,800）、Bob → 発送済み（¥12,400）
- **カート**: Alice → TypeScript本、Bob → ヘッドフォン
- **ウィッシュリスト**: 各ユーザー2件登録済み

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

---

## PostgreSQL 構築・運用手順

このプロジェクトは独立した PostgreSQL コンテナを `docker-compose.yml` で持つ設計です。本プロジェクトの DB は **ホスト側ポート `54338`** で公開されます (他の `next-app-*` プロジェクトとは衝突しないよう個別に割り当て済み)。

### 前提

- **Docker Desktop** が起動していること (`docker version` が通る)
- `.env` に `DATABASE_URL` が入っていること
- `npm install` 完了

### 1. PostgreSQL コンテナを起動

プロジェクトのルートで:

```powershell
docker compose up -d
```

- `-d` でバックグラウンド起動
- 初回はイメージ pull で 1〜2 分かかる
- 2 回目以降は数秒で立ち上がる

起動確認:

```powershell
docker compose ps
```

`STATUS` 列が `Up (healthy)` になっていれば OK (compose の healthcheck で `pg_isready` を見ている)。`(starting)` の間は接続失敗するので、healthy になるまで数秒待つ。

### 2. マイグレーション適用

スキーマを DB に反映 (初回 = テーブル作成、2 回目以降 = 差分適用):

```powershell
npm run db:migrate:dev
```

新しい migration を生成したいときは `--name` を渡す:

```powershell
npm run db:migrate:dev -- --name <name>
```

CI / 本番系では対話処理を伴わない deploy 系を使う:

```powershell
npm run db:migrate:deploy
```

### 3. SEED 投入 (任意)

開発用テストデータを投入:

```powershell
npm run db:seed:dev
```

冪等なので何度実行しても重複しません。

### 4. アプリ起動

```powershell
npm run dev
```

`http://localhost:3000` にアクセスして動作確認。

### 5. データ確認・操作

GUI で中身を見たい場合:

```powershell
npm run prisma:studio
```

`http://localhost:5555` で Prisma Studio が開きます。

CLI で直接 psql に入りたい場合:

```powershell
docker compose exec db psql -U app -d app
```

### ライフサイクル運用

| 操作 | コマンド | 備考 |
| --- | --- | --- |
| 停止 (データ保持) | `docker compose stop` | 次回 `start` で即復帰 |
| 再開 | `docker compose start` | |
| 完全停止＋コンテナ削除 | `docker compose down` | ボリュームは残る |
| **DB を完全リセット** | `docker compose down -v` | ⚠ 全データ消失 |
| ログ追跡 | `docker compose logs -f db` | エラー調査時 |

ハマったときの定番リセット手順:

```powershell
docker compose down -v
docker compose up -d
npm run db:migrate:dev
npm run db:seed:dev
```

### 複数プロジェクトを同時に起動する場合

`docker-compose.yml` の `name:` フィールドが各プロジェクトで異なるため、コンテナは独立して並走できます。ホスト側ポートも 54321〜54342 で固有割当なので衝突しません。

すべて起動するとメモリ消費が積み上がるので、使わないものは `docker compose stop` しておくのが無難です。

全プロジェクトの DB を一覧:

```powershell
docker ps --filter "name=next-app-" --format "table {{.Names}}\t{{.Ports}}\t{{.Status}}"
```

### トラブルシューティング

| 症状 | 原因 | 対処 |
| --- | --- | --- |
| `port is already allocated` | 該当ポートが他のサービスで使用中 | `docker compose down`、または `netstat -ano \| Select-String "54338"` で犯人を特定 |
| `P1001: Can't reach database server` | コンテナがまだ healthy でない、もしくは `.env` の `DATABASE_URL` のポートと `docker-compose.yml` の publish ポートが不一致 | healthcheck 完了を待つ / `.env` を確認 |
| マイグレーションが破綻 | dev 環境で発生する典型 | `docker compose down -v` で DB をリセットしてから `npm run db:migrate:dev` |
