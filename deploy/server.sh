#!/usr/bin/env bash
set -euo pipefail

if [ ! -f .env ]; then
  echo "DJANGO_SECRET_KEY=$(openssl rand -hex 32)" > .env
  chmod 600 .env
fi

docker compose up -d --build --remove-orphans
docker image prune -f

if [ ! -f /etc/nginx/sites-available/raqeeb ]; then
  cp deploy/nginx.conf /etc/nginx/sites-available/raqeeb
  ln -s /etc/nginx/sites-available/raqeeb /etc/nginx/sites-enabled/raqeeb
  nginx -t
  systemctl reload nginx
  certbot --nginx -d raqeeb.m-elhabib.dev --redirect
fi
