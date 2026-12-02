#!/usr/bin/env bash
# Retrying, time-boxed Playwright Chromium install for CI; see action.yml.
#
#   install.sh browser   download the Chromium build Playwright launches
#   install.sh deps      install the apt packages the job needs
#
# Environment: FONTS ("true" installs the extra fonts, cached as .deb files
# in ~/.cache/playwright-font-debs), LOG_FILE (optional file the output is
# appended to).
#
# Each attempt is capped and retried once, so a network outage costs a few
# minutes and ends in an error that names the cause, instead of apt waiting
# on DNS until the job times out. The font packages are installed from
# DEB_DIR when it has them, so once cached they need no network at all.
set -uo pipefail

MODE="${1:-}"
FONTS="${FONTS:-false}"
LOG_FILE="${LOG_FILE:-}"
ATTEMPTS=2
ATTEMPT_SECONDS=120
BACKOFF_SECONDS=20
# apt-get update alone took over two minutes while a mirror was unreachable
DEPS_ATTEMPT_SECONDS=180
# matches the path the action caches; only the font jobs use it
DEB_DIR=""
if [ "$FONTS" = "true" ]; then
  DEB_DIR="$HOME/.cache/playwright-font-debs"
fi
# the binary itself rather than `yarn playwright`, so `timeout` stops the
# install and not only a yarn wrapper around it
PLAYWRIGHT="node_modules/.bin/playwright"

log() {
  if [ -n "$LOG_FILE" ]; then
    tee -a "$LOG_FILE"
  else
    cat
  fi
}

# retry DESCRIPTION COMMAND...: up to ATTEMPTS tries, each capped at
# ATTEMPT_SECONDS; returns the last exit status (124 means it timed out)
retry() {
  local what="$1"
  shift
  local attempt=1
  local status
  while true; do
    echo "::group::$what (attempt $attempt of $ATTEMPTS)"
    timeout --kill-after=10 "$ATTEMPT_SECONDS" "$@" 2>&1 | log
    status=${PIPESTATUS[0]}
    echo "::endgroup::"
    if [ "$status" -eq 0 ]; then
      return 0
    fi
    if [ "$status" -eq 124 ]; then
      echo "$what timed out after ${ATTEMPT_SECONDS}s" | log
    else
      echo "$what exited with status $status" | log
    fi
    if [ "$attempt" -ge "$ATTEMPTS" ]; then
      return "$status"
    fi
    attempt=$((attempt + 1))
    sleep "$BACKOFF_SECONDS"
  done
}

# apt's defaults wait about 20 seconds per mirror lookup and retry each file
# on several mirrors; cap that so the retry above decides the total cost
apt_fail_fast() {
  printf '%s\n' \
    'Acquire::Retries "1";' \
    'Acquire::http::Timeout "20";' \
    'Acquire::https::Timeout "20";' |
    sudo tee /etc/apt/apt.conf.d/80-ci-fail-fast >/dev/null
}

can_launch() {
  timeout 60 node -e "require('playwright').chromium.launch().then((b) => b.close()).then(() => process.exit(0), (e) => { console.error(e.message); process.exit(1); });"
}

# the runner image points apt at a mirror list whose first entry is Azure's
# Ubuntu mirror; when that name stops resolving, go to the Ubuntu archive
# directly instead
use_direct_mirror() {
  echo "Switching apt from the runner's mirror list to archive.ubuntu.com" | log
  sudo find /etc/apt -name '*.sources' -o -name '*.list' |
    xargs -r sudo sed -i 's#mirror+file:/etc/apt/apt-mirrors.txt#http://archive.ubuntu.com/ubuntu/#g'
}

