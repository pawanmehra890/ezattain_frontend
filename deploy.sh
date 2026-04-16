#!/bin/bash
set -e

FE_DIR="/www/wwwroot/ezattain.com/ezattain_frontend"   # adjust to your server path
APP_NAME="shelterly-fe"

echo "=== [FE] Deploying ==="
cd $FE_DIR

echo "--- Installing dependencies ---"
npm ci

echo "--- Clearing Next.js cache ---"
rm -rf .next

echo "--- Building (ensure NEXT_PUBLIC_API_BASE_URL is set in .env.production) ---"
npm run build

echo "--- Reloading PM2 (zero downtime) ---"
if pm2 describe $APP_NAME > /dev/null 2>&1; then
  pm2 reload ecosystem.config.js --env production --update-env
else
  pm2 start ecosystem.config.js --env production
fi

pm2 save
echo "=== [FE] Done ==="
