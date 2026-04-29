# 代辦事項提醒

Next.js App Router 全端代辦提醒工具，使用 Google OAuth 登入、Auth.js/NextAuth、Prisma 與 PostgreSQL。

## 設定

1. 複製 `.env.example` 為 `.env`。
2. 填入 `DATABASE_URL`、`AUTH_SECRET`、`AUTH_GOOGLE_ID`、`AUTH_GOOGLE_SECRET`。
3. Google OAuth callback URL 設為 `http://localhost:3000/api/auth/callback/google`。
4. 執行資料庫 migration：

```powershell
npx.cmd prisma migrate dev --name init
```

## 開發

```powershell
npm.cmd run dev -- --port 3000
```

開啟 `http://localhost:3000`。

## 驗證

```powershell
npx.cmd prisma generate
npx.cmd tsc --noEmit
npm.cmd run build
```
