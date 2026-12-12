#!/usr/bin/env bash
set -euo pipefail

CONFIG="${XDG_CONFIG_HOME:-$HOME/.config}"
systemctl --user disable --now obs-bible-server.service 2>/dev/null || true
rm -f "$CONFIG/systemd/user/obs-bible-server.service"
systemctl --user daemon-reload
rm -rf "$CONFIG/obs-studio/obs-bible-plugin"
echo "Removed. Also delete the Bible source and dock in OBS."
