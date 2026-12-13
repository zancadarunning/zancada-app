#!/bin/bash
# Respaldo de la base de Supabase en la Mac (reemplazó al script de PowerShell que se usaba en Windows). Lo corre launchd (ver scripts/instalar-respaldo-semanal-mac.sh).
# Lee la clave de servicio del Llavero de macOS (nunca en texto plano), corre scripts/backup-supabase.js, CIFRA el resultado con la clave pública
# (scripts/backup-cifrado.js), borra la copia en claro, conserva los últimos 12 y borra todo lo que tenga más de 90 días (dejando siempre los 2 más nuevos).
# Registro en ~/Backups/zancada/respaldo.log. Los respaldos quedan fuera de OneDrive y del repo.
set -u
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin"
REPO="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$HOME/Backups/zancada"
CONF="$HOME/.zancada-backup"
PUB="$CONF/backup-public.pem"
EXTRA_FILE="$CONF/destino-extra.txt"
mkdir -p "$DEST"
LOG="$DEST/respaldo.log"
log() { echo "$(date '+%Y-%m-%d %H:%M:%S')  $1" >> "$LOG"; }

CARPETA=""
cleanup() { unset SUPABASE_SERVICE_KEY; [ -n "$CARPETA" ] && [ -d "$CARPETA" ] && rm -rf "$CARPETA"; }
trap cleanup EXIT
fail() { log "ERROR: $1"; exit 1; }

# Borra por antigüedad (más de 90 días, por la fecha del nombre supabase-AAAA-MM-DD.zbk), dejando siempre los 2 más nuevos.
remove_old() {
  local dir="$1" limite f base fecha
  limite="$(date -v-90d +%Y-%m-%d)"
  ls -1 "$dir"/supabase-*.zbk 2>/dev/null | sort -r | tail -n +3 | while read -r f; do
    base="$(basename "$f" .zbk)"; fecha="${base#supabase-}"
    if [[ "$fecha" < "$limite" ]]; then rm -f "$f"; log "borrado por antigüedad (más de 90 días): $(basename "$f")"; fi
  done
}
keep_12() { ls -1 "$1"/supabase-*.zbk 2>/dev/null | sort -r | tail -n +13 | while read -r f; do rm -f "$f"; log "borrado el respaldo viejo $(basename "$f")"; done; }

[ -f "$PUB" ] || fail "Falta la clave pública de cifrado ($PUB). No se hizo ningún respaldo."
KEY="$(security find-generic-password -s zancada-supabase-service-key -a "$USER" -w 2>/dev/null)" || fail "Falta la clave de servicio en el Llavero. Corré scripts/instalar-respaldo-semanal-mac.sh de nuevo."
export SUPABASE_SERVICE_KEY="$KEY"; unset KEY
export SUPABASE_URL="https://smcicgaraqlvalxvdriz.supabase.co"

CARPETA="$DEST/supabase-$(date +%Y-%m-%d)"
node "$REPO/scripts/backup-supabase.js" "$CARPETA" >> "$LOG" 2>&1 || fail "backup-supabase.js terminó con error"
ENC="$CARPETA.zbk"
node "$REPO/scripts/backup-cifrado.js" cifrar "$CARPETA" "$PUB" "$ENC" >> "$LOG" 2>&1
if [ ! -f "$ENC" ] || [ "$(stat -f%z "$ENC")" -lt 200 ]; then rm -f "$ENC"; fail "No se pudo cifrar el respaldo. La copia sin cifrar se borró."; fi
rm -rf "$CARPETA"; CARPETA=""
log "OK (cifrado) -> $ENC"

# segundo destino, si está configurado (una ruta en destino-extra.txt)
if [ -f "$EXTRA_FILE" ]; then
  EXTRA="$(tr -d '\r\n' < "$EXTRA_FILE")"
  if [ -n "$EXTRA" ] && [ -d "$(dirname "$EXTRA")" ]; then
    mkdir -p "$EXTRA" && cp -f "$ENC" "$EXTRA/" && keep_12 "$EXTRA" && remove_old "$EXTRA" && log "copia en $EXTRA"
  fi
fi
keep_12 "$DEST"; remove_old "$DEST"
exit 0
