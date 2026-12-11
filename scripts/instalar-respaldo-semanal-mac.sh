#!/bin/bash
# Deja programado en la Mac el respaldo semanal de la base de Supabase (domingo 22:00; si la Mac estaba dormida, corre al despertar).
# Te pide UNA vez la clave de servicio de Supabase (no se ve al pegar) y la guarda en el Llavero de macOS.
# Antes hay que copiar a ~/.zancada-backup/backup-public.pem la clave PÚBLICA del PC (C:\Users\<vos>\.zancada-backup\backup-public.pem); sola no sirve para leer nada.
set -e
REPO="$(cd "$(dirname "$0")/.." && pwd)"
CONF="$HOME/.zancada-backup"
SCRIPT="$REPO/scripts/respaldo-semanal.sh"
PLIST="$HOME/Library/LaunchAgents/org.zancada.respaldo-semanal.plist"
mkdir -p "$CONF" "$HOME/Backups/zancada" "$HOME/Library/LaunchAgents"; chmod 700 "$CONF"
command -v node >/dev/null || { echo "No encuentro node. Instalalo con brew install node."; exit 1; }
[ -f "$CONF/backup-public.pem" ] || { echo "Falta $CONF/backup-public.pem (cópialo desde el PC: C:\\Users\\<vos>\\.zancada-backup\\backup-public.pem)."; exit 1; }
chmod +x "$SCRIPT"

echo "Pegá la clave de servicio de Supabase (Project Settings > API Keys > service_role > Reveal). No se ve al pegar."
security add-generic-password -U -s zancada-supabase-service-key -a "$USER" -w

cat > "$PLIST" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>org.zancada.respaldo-semanal</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$SCRIPT</string></array>
  <key>StartCalendarInterval</key><dict><key>Weekday</key><integer>0</integer><key>Hour</key><integer>22</integer><key>Minute</key><integer>0</integer></dict>
  <key>StandardErrorPath</key><string>$HOME/Backups/zancada/launchd-error.log</string>
</dict></plist>
EOF
launchctl bootout "gui/$(id -u)/org.zancada.respaldo-semanal" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$PLIST"
echo "Programado: todos los domingos a las 22:00. Para probar ahora:  bash $SCRIPT && tail -3 ~/Backups/zancada/respaldo.log"
