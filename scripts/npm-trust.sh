#!/usr/bin/env bash
# Copyright 2026 The Pennsylvania State University
# @license Apache-2.0, see LICENSE for full text.
#
# Adds an npm trusted publisher (GitHub Actions, workflow publish.yml,
# environment "release") to every public @haxtheweb package, so each repo's
# publish workflow can publish it without an npm token (haxtheweb/issues#3543).
#
#   bash scripts/npm-trust.sh --dry-run   show what it would do; change nothing
#   bash scripts/npm-trust.sh             add the missing trusted publishers
#   bash scripts/npm-trust.sh --batch 50  packages per two-factor window (default 75)
#
# Run it from a webcomponents checkout, logged in to npm (`npm login`) as an
# owner of the packages, with two-factor turned on for the account and npm
# 11.15.0 or later. The first `npm trust` call of each batch asks for a
# one-time password; npm's page then offers to skip two-factor for the next
# 5 minutes, which covers about 75 packages at the 2 second spacing used here.
# Before each later batch the script waits for Enter, so you can approve the
# next window.
#
# Safe to re-run: packages that already trust this repo's publish.yml are
# skipped. Packages that are not on npm yet are listed and skipped: a trusted
# publisher can only be added to a package that exists, so publish those once
# by hand first.
#
# Trust settings only take effect at publish time and npm does not check them
# when they are saved. A trusted publisher that has not been used to publish
# within 2 days expires, so run this on the day of the first CI release.
set -uo pipefail

DRY_RUN=0
BATCH=75
WORKFLOW=publish.yml
ENVIRONMENT=release
while [ $# -gt 0 ]; do
  case "$1" in
    --dry-run) DRY_RUN=1 ;;
    --batch) BATCH="$2"; shift ;;
    -h|--help) sed -n '2,29p' "$0"; exit 0 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
  shift
done

ROOT="$(cd "$(dirname "$0")/.." && pwd)"

# npm 11.15.0 or later is needed for `npm trust`
NPM_VERSION="$(npm --version)"
if ! node -e 'const [a,b]=process.argv[1].split(".").map(Number);process.exit(a>11||(a===11&&b>=15)?0:1)' "$NPM_VERSION"; then
  echo "npm $NPM_VERSION is too old for npm trust; install 11.15.0 or later: npm install -g npm@11" >&2
  exit 1
fi
if [ "$DRY_RUN" -eq 0 ] && ! npm whoami >/dev/null 2>&1; then
  echo "not logged in to npm; run npm login first" >&2
  exit 1
fi

# "package repo" pairs: every public package in elements/* and tools/*, then
# the repos that publish a single package
LIST="$(mktemp)"
trap 'rm -f "$LIST"' EXIT
node -e '
  const fs = require("fs"), path = require("path");
  const root = process.argv[1];
  for (const dir of ["elements", "tools"]) {
    const base = path.join(root, dir);
    if (!fs.existsSync(base)) continue;
    for (const name of fs.readdirSync(base).sort()) {
      const file = path.join(base, name, "package.json");
      if (!fs.existsSync(file)) continue;
      const pkg = JSON.parse(fs.readFileSync(file, "utf8"));
      if (!pkg.private && pkg.name) console.log(pkg.name + " haxtheweb/webcomponents");
    }
  }
' "$ROOT" > "$LIST"
cat >> "$LIST" <<'PKGS'
@haxtheweb/haxcms-nodejs haxtheweb/haxcms-nodejs
@haxtheweb/create haxtheweb/create
@haxtheweb/haxcms-browser haxtheweb/haxcms-browser
@haxtheweb/json-outline-schema-spec haxtheweb/json-outline-schema
@haxtheweb/hax-schema haxtheweb/hax-schema
@haxtheweb/hax-element-schema haxtheweb/hax-element-schema
@haxtheweb/merlin-schema haxtheweb/merlin-schema
@haxtheweb/appstore-spec haxtheweb/appstore-spec
@haxtheweb/kit-schema haxtheweb/kit-schema
@haxtheweb/waypoint-schema haxtheweb/waypoint-schema
PKGS

TOTAL=$(wc -l < "$LIST" | tr -d ' ')
echo "npm-trust: $TOTAL packages, workflow $WORKFLOW, environment $ENVIRONMENT$([ "$DRY_RUN" -eq 1 ] && echo ', dry run')"

added=0; skipped=0; missing=(); failed=(); in_batch=0
while read -r PKG REPO <&3; do
  [ -n "$PKG" ] || continue
  if ! npm view "$PKG" name </dev/null >/dev/null 2>&1; then
    missing+=("$PKG"); continue
  fi
  # already trusted for this repo and workflow?
  if npm trust list "$PKG" --json 2>/dev/null | node -e '
      let s = ""; process.stdin.on("data", (d) => (s += d)).on("end", () => {
        let list = []; try { list = JSON.parse(s || "[]"); } catch (e) {}
        if (!Array.isArray(list)) list = list.trusts || list.items || Object.values(list);
        const [repo, file] = process.argv.slice(1);
        const hit = list.some((t) => JSON.stringify(t).includes(repo) && JSON.stringify(t).includes(file));
        process.exit(hit ? 0 : 1);
      });' "$REPO" "$WORKFLOW"; then
    skipped=$((skipped + 1)); continue
  fi
  if [ "$DRY_RUN" -eq 1 ]; then
    echo "  would trust $PKG <- $REPO ($WORKFLOW, $ENVIRONMENT)"
    added=$((added + 1)); continue
  fi
  if [ "$in_batch" -ge "$BATCH" ]; then
    read -r -p "Batch of $BATCH done. Press Enter to start the next two-factor window... " _ < /dev/tty
    in_batch=0
  fi
  if npm trust github "$PKG" --repo "$REPO" --file "$WORKFLOW" --env "$ENVIRONMENT" --allow-publish --yes < /dev/tty; then
    echo "  trusted $PKG <- $REPO"
    added=$((added + 1))
  else
    echo "  FAILED $PKG" >&2
    failed+=("$PKG")
  fi
  in_batch=$((in_batch + 1))
  sleep 2
done 3< "$LIST"

echo "npm-trust: $([ "$DRY_RUN" -eq 1 ] && echo 'would add' || echo 'added') $added, already trusted $skipped, not on npm ${#missing[@]}, failed ${#failed[@]}"
if [ "${#missing[@]}" -gt 0 ]; then
  echo "Not on npm yet (publish each once by hand, then re-run):"
  printf '  %s\n' "${missing[@]}"
fi
if [ "${#failed[@]}" -gt 0 ]; then
  echo "Failed (re-run to retry):"
  printf '  %s\n' "${failed[@]}"
  exit 1
fi
