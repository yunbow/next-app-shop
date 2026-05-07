# ローカル環境構築手順

next-app-shop をローカルで開発・テスト実行するための手順です。

---

## 1. 前提ソフトウェア

| ツール            | バージョン   | 備考                                    |
| ----------------- | ------------ | --------------------------------------- |
| Node.js           | 22.x         | Dockerfile が `node:22-alpine` を使用   |
| npm               | 10.x 以上    | Node.js 22 に同梱                       |
| Docker Desktop    | 最新版       | PostgreSQL・MinIO のコンテナ起動に必須  |
| Git               | 最新版       | —                                       |
| OpenSSL           | 任意         | NextAuth シークレット生成に使用         |

E2E テストを回す場合は Playwright 用ブラウザも別途必要です（後述）。

---

## 2. リポジトリ取得

```bash
git clone <repository-url> next-app-shop
cd next-app-shop
```

---

## 3. 依存関係のインストール

```bash
npm install
```

`postinstall` に `prisma generate` が登録されているため、Prisma Client もここで自動生成されます。

---

## 4. 環境変数の設定

`.env.example` を `.env` にコピーし、必要な値を埋めます。

```bash
cp .env.example .env
```

ローカル開発で最低限必要な変数は以下です。それ以外は使う機能に応じて設定してください。

| 変数                    | ローカル既定値                         | 用途                          |
| ----------------------- | -------------------------------------- | ----------------------------- |
| `DATABASE_URL`          | `postgresql://app:app@localhost:54338/app?schema=public` | PostgreSQL 接続文字列 |
| `NEXTAUTH_SECRET`       | `openssl rand -base64 48` で生成       | セッション暗号化キー（32文字以上必須） |
| `NEXTAUTH_URL`          | `http://localhost:3000`                | 認証コールバック先            |
| `NEXT_PUBLIC_APP_URL`   | `http://localhost:3000`                | クライアントから参照する URL  |
| `R2_ACCESS_KEY_ID`      | `minioadmin`                           | MinIO 認証情報                |
| `R2_SECRET_ACCESS_KEY`  | `minioadmin`                           | MinIO 認証情報                |
| `R2_BUCKET_NAME`        | `next-app-shop`                        | バケット名                    |
| `R2_ENDPOINT`           | `http://localhost:9000`                | MinIO S3 API エンドポイント   |
| `R2_PUBLIC_URL`         | `http://localhost:9000/next-app-shop`  | 画像の公開ベース URL          |

`NEXTAUTH_SECRET` の生成例：

```bash
openssl rand -base64 48
```

OAuth（Google / GitHub）・SMTP・Stripe は機能を使うときのみ設定してください。  
各オプション機能のキーはすべてセットするか、すべて未設定にしてください（片欠けは起動時にエラーになります）。

---

## 5. インフラ起動（PostgreSQL + MinIO）

Docker Desktop が起動している状態で実行します。

```bash
docker compose up -d
```

初回はイメージ pull で 1〜2 分かかります。起動状態を確認するには：

```bash
docker compose ps
```

`STATUS` 列がすべて `Up (healthy)` になれば OK です。

### 起動するサービス

| サービス     | ポート          | 用途                                |
| ------------ | --------------- | ----------------------------------- |
| `db`         | `54338`         | PostgreSQL                          |
| `minio`      | `9000`          | S3 互換 API（画像アップロード先）   |
| `minio`      | `9001`          | MinIO Web コンソール                |
| `minio-init` | —               | バケット `next-app-shop` を自動作成 |

MinIO Web コンソール（`http://localhost:9001`）には `minioadmin` / `minioadmin` でログインできます。

### ライフサイクル操作

| 操作                   | コマンド                | 備考                   |
| ---------------------- | ----------------------- | ---------------------- |
| 停止（データ保持）     | `docker compose stop`   | 次回 `start` で即復帰  |
| 再開                   | `docker compose start`  | —                      |
| 完全停止＋コンテナ削除 | `docker compose down`   | ボリュームは残る       |
| DB・ストレージを完全リセット | `docker compose down -v` | ⚠ 全データ消失    |

---

## 6. データベース初期化

```bash
# マイグレーション適用（初回 / スキーマ変更時）
npm run db:migrate:dev

# シードデータ投入（開発用ユーザー・商品・レビュー等）
npm run db:seed
```

### シードコマンド一覧

| コマンド               | 内容                                                             |
| ---------------------- | ---------------------------------------------------------------- |
| `npm run db:seed`      | `NODE_ENV` で自動判定（`development` → dev、それ以外 → prod）   |
| `npm run db:seed:dev`  | 開発用データを明示的に投入（ユーザー・商品・レビュー等）         |
| `npm run db:seed:prod` | 本番用マスタデータのみ投入（会員ランク・クーポン等）             |

シードはすべて upsert / 存在チェックで冪等なため、複数回実行しても重複しません。

