#!/bin/sh
set -e

echo "Applying Prisma schema to database..."
npx prisma db push
npx prisma generate

echo "Starting application..."
exec "$@"
