set -eu

mkdir -p /backups
echo "[backup] Перше копіювання через ${BACKUP_INITIAL_DELAY_SECONDS:-60} с, далі кожні ${BACKUP_INTERVAL_SECONDS:-86400} с"
sleep "${BACKUP_INITIAL_DELAY_SECONDS:-60}"

while true; do
  STAMP=$(date +%Y%m%d_%H%M%S)
  FILE="/backups/${PGDATABASE}_${STAMP}.dump"
  echo "[backup] Створення копії ${FILE}"
  if pg_dump --format=custom --file="${FILE}"; then
    echo "[backup] Готово: $(du -h "${FILE}" | cut -f1)"
  else
    echo "[backup] ПОМИЛКА pg_dump" >&2
    rm -f "${FILE}"
  fi
  # Видаляємо копії, старші за строк зберігання
  find /backups -name "${PGDATABASE}_*.dump" -mtime +"${BACKUP_RETENTION_DAYS:-7}" -delete
  sleep "${BACKUP_INTERVAL_SECONDS:-86400}"
done
