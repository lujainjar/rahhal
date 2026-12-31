#!/bin/sh
# Turns taxi-labels.html into taxi-labels.png:  sh tools/cars/labels.sh
d="$(cd "$(dirname "$0")" && (pwd -W 2>/dev/null || pwd))"; t="$(mktemp -d)"
"${CHROME:-/c/Program Files/Google/Chrome/Application/chrome.exe}" --headless=new --user-data-dir="$t" --no-first-run --hide-scrollbars --force-device-scale-factor=1 --window-size=2048,640 --virtual-time-budget=3000 --screenshot="$d/taxi-labels.png" "file:///$d/taxi-labels.html"
