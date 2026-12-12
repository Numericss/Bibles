#!/bin/zsh
# Removes the local Bible server and the installed plugin files.
set -euo pipefail

LABEL="com.numericss.obs-bible-server"
launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
rm -f "$HOME/Library/LaunchAgents/$LABEL.plist"
rm -rf "$HOME/Library/Application Support/obs-studio/obs-bible-plugin"
echo "Removed. Also delete the Bible source and dock in OBS."
