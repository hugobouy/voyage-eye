#!/bin/sh
# Installs or removes the macOS background job that saves the timetables every day.
# It runs at login and at 09:05, 13:05 and 19:05; feeds already fetched that day are skipped.
# If the Mac sleeps at one of those times, launchd runs the job when it wakes.
# Usage: scripts/daily-snapshot.sh install | uninstall | status
set -eu

label=local.voyage-eye.snapshot
plist="$HOME/Library/LaunchAgents/$label.plist"
domain="gui/$(id -u)"
root=$(cd "$(dirname "$0")/.." && pwd)
log="$root/data/snapshots/job.log"

case "${1:-}" in
install)
  node=$(command -v node) || { echo "node not found" >&2; exit 1; }
  mkdir -p "$(dirname "$plist")" "$(dirname "$log")"
  # plutil escapes the paths correctly, whatever characters they contain.
  plutil -create xml1 "$plist"
  plutil -insert Label -string "$label" "$plist"
  plutil -insert ProgramArguments -array "$plist"
  for arg in "$node" "$root/scripts/snapshot.mjs" --missing; do
    plutil -insert ProgramArguments -string "$arg" -append "$plist"
  done
  plutil -insert RunAtLoad -bool true "$plist"
  plutil -insert StartCalendarInterval -json \
    '[{"Hour":9,"Minute":5},{"Hour":13,"Minute":5},{"Hour":19,"Minute":5}]' "$plist"
  plutil -insert StandardOutPath -string "$log" "$plist"
  plutil -insert StandardErrorPath -string "$log" "$plist"
  launchctl bootout "$domain/$label" 2>/dev/null || true
  launchctl bootstrap "$domain" "$plist"
  echo "Installed. Log: $log"
  ;;
uninstall)
  launchctl bootout "$domain/$label" 2>/dev/null || true
  rm -f "$plist"
  echo "Removed. Saved timetables are kept."
  ;;
status)
  launchctl print "$domain/$label" | grep -E '^.(state|runs|last exit code) =' || echo "Not installed."
  tail -n 8 "$log"
  ;;
*)
  echo "Usage: $0 install | uninstall | status" >&2
  exit 2
  ;;
esac
