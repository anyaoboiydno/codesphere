set -e

echo "[entrypoint] Синхронізація схеми БД (prisma db push)..."
attempt=0
until npx prisma db push --skip-generate; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 15 ]; then
    echo "[entrypoint] Не вдалося застосувати схему БД після 15 спроб" >&2
    exit 1
  fi
  echo "[entrypoint] БД ще не готова, повтор через 3 с ($attempt/15)..."
  sleep 3
done

echo "[entrypoint] Початкове наповнення (seed)..."
node --import tsx prisma/seed.ts

echo "[entrypoint] Запуск API-сервера..."
exec node --import tsx src/index.ts
