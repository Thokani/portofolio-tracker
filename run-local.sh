#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
npx prisma generate >/dev/null
npm run dev
