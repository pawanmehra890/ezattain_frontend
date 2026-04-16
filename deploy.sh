#!/bin/bash
set -e

FE_DIR="/www/wwwroot/ezattain.com/ezattain_frontend"
APP_NAME="shelterly-fe"

echo "=== [FE] Deploying ==="
cd $FE_DIR

echo "--- Pulling latest code ---"
git pull

echo "--- Installing dependencies ---"
npm ci

echo "--- Clearing Next.js cache ---"
rm -rf .next

echo "--- Building ---"
npm run build

echo "--- Reloading PM2 (zero downtime) ---"
if pm2 describe $APP_NAME > /dev/null 2>&1; then
  pm2 reload ecosystem.config.js --env production --update-env
else
  pm2 start ecosystem.config.js --env production
fi

pm2 save
echo "=== [FE] Done ==="
