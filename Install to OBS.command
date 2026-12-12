#!/bin/zsh
set -euo pipefail

SCRIPT_DIR="${0:A:h}"
PORT="$(ruby "$SCRIPT_DIR/tools/server_config.rb")"
export OBS_BIBLE_PORT="$PORT"
DEST="$HOME/Library/Application Support/obs-studio/obs-bible-plugin"

mkdir -p "$DEST"
ditto "$SCRIPT_DIR/obs-bible-plugin-browser" "$DEST/obs-bible-plugin-browser"
ditto "$SCRIPT_DIR/obs-bible-plugin-dock" "$DEST/obs-bible-plugin-dock"
ditto "$SCRIPT_DIR/obs-bible-search" "$DEST/obs-bible-search"
ditto "$SCRIPT_DIR/tools" "$DEST/tools"
cp "$SCRIPT_DIR/Start OBS Bible Server.command" "$DEST/Start OBS Bible Server.command"
chmod +x "$DEST/Start OBS Bible Server.command" "$DEST/tools/"*.rb

if ruby "$DEST/tools/install_server_launch_agent.rb" "$DEST"; then
	SERVER_STATUS="The local Bible server is running automatically."
else
	SERVER_STATUS="The local Bible server did not auto-start. Double-click Start OBS Bible Server.command before using OBS."
fi

echo "Installed OBS Bible Plugin for macOS to:"
echo "$DEST"
echo
ruby "$SCRIPT_DIR/tools/print_urls.rb" "$DEST"
echo
echo "$SERVER_STATUS"
echo "If the OBS source ever stops responding, double-click:"
echo "$DEST/Start OBS Bible Server.command"
echo
echo "Use the 127.0.0.1 URLs above in OBS."
echo
if ruby "$DEST/tools/server_config.rb" --check; then
  echo "Opening the Bible Dock now..."
  open "http://127.0.0.1:${PORT}/obs-bible-plugin-dock/index.html"
fi
