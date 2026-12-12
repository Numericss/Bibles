#!/usr/bin/env bash
# Installs the OBS Bible plugin on Ubuntu. Run as your normal user, not with sudo.
set -euo pipefail

if [[ $(id -u) -eq 0 ]]; then
  echo "Run this without sudo." >&2
  exit 1
fi

SOURCE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG="${XDG_CONFIG_HOME:-$HOME/.config}"
DEST="$CONFIG/obs-studio/obs-bible-plugin"
UNIT="$CONFIG/systemd/user/obs-bible-server.service"
PORT="${OBS_BIBLE_PORT:-8765}"
SERVER="$DEST/tools/linux/obs_bible_server.py"

mkdir -p "$DEST" "$(dirname "$UNIT")"
for folder in obs-bible-plugin-dock obs-bible-plugin-browser obs-bible-search tools; do
  mkdir -p "$DEST/$folder"
  cp -R "$SOURCE/$folder/." "$DEST/$folder/"
done

# "%" is special in systemd unit files.
cat > "$UNIT" <<UNIT_FILE
[Unit]
Description=OBS Bible local server

[Service]
ExecStart=/usr/bin/python3 "${SERVER//%/%%}" --port "$PORT"
Restart=on-failure
RestartSec=2

[Install]
WantedBy=default.target
UNIT_FILE

systemctl --user daemon-reload
systemctl --user enable obs-bible-server.service
systemctl --user restart obs-bible-server.service

ready=false
for _ in {1..20}; do
  if python3 "$SERVER" --check --port "$PORT"; then ready=true; break; fi
  sleep 0.5
done
if [[ $ready != true ]]; then
  echo "The Bible server did not start on port $PORT. See: journalctl --user -u obs-bible-server" >&2
  exit 1
fi

cat <<DONE
Installed to $DEST

In OBS, add these (leave "Local file" unchecked):
  Dock:           http://127.0.0.1:$PORT/obs-bible-search/index.html
  Browser source: http://127.0.0.1:$PORT/obs-bible-search/overlay.html

Or the original dock and overlay:
  Dock:           http://127.0.0.1:$PORT/obs-bible-plugin-dock/index.html
  Browser source: http://127.0.0.1:$PORT/obs-bible-plugin-browser/index.html
DONE