# .deb files saved from an earlier successful install (the action caches
# DEB_DIR per runner image and Playwright version), so a mirror outage does
# not stop the jobs that need the fonts.
#
# The cache key cannot see a runner image update or an Ubuntu security
# update, so a cache saved on one runner can hold library versions another
# runner already has, is missing, or has older (libasound2t64 and
# libasound2-data, whose versions Break each other's older ones). So the
# cached set is installed with apt, which orders the unpacking by
# Depends/Breaks and checks the whole set before changing anything, and
# never with dpkg -i, which unpacked a library without its -data package
# and left it half-installed for the apt fallback to fail on. Only the
# newest file per package is used, and only where it is newer than what
# the runner has, so the cache never downgrades the image.
cached_debs_needed() {
  local deb fields pkg arch ver have key
  declare -A best_ver=()
  declare -A best_deb=()
  for deb in "$DEB_DIR"/*.deb; do
    fields=$(dpkg-deb -f "$deb" Package Architecture Version 2>/dev/null) ||
      continue
    pkg=$(printf '%s\n' "$fields" | sed -n 's/^Package: //p')
    arch=$(printf '%s\n' "$fields" | sed -n 's/^Architecture: //p')
    ver=$(printf '%s\n' "$fields" | sed -n 's/^Version: //p')
    [ -n "$pkg" ] && [ -n "$ver" ] || continue
    key="$pkg:$arch"
    if [ -z "${best_ver[$key]:-}" ] ||
      dpkg --compare-versions "$ver" gt "${best_ver[$key]}"; then
      best_ver[$key]="$ver"
      best_deb[$key]="$deb"
    fi
  done
  for key in "${!best_deb[@]}"; do
    pkg="${key%%:*}"
    arch="${key#*:}"
    if [ "$arch" = "all" ]; then
      have=$(dpkg-query -W -f='${db:Status-Status} ${Version}\n' "$pkg" 2>/dev/null |
        awk '$1 == "installed" { print $2; exit }')
    else
      have=$(dpkg-query -W -f='${db:Status-Status} ${Version}\n' "$pkg:$arch" 2>/dev/null |
        awk '$1 == "installed" { print $2; exit }')
    fi
    if [ -n "$have" ] && dpkg --compare-versions "$have" ge "${best_ver[$key]}"; then
      continue
    fi
    printf '%s\n' "${best_deb[$key]}"
  done
}

install_cached_debs() {
  [ -n "$DEB_DIR" ] || return 1
  compgen -G "$DEB_DIR/*.deb" >/dev/null || return 1
  local needed=()
  mapfile -t needed < <(cached_debs_needed)
  echo "::group::Install cached system packages"
  local status=0
  if [ "${#needed[@]}" -eq 0 ]; then
    echo "The runner already has every cached package at that version or newer" | log
  else
    echo "Installing ${#needed[@]} cached packages the runner is missing or has older" | log
    # the files are local; a dependency the set lacks would come from
    # the mirror, capped by apt_fail_fast
    apt_fail_fast
    sudo apt-get install -y --no-install-recommends "${needed[@]}" 2>&1 | log
    status=${PIPESTATUS[0]}
  fi
  echo "::endgroup::"
  if [ "$status" -ne 0 ]; then
    echo "The cached packages do not fit this runner image; installing through apt instead" | log
    return 1
  fi
  can_launch 2>&1 | log
}

save_debs() {
  [ -n "$DEB_DIR" ] || return 0
  mkdir -p "$DEB_DIR"
  if compgen -G "/var/cache/apt/archives/*.deb" >/dev/null; then
    # a fresh set, not added to a restored one: two versions of a package
    # side by side would both be offered to apt next time
    rm -f "$DEB_DIR"/*.deb
    cp /var/cache/apt/archives/*.deb "$DEB_DIR"/
    echo "Saved $(find "$DEB_DIR" -name '*.deb' | wc -l) packages for later runs" | log
  fi
}

install_packages() {
  if install_cached_debs; then
    echo "Installed the system packages from the cache; apt not needed" | log
    return 0
  fi
  apt_fail_fast
  ATTEMPT_SECONDS=$DEPS_ATTEMPT_SECONDS
  if ATTEMPTS=1 retry "Install Chromium system packages" "$PLAYWRIGHT" install-deps chromium; then
    save_debs
    return 0
  fi
  sleep "$BACKOFF_SECONDS"
  use_direct_mirror
  if ATTEMPTS=1 retry "Install Chromium system packages from archive.ubuntu.com" "$PLAYWRIGHT" install-deps chromium; then
    save_debs
    return 0
  fi
  echo "::error title=Playwright system packages::apt could not install the packages Chromium needs, from the runner's mirrors or from archive.ubuntu.com. If the log shows \"Temporary failure resolving\", the runner's network is the problem: re-run the job once it clears. If it shows \"unmet dependencies\" or a dpkg error, the packages do not fit this runner image and a re-run will not help: see .github/actions/setup-playwright/install.sh."
  exit 1
}

case "$MODE" in
  browser)
    # a hung earlier attempt can leave this lock behind, and the next
    # install then waits on it without saying so ($HOME expands in the
    # inner shell on purpose)
    # shellcheck disable=SC2016
    if ! retry "Download Chromium" bash -c 'rm -rf "$HOME/.cache/ms-playwright/__dirlock" && exec "$0" install chromium' "$PLAYWRIGHT"; then
      echo "::error title=Playwright browser download::Chromium could not be downloaded from the Playwright CDN; see the log above. Re-run the job if it was a network problem."
      exit 1
    fi
    ;;
  deps)
    if [ "$FONTS" = "true" ]; then
      install_packages
    elif can_launch 2>&1 | log; then
      echo "Chromium launches with the runner image's libraries; no apt packages needed" | log
    else
      echo "::warning title=Playwright system packages::Chromium did not launch with the runner image's libraries, so installing them through apt"
      install_packages
    fi
    ;;
  *)
    echo "usage: install.sh browser|deps" >&2
    exit 2
    ;;
esac
