# Cyclops Portfolio OS

A polished multi-wallet crypto portfolio tracker built with Next.js, Prisma, and Postgres.

## Stack

- Next.js 16
- Prisma
- Postgres
- Tailwind CSS
- Recharts
- viem
- Solana web3.js

## Features

- Live dashboard
- Wallet management
- EVM + Solana sync
- Daily snapshots
- Allocation charts
- Vercel-ready deployment

## Local setup

This app is now set up for **local-first use** with SQLite.

1. Install deps:

```bash
npm install
```

2. Start it:

### Windows PowerShell
```powershell
npm run local
```

or:
```powershell
.\run-local.ps1
```

or:
```powershell
.\run-local.bat
```

### macOS / Linux
```bash
./run-local.sh
```

Then open `http://localhost:3000`

## Vercel deploy

Recommended DB: **Neon Postgres**

### 1. Create a Postgres DB
Use Neon or Supabase and copy the connection string into:
- `DATABASE_URL`

### 2. Push to GitHub

```bash
git init
git add .
git commit -m "Initial portfolio tracker"
git branch -M main
git remote add origin <your-repo-url>
git push -u origin main
```

### 3. Import into Vercel
- Go to Vercel
- New Project
- Import the repo

### 4. Add environment variables in Vercel
- `DATABASE_URL`
- `ETHEREUM_RPC_URL`
- `BASE_RPC_URL`
- `SOLANA_RPC_URL`

### 5. Set build command if needed
Default should work, but Prisma client must exist at build time. If needed use:

```bash
npx prisma generate && next build
```

### 6. Deploy

## Production notes

- Vercel does **not** suit local SQLite persistence well, so this app uses Postgres for deployment.
- For automated snapshots, trigger `POST /api/sync` or `POST /api/snapshots` on a schedule.
- Manual/CEX balance support can be extended further.