### 開発用ログイン情報

シード後すぐにブラウザで動作確認できます。

| ユーザー     | メールアドレス       | パスワード    | ロール | ポイント             |
| ------------ | -------------------- | ------------- | ------ | -------------------- |
| Alice Tanaka | `alice@example.com`  | `password123` | 一般   | 1,500pt（シルバー）  |
| Bob Suzuki   | `bob@example.com`    | `password123` | 一般   | 350pt（ブロンズ）    |

#### 投入済みテストデータ

- **商品**: 6点（エレクトロニクス×2、アパレル×2、本・雑誌×2）
- **レビュー**: 各ユーザーが3件ずつ投稿済み
- **注文**: Alice → 配達済み（¥40,800）、Bob → 発送済み（¥12,400）
- **カート**: Alice → TypeScript本、Bob → ヘッドフォン
- **ウィッシュリスト**: 各ユーザー2件登録済み

### DB の確認・操作

GUI で中身を見たい場合：

```bash
npx prisma studio   # http://localhost:5555
```

CLI で直接 psql に入りたい場合：

```bash
docker compose exec db psql -U app -d app
```

---

## 7. 開発サーバー起動

```bash
npm run dev
```

`http://localhost:3000` でアプリにアクセスできます。

---

## 8. テスト実行

| コマンド                  | 対象                                  |
| ------------------------- | ------------------------------------- |
| `npm test`                | Vitest を watch モードで起動          |
| `npm run test:run`        | Vitest を一回だけ実行（CI 想定）      |
| `npm run test:coverage`   | Vitest + カバレッジ                   |
| `npm run test:e2e`        | Playwright で E2E（`tests/e2e/**`）   |

E2E を初めて実行するときは Playwright ブラウザのインストールが必要です。

```bash
npx playwright install --with-deps
```

`playwright.config.ts` の `webServer` 設定により `npm run dev` が自動で起動します。既に dev server が動いている場合はそのまま再利用されます。

---

## 9. 静的解析・整形

```bash
npm run lint           # ESLint
npm run format         # Prettier 書式整形
npm run format:check   # 整形差分の確認のみ
```

---

## 10. プロダクションビルドのローカル確認

```bash
npm run build
npm start              # http://localhost:3000 で本番ビルドを起動
npm run analyze        # Bundle Analyzer（ANALYZE=true で build）
```

---

## 11. Docker でのローカル動作確認（任意）

```bash
docker build -t next-app-shop .
docker run --rm -p 3000:3000 \
  --env-file .env \
  next-app-shop
```

`Dockerfile` の HEALTHCHECK が `/api/health` を叩くため、起動後 15 秒程度で healthy 判定になります。

---

## トラブルシューティング

| 症状 | 原因 | 対処 |
| ---- | ---- | ---- |
| `prisma generate` で失敗 | Prisma engine が OpenSSL に依存 | `node_modules` を削除して `npm install` を再実行。Linux 環境では `libssl` 系パッケージが必要 |
| `P1001: Can't reach database server` | コンテナが未起動 / healthy でない | `docker compose up -d` 後、`docker compose ps` で `Up (healthy)` になるまで待つ |
| `port is already allocated` | ホスト側ポートが競合 | `docker compose down` 後、競合プロセスを停止 |
| マイグレーションが破綻 | dev 環境での典型的な状態破損 | 下記のリセット手順を実行 |
| 画像アップロードが 503 | R2 環境変数が未設定 | `.env` の `R2_*` 変数をすべて設定し dev server を再起動 |
| NextAuth 関連の 500 | `NEXTAUTH_SECRET` / `NEXTAUTH_URL` が未設定 | `.env` を確認して dev server を再起動 |
| Vitest が E2E テストでエラー | Playwright の `test.describe` を Vitest が拾っている | `vitest.config.ts` の `exclude` に `tests/e2e/**` が含まれているか確認 |
| Playwright が `webServer` でタイムアウト | dev server が起動しない | `npm run dev` 単体で起動できるか確認し、`http://localhost:3000` が開ける状態にしてから再実行 |

### インフラのリセット手順

```bash
docker compose down -v       # コンテナとボリュームを完全削除
docker compose up -d         # 再起動（MinIO バケットも自動再作成）
npm run db:migrate:dev       # マイグレーション再適用
npm run db:seed:dev          # シードデータ再投入
```

### 複数プロジェクトを同時に起動する場合

`docker-compose.yml` の `name:` フィールドが各プロジェクトで異なるため、コンテナは独立して並走できます。ホスト側ポートも各プロジェクトで固有割当なので衝突しません。

使わないプロジェクトは `docker compose stop` しておくとメモリ消費を抑えられます。

```bash
# 起動中の next-app-* DB コンテナ一覧
docker ps --filter "name=next-app-" --format "table {{.Names}}\t{{.Ports}}\t{{.Status}}"
```
