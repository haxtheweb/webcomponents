#!/bin/bash

# Run as a yarn (v1) script, this shell inherits yarn's npm_config_argv and
# npm_config_version_* settings. The npm builds and publishes below do not
# know them and print an "Unknown env config" warning per name per call, which
# buries real warnings in the output. npm has no such settings, so drop them.
for v in $(compgen -e | grep -E '^npm_config_(argv$|version_|allow_scripts$)'); do
  unset "$v"
done
# (yarn also exports .npmrc's allow-scripts as npm_config_allow_scripts; npm 11
# treats that like --allow-scripts and refuses project installs with
# EALLOWSCRIPTS. Unset, npm still reads the setting from .npmrc itself.)
# yarn also points npm at registry.yarnpkg.com, where `npm login`'s token (kept
# for registry.npmjs.org) does not apply, so every npm publish below would fail
# with ENEEDAUTH. Use npm's own registry.
case "${npm_config_registry:-}" in
  *yarnpkg.com*) export npm_config_registry=https://registry.npmjs.org/ ;;
esac

# deep breath..e

# Every repo this touches, and why, is in scripts/ubiquity-network.json.
# `yarn run ubiquity-dry-run` runs this whole script with every git, npm,
# yarn, copy and publish step logged instead of run, and the checks for real.

# A step that cannot get into its repo stops the release, rather than running
# that repo's git commands in whichever repo the last step left us in.
enter() {
  cd "$1" || stop "$1 is missing" "node scripts/ubiquity-network.mjs preflight"
  UBIQUITY_AT=$(basename "${1%/}")
}

## WHEN SOMETHING STOPS THE RUN
# Every stop says what happened, how to fix it, and the one command that
# picks the release up again from where it stopped (UBIQUITY_RESUME below).
# Nothing is pushed before STEP 5, so a stop before then is a plain rerun.
UBIQUITY_AT="setup"
UBIQUITY_PUSHED=""
UBIQUITY_STOPPED=""
resume_hint() {
  if [ -n "$UBIQUITY_PUSHED" ]; then
    echo "  then pick up from here: UBIQUITY_RESUME=$UBIQUITY_AT yarn run ubiquity-publish"
  else
    echo "  then run it again: yarn run ubiquity-publish (nothing has been pushed yet)"
  fi
}
# stop "<what happened>" ["<how to fix>" ...]
stop() {
  UBIQUITY_STOPPED=1
  echo
  echo "ubiquity STOPPED in $UBIQUITY_AT: $1"
  shift
  for fix in "$@"; do echo "  fix: $fix"; done
  resume_hint
  exit 1
}
trap 'rc=$?; if [ "$rc" -ne 0 ] && [ -z "$UBIQUITY_STOPPED" ]; then echo; echo "ubiquity STOPPED in $UBIQUITY_AT (exit $rc): see the error above."; resume_hint; fi' EXIT

# push <branch>: a push that gets no answer stops with the likely cause
# instead of waiting forever (a desktop keyring dialog asking to use the SSH
# key can open behind other windows). Big pushes (the backends carry the
# whole build) get UBIQUITY_PUSH_TIMEOUT seconds, 900 by default.
push() {
  local limit="${UBIQUITY_PUSH_TIMEOUT:-900}" rc
  timeout "$limit" git push --follow-tags origin "$1"
  rc=$?
  [ "$rc" -eq 0 ] && return 0
  if [ "$rc" -eq 124 ]; then
    stop "git push to origin $1 got no answer in ${limit}s" \
      "look for an SSH key or keyring dialog on the desktop (it can open behind other windows) and approve it" \
      "check the key answers: ssh -T git@github.com" \
      "or push by hand: cd $PWD && git push --follow-tags origin $1"
  fi
  stop "git push to origin $1 failed (exit $rc)" \
    "cd $PWD && git pull --no-rebase origin $1, fix any conflict, then git push --follow-tags origin $1"
}

# npm_publish: publish this repo's package. A version npm already has counts
# as published (a rerun, or a publish that went out but answered late);
# network and server errors are retried; anything else stops with the fix.
# By default the repo's own publish.yml does it with npm trusted publishing
# (haxtheweb/issues#3543): this starts that workflow for the tag just pushed,
# prints the link to approve it, and waits. UBIQUITY_NPM=local publishes from
# this machine with your npm login instead.
npm_publish() {
  local log attempt rc why fix
  if [ "${UBIQUITY_NPM:-ci}" != "local" ]; then
    node ~/haxtheweb/webcomponents/scripts/release-dispatch.mjs "$(basename "$PWD")" --version "$version" ||
      stop "the publish workflow for $(basename "$PWD") $version did not finish; its error is above" \
        "open the run linked above and fix what it reports" \
        "or publish from this machine: npm login, then cd $PWD && npm publish"
    return 0
  fi
  log=$(mktemp)
  for attempt in 1 2 3; do
    npm publish 2>&1 | tee "$log"
    rc=${PIPESTATUS[0]}
    if [ "$rc" -eq 0 ]; then
      rm -f "$log"
      return 0
    fi
    if grep -q "cannot publish over the previously published version" "$log"; then
      echo "ubiquity: $(basename "$PWD") $version is already on npm; going on"
      rm -f "$log"
      return 0
    fi
    grep -qE "EOTP|one-time pass|E401|ENEEDAUTH|E403|E413" "$log" && break
    if [ "$attempt" -lt 3 ] && grep -qiE "ETIMEDOUT|ECONNRESET|EAI_AGAIN|ENOTFOUND|E429|E5[0-9][0-9]|socket hang up|network" "$log"; then
      echo "ubiquity: npm publish hit a network or server error; retrying in $((attempt * 30))s"
      sleep $((attempt * 30))
      continue
    fi
    break
  done
  why="npm publish failed (exit $rc); its error is above"
  fix="cd $PWD && npm publish"
  if grep -qE "EOTP|one-time pass" "$log"; then
    why="npm publish needs a one-time password"
    fix="cd $PWD && npm publish --otp=<code from your authenticator>"
  elif grep -qE "E401|ENEEDAUTH" "$log"; then
    why="npm publish was refused: npm is not logged in"
    fix="npm login, then cd $PWD && npm publish"
  elif grep -qE "E403" "$log"; then
    why="npm publish was refused (403): this npm account cannot publish $(basename "$PWD")"
    fix="check the account with npm whoami and its access to the @haxtheweb scope, then cd $PWD && npm publish"
  elif grep -qE "E413" "$log"; then
    why="npm publish was refused: the package is too large"
  fi
  rm -f "$log"
  stop "$why" "$fix"
}

# version_and_tag <command that versions and tags>: run it, unless this repo
# already has the release's tag (a resumed run, where running it again would
# add a second release commit and then fail on the tag).
version_and_tag() {
  local tag="v$version" later
  if [ -n "$(git tag -l "$tag")" ]; then
    echo "ubiquity: $(basename "$PWD") is already tagged $tag; the tag stays where it is"
    later=$(git rev-list --count "$tag..HEAD" 2>/dev/null)
    if [ "${later:-0}" -gt 0 ]; then
      echo "NOTE: $later commit(s) came after $tag and are not in what npm gets. If one is a fix the publish needs, stop here (Ctrl+C), move the tag, then resume:"
      echo "  cd $PWD && git push origin HEAD && git tag -f -a $tag -m $tag && git push --force origin refs/tags/$tag"
    fi
    return 0
  fi
  "$@" || stop "$(basename "$PWD") could not be versioned and tagged $tag" "read the error above; nothing in this repo was pushed yet"
}

# install_deps: install this repo's dependencies when what is in node_modules
# is missing something package.json asks for or has the wrong version of it.
# A pull can add a dependency, and nothing else would install it. Never writes
# a lockfile: the repo's own is followed, and a repo without one stays without.
install_deps() {
  npm ls --depth=0 >/dev/null 2>&1 && return 0
  echo "ubiquity: $(basename "$PWD"): node_modules does not match package.json; installing"
  # a lockfile git does not track is a leftover that can disagree with
  # package.json, so it is not followed
  if git ls-files --error-unmatch package-lock.json >/dev/null 2>&1; then
    npm ci
  elif git ls-files --error-unmatch yarn.lock >/dev/null 2>&1; then
    yarn install --frozen-lockfile
  else
    npm install --no-package-lock
  fi || stop "the dependencies of $(basename "$PWD") did not install" "cd $PWD, fix the install error above"
}

# How long to wait for npm and the CDN to serve what was published, in
# seconds. npm has taken over 40 minutes to serve haxcms-nodejs (80 MB).
UBIQUITY_WAIT="${UBIQUITY_WAIT:-7200}"

# check_access: every login the release needs answers now, at the start,
# where a password or key prompt is seen, not in the middle of the run.
check_access() {
  local url out
  url=$(cd ~/haxtheweb/webcomponents && git remote get-url origin 2>/dev/null)
  case "$url" in
    git@*|ssh://*)
      out=$(timeout 60 ssh -T git@github.com 2>&1)
      case "$out" in
        *"successfully authenticated"*) ;;
        *) stop "GitHub did not accept the SSH key (ssh -T git@github.com: ${out:-no answer in 60s; look for a keyring dialog})" \
          "ssh-add, then ssh -T git@github.com until it greets you" ;;
      esac ;;
  esac
  if [ "${UBIQUITY_NPM:-ci}" = "local" ]; then
    npm whoami >/dev/null 2>&1 ||
      stop "npm is not logged in; every npm publish below would fail" "npm login"
  else
    gh auth status >/dev/null 2>&1 ||
      stop "gh is not logged in; it starts the npm publish workflows" "gh auth login"
  fi
  gh auth status >/dev/null 2>&1 ||
    echo "WARNING: gh is not logged in; the GitHub Releases below will need finishing by hand (gh auth login)"
}

# Make the tag just pushed the repo's Latest GitHub Release. Tags alone are
# not Releases: the backends' update check (workbench, system status) reads
# api.github.com/repos/haxtheweb/<repo>/releases/latest, which only answers
# with a published Release. Repos that need one say "githubRelease": true in
# scripts/ubiquity-network.json (preflight checks gh is logged in first).
# The body is left empty on purpose: each repo's own release workflow fills an
# empty body (haxcms-nodejs from CHANGELOG.md, haxcms-php from generated
# notes) and attaches its archives and SHA256SUMS. Created with your gh login,
# so those release-published workflows fire. Safe to re-run: a Release that
# already exists (e.g. haxcms-php's tag workflow got there first) is only
# marked Latest. The tags are already out by now, so a failure warns with the
# command to finish by hand rather than stopping the rest of the release.
github_release() {
  local repo="haxtheweb/$1"
  local tag="v$version"
  if gh release view "$tag" --repo "$repo" >/dev/null 2>&1; then
    gh release edit "$tag" --repo "$repo" --draft=false --latest && return 0
  else
    gh release create "$tag" --repo "$repo" --verify-tag --latest \
      --title "$version" --notes "" && return 0
  fi
  echo "WARNING: $repo: could not make $tag the Latest GitHub Release. Finish by hand:"
  echo "  gh release create $tag --repo $repo --verify-tag --latest --title $version --notes ''"
  echo "  (or, if it exists: gh release edit $tag --repo $repo --draft=false --latest)"
}

## RESUME: pick a stopped release up again without redoing what went out
#   UBIQUITY_RESUME=<repo> yarn run ubiquity-publish   from that repo's step in
#       STEP 5-6 (haxcms-nodejs, haxsite, psucdn, kit-schema, create, ...)
#   UBIQUITY_RESUME=6           from STEP 6 (haxcms-desktop onward)
#   UBIQUITY_RESUME=satellites  from STEP 7
# A stop prints the line to use. Running a repo's step again is safe: an
# empty commit is skipped, a repo that has the tag is not versioned
# again, and a version npm already has counts as published.
if [ -n "${UBIQUITY_RESUME:-}" ]; then
  version=$(cat ~/haxtheweb/webcomponents/.version)
  UBIQUITY_PUSHED=1
  UBIQUITY_AT="$UBIQUITY_RESUME"
  self="${BASH_SOURCE[0]}"
  case "$UBIQUITY_RESUME" in
    *[!A-Za-z0-9._-]*) stop "UBIQUITY_RESUME=$UBIQUITY_RESUME is not a repo name" "use a repo name like haxsite, 6, or satellites" ;;
  esac
  case "$UBIQUITY_RESUME" in
    6) from='^# STEP 6 ' ;;
    7 | satellites) from='^## STEP 7 ' ;;
    *)
      if grep -qE "^for spec in .*[ ]${UBIQUITY_RESUME}:" "$self"; then
        from='^# STEP 5.5 '
        export UBIQUITY_SCHEMA_FROM="$UBIQUITY_RESUME"
      else
        from="^enter ~/haxtheweb/${UBIQUITY_RESUME}/\\?\$"
      fi ;;
  esac
  body=$(sed -n '/^## STEP 5 /,$p' "$self" | sed -n "\|${from}|,\$p")
  [ -n "$body" ] || stop "UBIQUITY_RESUME=$UBIQUITY_RESUME is not a step or a repo this script releases" \
    "use a repo from STEP 5 or 6 (e.g. haxsite, kit-schema, create), 6, or satellites"
  echo "ubiquity: resuming at $UBIQUITY_RESUME for $version"
  check_access
  eval "$body"
  exit $?
fi

## PREFLIGHT, before anything changes: every repo PRAW names is accounted for,
## and every checkout is there, on its release branch, with the tools it needs
enter ~/haxtheweb/webcomponents
node scripts/ubiquity-network.mjs preflight || exit 1
check_access

## STEP 0 EVERY ELEMENT IS ON NPM AT THE RELEASE VERSION
# Versioning and publishing the elements happen before this script, as two
# steps a release can redo on their own:
#   yarn run release-version <x.y.z>   one version everywhere, commit, tag, push
#   yarn run release-publish-ci        its publish workflow publishes what is
#                                      missing (release-publish does it from here)
# Stop here, before anything is built or committed, unless every element is
# on npm at lerna.json's version: the backends, CLI and satellites below all
# point at it.
enter ~/haxtheweb/webcomponents
node scripts/release-publish.mjs --check || {
  node scripts/ubiquity-network.mjs ready --no-npm
  exit 1
}
git add -A
git commit -m "ubiquity publish"

## STEP 1 RUN BUILD ROUTINE FOR ALL WEBCOMPONENTS
# run new build routine in webcomponents
enter ~/haxtheweb/webcomponents
# this makes a new build available
# a release is built from scratch: no stored minify results
HAX_BUILD_CACHE=0 yarn run ubiquity
# .version now holds the release version (version-match). Stop here, before
# anything is copied into the sibling repos, unless it is past every package
# (e.g. a haxcms-nodejs hotfix): --release-as in STEP 5 would tag backwards
# and the npm publishes would fail partway through. Fix: yarn run release-version
# <x.y.z> and yarn run release-publish first.
node scripts/check-ecosystem-version.mjs --strict || exit 1

# normalize internal wc-registry.json copies
# (gulpfile generates these, but ensure they stay in sync for demos)
cp ~/haxtheweb/webcomponents/wc-registry.json ~/haxtheweb/webcomponents/elements/replace-tag/demo/wc-registry.json
# normalize the graph artifact into the same demo roots so local demos match
# the CMS backends (gulpfile also writes these; keep in sync)
cp ~/haxtheweb/webcomponents/wc-registry-graph.json ~/haxtheweb/webcomponents/elements/replace-tag/demo/wc-registry-graph.json

## STEP 1.5 AGENT SKILLS DISCOVERY (.well-known/agent-skills)
# praw is the canonical source for HAX agent skills. Build the index, then snapshot
# curated sets into the per-site boilerplate and deployment roots. The site set is
# copied into the nodejs boilerplate; STEP 4 mirrors the whole nodejs boilerplate
# into haxcms-php, so PHP sites get it automatically. The system set goes to both
# deployment roots explicitly (they are not part of the boilerplate mirror).
enter ~/haxtheweb/praw
# praw pins the HAX CLI release its onboarding script and hax-onboarding plugin
# hook install; both read a .version file (the plugin cache only holds the plugin
# directory, so it needs its own copy). Write them before the index build, which
# fails if they are missing, not x.y.z, or disagree.
# the same version under its older name at the root of this repo, so the two
# files can't tell different stories (haxtheweb/issues#3593 W7)
cp ~/haxtheweb/webcomponents/.version ~/haxtheweb/webcomponents/VERSION.txt
cp ~/haxtheweb/webcomponents/.version ~/haxtheweb/praw/.version
cp ~/haxtheweb/webcomponents/.version ~/haxtheweb/praw/plugins/hax-onboarding/.version
# the release references praw holds (ecosystem data, the DDD token reference
# the snapshots below copy into every new site); scripts/release-references.json
node ~/haxtheweb/webcomponents/scripts/release-references.mjs stamp --repos praw || exit 1
node scripts/build-agent-skills-index.js
node scripts/snapshot-agent-skills.js site ~/haxtheweb/haxcms-nodejs/src/boilerplate/site/.well-known/agent-skills
node scripts/snapshot-agent-skills.js system ~/haxtheweb/haxcms-nodejs/.well-known/agent-skills
node scripts/snapshot-agent-skills.js system ~/haxtheweb/haxcms-php/.well-known/agent-skills
# the component gallery (webcomponents.hax.cloud) ships the element and theme
# development set, so agents building elements find the skills there too
node scripts/snapshot-agent-skills.js webcomponents ~/haxtheweb/webcomponents/.well-known/agent-skills

## STEP 2 NORMALIZE ACROSS ALL PROJECTS
# hax11ty
rm -rf ~/haxtheweb/hax11ty/app/build
cp -R ~/haxtheweb/webcomponents/build ~/haxtheweb/hax11ty/app/build

cp ~/haxtheweb/webcomponents/build.js ~/haxtheweb/hax11ty/app/build.js
cp ~/haxtheweb/webcomponents/build-haxcms.js ~/haxtheweb/hax11ty/app/build-haxcms.js
cp ~/haxtheweb/webcomponents/wc-registry.json ~/haxtheweb/hax11ty/app/wc-registry.json
cp ~/haxtheweb/webcomponents/wc-registry-graph.json ~/haxtheweb/hax11ty/app/wc-registry-graph.json

# haxcms-php
# normalize build build.js build-haxcms.js wc-registry.json and .version
rm -rf ~/haxtheweb/haxcms-php/build
cp -R ~/haxtheweb/webcomponents/build ~/haxtheweb/haxcms-php/build

cp ~/haxtheweb/webcomponents/build.js ~/haxtheweb/haxcms-php/build.js
cp ~/haxtheweb/webcomponents/build-haxcms.js ~/haxtheweb/haxcms-php/build-haxcms.js
cp ~/haxtheweb/webcomponents/wc-registry.json ~/haxtheweb/haxcms-php/wc-registry.json
cp ~/haxtheweb/webcomponents/wc-registry-graph.json ~/haxtheweb/haxcms-php/wc-registry-graph.json
cp ~/haxtheweb/webcomponents/.version ~/haxtheweb/haxcms-php/.version

# haxcms-nodejs
# normalize build build.js build-haxcms.js wc-registry.json and .version
rm -rf ~/haxtheweb/haxcms-nodejs/src/public/build
cp -R ~/haxtheweb/webcomponents/build ~/haxtheweb/haxcms-nodejs/src/public/build

cp ~/haxtheweb/webcomponents/build.js ~/haxtheweb/haxcms-nodejs/src/public/build.js
cp ~/haxtheweb/webcomponents/build-haxcms.js ~/haxtheweb/haxcms-nodejs/src/public/build-haxcms.js
cp ~/haxtheweb/webcomponents/wc-registry.json ~/haxtheweb/haxcms-nodejs/src/public/wc-registry.json
cp ~/haxtheweb/webcomponents/wc-registry-graph.json ~/haxtheweb/haxcms-nodejs/src/public/wc-registry-graph.json
cp ~/haxtheweb/webcomponents/.version ~/haxtheweb/haxcms-nodejs/src/.version

## build and build-haxcms live in site which gets boilerplate stamped
cp ~/haxtheweb/webcomponents/build.js ~/haxtheweb/haxcms-nodejs/src/boilerplate/site/build.js
cp ~/haxtheweb/webcomponents/build-haxcms.js ~/haxtheweb/haxcms-nodejs/src/boilerplate/site/build-haxcms.js

# haxsite
# normalize build.js build-haxcms.js wc-registry.json and .version
cp ~/haxtheweb/webcomponents/build.js ~/haxtheweb/haxsite/build.js
cp ~/haxtheweb/webcomponents/build-haxcms.js ~/haxtheweb/haxsite/build-haxcms.js
cp ~/haxtheweb/webcomponents/wc-registry.json ~/haxtheweb/haxsite/wc-registry.json
cp ~/haxtheweb/webcomponents/wc-registry-graph.json ~/haxtheweb/haxsite/wc-registry-graph.json
cp ~/haxtheweb/webcomponents/.version ~/haxtheweb/haxsite/.version

# haxiam
# mirror ecosystem version so the HAXiam upgrade runner auto-applies
# any scripts/upgrade/system/*.sh between the deployment's SYSTEM_VERSION
# and this version on the next haxiam-bash-upgrade.sh run
cp ~/haxtheweb/webcomponents/.version ~/haxtheweb/HAXiam/.version
cp ~/haxtheweb/webcomponents/.version ~/haxtheweb/HAXiam/VERSION.txt

# psucdn
# normalize build build.js build-haxcms.js wc-registry.json
rm -rf ~/haxtheweb/psucdn/cdn/build
cp -R ~/haxtheweb/webcomponents/build ~/haxtheweb/psucdn/cdn/build

cp ~/haxtheweb/webcomponents/build.js ~/haxtheweb/psucdn/cdn/build.js
cp ~/haxtheweb/webcomponents/build-haxcms.js ~/haxtheweb/psucdn/cdn/build-haxcms.js
cp ~/haxtheweb/webcomponents/wc-registry.json ~/haxtheweb/psucdn/cdn/wc-registry.json
cp ~/haxtheweb/webcomponents/wc-registry-graph.json ~/haxtheweb/psucdn/cdn/wc-registry-graph.json
# the release version, served at cdn.hax.cloud/cdn/VERSION.txt so step 7 can
# tell when the CDN is serving this release
cp ~/haxtheweb/webcomponents/.version ~/haxtheweb/psucdn/cdn/VERSION.txt

# we also have a haxcms path in case these would ever diverge; they haven't and probably won't
rm -rf ~/haxtheweb/psucdn/haxcms/build
cp -R ~/haxtheweb/webcomponents/build ~/haxtheweb/psucdn/haxcms/build

cp ~/haxtheweb/webcomponents/build.js ~/haxtheweb/psucdn/haxcms/build.js
cp ~/haxtheweb/webcomponents/build-haxcms.js ~/haxtheweb/psucdn/haxcms/build-haxcms.js
cp ~/haxtheweb/webcomponents/wc-registry.json ~/haxtheweb/psucdn/haxcms/wc-registry.json
cp ~/haxtheweb/webcomponents/wc-registry-graph.json ~/haxtheweb/psucdn/haxcms/wc-registry-graph.json
cp ~/haxtheweb/webcomponents/.version ~/haxtheweb/psucdn/haxcms/VERSION.txt

## STEP 3 SYNC THEMES.JSON FROM WEBCOMPONENTS TO BOTH PLATFORMS
# Copy themes.json from webcomponents monorepo to both HAXcms platforms
cp ~/haxtheweb/webcomponents/elements/haxcms-elements/lib/themes.json ~/haxtheweb/haxcms-nodejs/src/coreConfig/themes.json
cp ~/haxtheweb/webcomponents/elements/haxcms-elements/lib/themes.json ~/haxtheweb/haxcms-php/system/coreConfig/themes.json

## STEP 3.2 THE HAXCMS CONTRACT INTO BOTH BACKENDS (haxtheweb/issues#3450)
# What every HAX backend carries, copied from its one source so the two never
# drift (compiled assets went over in STEP 2, themes.json in STEP 3):
# - the site and system OpenAPI specs: haxcms-nodejs is the source and
#   haxcms-php gets byte-identical copies. The release gate (STEP 4.5) checks
#   that both serve this contract.
# - the plugin spec, its schemas, reference engine, conformance suite and the
#   shipped core plugins: haxcms-plugins (main) is the source. Its
#   scripts/contract-copy.mjs replaces each backend's copy whole and writes
#   CONTRACT.json, the commit copied with a SHA-256 per file. It refuses a
#   checkout with uncommitted changes, so the commit it names is what went out.
#   Each backend's CI (plugin-spec-copy.yml) then fails any change that edits
#   the copy by hand; STEP 5 commits the copies with the rest.
cp ~/haxtheweb/haxcms-nodejs/src/openapi/site-spec.yaml ~/haxtheweb/haxcms-php/system/backend/php/lib/siteRoutes/openapi/site-spec.yaml
cp ~/haxtheweb/haxcms-nodejs/src/openapi/system-spec.yaml ~/haxtheweb/haxcms-php/system/backend/php/lib/systemRoutes/openapi/system-spec.yaml
enter ~/haxtheweb/haxcms-plugins
git pull --ff-only origin main || stop "haxcms-plugins could not fast-forward to origin/main; nothing was committed or tagged" \
  "bring ~/haxtheweb/haxcms-plugins to origin/main (it is only copied from, never committed to by a release), then rerun"
node scripts/contract-copy.mjs ~/haxtheweb/haxcms-nodejs/src/lib/plugins/spec || stop "the plugin spec was not copied into haxcms-nodejs; nothing was committed or tagged" \
  "read the contract-copy error above (often: uncommitted changes in ~/haxtheweb/haxcms-plugins), fix it, then rerun"
node scripts/contract-copy.mjs ~/haxtheweb/haxcms-php/system/backend/php/lib/plugins/spec || stop "the plugin spec was not copied into haxcms-php; nothing was committed or tagged" \
  "read the contract-copy error above, fix it, then rerun"

## STEP 3.3 SANITIZE POLICY FOLLOWS THE BUILD
# The backends keep ids and names in stored content from shadowing a global
# the front end reads (clobberGlobals in the shared sanitize policy). That
# list is generated from the build STEP 2 just copied into haxcms-nodejs, so
# regenerate it here and give haxcms-php the same file; both backends' tests
# fail a policy that trails the build. Most runs change nothing. STEP 5
# commits it with the rest.
enter ~/haxtheweb/haxcms-nodejs
node scripts/generate-sanitize-policy.cjs || stop "the sanitize policy was not regenerated in haxcms-nodejs; nothing was committed or tagged" \
  "run npm install in ~/haxtheweb/haxcms-nodejs (the generator needs its jsdom and dompurify), then rerun"
npx --no-install prettier --write src/lib/haxcmsSanitizePolicy.json || stop "the sanitize policy was not formatted in haxcms-nodejs; nothing was committed or tagged" \
  "run npm install in ~/haxtheweb/haxcms-nodejs (prettier is one of its dev dependencies), then rerun"
cp ~/haxtheweb/haxcms-nodejs/src/lib/haxcmsSanitizePolicy.json ~/haxtheweb/haxcms-php/system/backend/php/lib/haxcms-sanitize-policy.json

## STEP 3.5 OUTLINE-DESIGNER -> SAVEOUTLINE CONTRACT FIXTURE
# Both backends replay real outline-designer output through their saveOutline
# in a contract test. Recapture that output from the designer in this monorepo
# so the test always checks what the designer actually sends. The fixture is
# only rewritten when the sessions change; STEP 5 commits it with the rest.
enter ~/haxtheweb/webcomponents
# A release must not ship with a fixture that no longer matches the designer,
# so a failed capture (e.g. Playwright's Chromium missing) stops the push here,
# before anything is tagged. ubiquity-testing.sh only warns.
# (Playwright updates want a newer Chromium; this does nothing when it is there)
yarn playwright install chromium
if ! node scripts/outline-designer-contract-fixture.mjs --nodejs ~/haxtheweb/haxcms-nodejs --php ~/haxtheweb/haxcms-php; then
  echo "ERROR: outline-designer contract fixture not refreshed; fix the error above (often: yarn playwright install chromium) and re-run"
  exit 1
fi

## STEP 4 NODEJS IS BOILERPLATE AND CORECONFIG FOR PHP VERSION
# mirror_from_nodejs <haxcms-nodejs dir> <haxcms-php dir>
# Two guards, because a plain rm -rf + cp -R has bitten us both ways:
#  1. Only files git would commit in haxcms-nodejs are copied (tracked, plus
#     new files not ignored). haxcms-nodejs git-ignores the runtime secrets a
#     local run writes into src/boilerplate/systemsetup (.pk, .rpk, SALT.txt,
#     .user, .initial-admin-password); a cp -R copied them into haxcms-php,
#     where `git add -A` committed them to a public repo.
#  2. Stop if haxcms-php has a file there that haxcms-nodejs does not: the
#     mirror would delete it (this is how systemsetup/.published-htaccess was
#     lost). Add the file to haxcms-nodejs first, then rerun.
mirror_from_nodejs() {
  local src_rel="$1" dst_rel="$2"
  local node=~/haxtheweb/haxcms-nodejs php=~/haxtheweb/haxcms-php
  local node_list php_list extra
  node_list=$(cd "$node" && git ls-files --cached --others --exclude-standard -- "$src_rel" \
    | while IFS= read -r f; do [ -e "$f" ] && printf '%s\n' "${f#"$src_rel"/}"; done | sort -u)
  php_list=$(cd "$php" && git ls-files --cached -- "$dst_rel" \
    | while IFS= read -r f; do printf '%s\n' "${f#"$dst_rel"/}"; done | sort -u)
  extra=$(comm -13 <(printf '%s\n' "$node_list") <(printf '%s\n' "$php_list"))
  if [ -n "$extra" ]; then
    echo "ERROR: haxcms-php/$dst_rel has files haxcms-nodejs/$src_rel does not."
    echo "The mirror would delete them. Add them to haxcms-nodejs (it is the source), then rerun:"
    printf '  %s\n' $extra
    exit 1
  fi
  rm -rf "${php:?}/$dst_rel"
  mkdir -p "$php/$dst_rel"
  (cd "$node/$src_rel" && printf '%s\n' "$node_list" | tar -cf - -T -) | tar -xf - -C "$php/$dst_rel"
}
mirror_from_nodejs src/boilerplate system/boilerplate
mirror_from_nodejs src/coreConfig system/coreConfig

# create cli needs wc-reg for validation purposes
cp ~/haxtheweb/webcomponents/wc-registry.json ~/haxtheweb/create/src/lib/wc-registry.json

## STEP 4.2 RELEASE REFERENCES
# Every version reference scripts/release-references.json lists for the repos
# built so far must be on this release (release-version stamped webcomponents,
# STEP 1.5 stamped praw and snapshotted it into both backends). Stop before
# anything is committed or tagged if one is not.
enter ~/haxtheweb/webcomponents
node scripts/release-references.mjs check --repos webcomponents,praw,haxcms-nodejs,haxcms-php || exit 1

## STEP 4.3 DEPENDENCIES AND SCHEMA TESTS
# The gate and the publishes below run these repos' own code, so each needs
# the dependencies its package.json asks for now, not at the last release.
# The schema packages' tests run here too, while nothing is tagged yet.
enter ~/haxtheweb/haxcms-nodejs
install_deps
enter ~/haxtheweb/create
install_deps
for repo in json-outline-schema hax-schema hax-element-schema merlin-schema appstore-spec waypoint-schema kit-schema; do
  enter ~/haxtheweb/$repo
  install_deps
  npm test || stop "the tests of $repo failed; nothing was committed or tagged" "cd $PWD && npm test, and fix what it reports"
done

## STEP 4.4 BOTH BACKENDS CARRY THE CONTRACT (haxtheweb/issues#3450)
# haxcms-contract lists every piece haxcms-nodejs and haxcms-php share, where
# its one source is and where each keeps its copy. The steps above copied the
# ones a release moves; the rest (the entity rules, the shared test cases, the
# API message codes, ...) are changed by a pull request in each repo. This
# compares all of them, as they are about to ship.
enter ~/haxtheweb/haxcms-contract
git pull --ff-only origin main || stop "haxcms-contract could not fast-forward to origin/main; nothing was committed or tagged" \
  "bring ~/haxtheweb/haxcms-contract to origin/main (it is only read, never committed to by a release), then rerun"
install_deps
npm run check -- --root ~/haxtheweb || stop "a shared piece differs between the backends, or could not be checked; nothing was committed or tagged" \
  "read the WRONG lines above: make each copy match the source it names, in a pull request, then rerun"

## STEP 4.5 RELEASE GATE (haxtheweb/issues#3334)
# Before anything is committed, tagged or published: both backends must serve
# the same OpenAPI contract, and every golden parity case must match on
# haxcms-nodejs, haxcms-php and the CLI running on this haxcms-nodejs (the
# snapshots in create are the expected output). It builds haxcms-nodejs and
# the CLI from the trees about to ship and links the CLI to this
# haxcms-nodejs for the run only. Every leg runs on its own state and port:
# haxcms-php is a fresh copy of the checkout installed for the run, so your
# local install's login, settings and sites are not used.
# --old-sites adds the old-site compatibility check (haxtheweb/issues#3175):
# sites made by earlier HAX releases must still load, save and reorder on the
# CLI and both backends about to ship.
# A failure is a parity break to fix, or an intended output change: refresh
# the snapshots in create (--update-golden), review and commit them, rerun.
enter ~/haxtheweb/create
if ! npm run test:parity:release -- --nodejs ~/haxtheweb/haxcms-nodejs --php ~/haxtheweb/haxcms-php --build --link-cli --old-sites; then
  stop "the release gate failed; nothing was committed or tagged" \
    "read \"What to do\" at the end of the gate output or in ~/haxtheweb/create/parity-results/release-gate.md: it says whether the snapshots are out of date (with the command that re-records them) or the backends disagree"
fi
# The CLI's own tests, on the haxcms-nodejs the gate just built. Its publish
# workflow runs them too, but only once both repos are tagged. Takes 5 to 8
# minutes.
node ~/haxtheweb/webcomponents/scripts/release-create-check.mjs --create ~/haxtheweb/create --nodejs ~/haxtheweb/haxcms-nodejs ||
  stop "the CLI's tests failed on the haxcms-nodejs about to ship; nothing was committed or tagged" \
    "fix the failing test above in ~/haxtheweb/create or ~/haxtheweb/haxcms-nodejs"


## STEP 4 COMPONENT GALLERY NEEDS REBUILT FOR CDN PUBLISHING
enter ~/haxtheweb/webcomponents
yarn run build-gallery


## STEP 5 VERSION CONTROL ALL THE THINGS AND TAG
# from here on repos are pushed, so a stop names the repo to resume from
UBIQUITY_PUSHED=1
# read in version from file
version=$(cat ~/haxtheweb/webcomponents/.version 2>/dev/null || cat ~/haxtheweb/webcomponents/VERSION.txt)
# only a dry run can preview a version .version does not hold yet
if [ "$UBIQUITY_DRY_RUN" = "1" ] && [ -n "$UBIQUITY_DRY_RUN_VERSION" ]; then
  version=$UBIQUITY_DRY_RUN_VERSION
fi

enter ~/haxtheweb/webcomponents
git pull --no-rebase --no-edit --autostash origin master || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
git add -A
git commit -m "ubiquity publish"
push master

# praw (its CLI pin, .version, and the agent-skills index written in STEP
# 1.5) is committed, tagged and pushed in STEP 7: hax.cloud builds from
# haxcms-nodejs main and webcomponents master on that push, and its CLI pin
# must not point at a create release that is not on npm yet.

enter ~/haxtheweb/hax11ty/
git pull --no-rebase --no-edit --autostash origin master || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
git add -A
git commit -m "ubiquity publish"
version_and_tag ./node_modules/.bin/commit-and-tag-version --release-as $version
push master

enter ~/haxtheweb/haxcms-php/
git pull --no-rebase --no-edit --autostash origin master || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
git add -A
git commit -m "ubiquity publish"
version_and_tag ./node_modules/.bin/commit-and-tag-version --release-as $version
push master
github_release haxcms-php

enter ~/haxtheweb/haxcms-nodejs/
git pull --no-rebase --no-edit --autostash origin main || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
git add -A
git commit -m "ubiquity publish"
npm run build
version_and_tag ./node_modules/.bin/commit-and-tag-version --release-as $version
push main
github_release haxcms-nodejs
npm_publish
# Only STEP 6 installs this from npm, so the wait for npm to serve it is at
# the start of STEP 6: haxsite, HAXiam, psucdn and the schemas go out meanwhile.

enter ~/haxtheweb/haxsite/
git pull --no-rebase --no-edit --autostash origin main || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
# haxsite is a standalone example site, not part of CI. Regenerate its managed files
# (index.html, manifest, .htaccess, .well-known/agent-skills, sitemap/feeds/llms.txt, ...)
# from the haxcms-nodejs core built above, so it always reflects this release.
# Authored content (site.json, pages/, files/, theme/, custom/) is never touched.
# This must stay AFTER the haxcms-nodejs build/publish block: it reads that build's
# boilerplate, and runs in a scratch config so nothing leaks into haxcms-nodejs dist/.
# Set HAXSITE_DOMAIN (or site.json metadata.site.domain) to refresh domain-bound files.
node ~/haxtheweb/webcomponents/scripts/refresh-haxsite.mjs --haxsite ~/haxtheweb/haxsite --haxcms ~/haxtheweb/haxcms-nodejs || echo "WARNING: haxsite refresh failed; pushing build artifacts only"
git add -A
git commit -m "ubiquity publish"
push main

enter ~/haxtheweb/HAXiam/
git pull --no-rebase --no-edit --autostash origin master || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
git add -A
git commit -m "ubiquity publish"
push master

enter ~/haxtheweb/psucdn/
git pull --no-rebase --no-edit --autostash origin master || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
git add -A
git commit -m "ubiquity publish"
# psucdn has no package.json; it is tagged directly, as praw is
version_and_tag git tag -a "v$version" -m "v$version"
push master

# STEP 5.5 SCHEMA / SPEC PACKAGES
# validators used by `hax audit schema` (create) and by agents, and the
# Waypoint and Kit specs; versioned with
# the ecosystem so every package shares one version number
for spec in json-outline-schema:master hax-schema:main hax-element-schema:master merlin-schema:main appstore-spec:master waypoint-schema:main kit-schema:main; do
  repo=${spec%%:*}
  branch=${spec#*:}
  # UBIQUITY_RESUME=<schema repo> starts the loop at that repo
  if [ -n "${UBIQUITY_SCHEMA_FROM:-}" ]; then
    [ "$repo" = "$UBIQUITY_SCHEMA_FROM" ] || continue
    UBIQUITY_SCHEMA_FROM=""
  fi
  enter ~/haxtheweb/$repo
  git pull --no-rebase --no-edit --autostash origin $branch || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
  git add -A
  git commit -m "ubiquity publish"
  install_deps
  npm test || stop "the tests of $repo failed; it was not tagged or pushed" "cd $PWD && npm test, and fix what it reports"
  version_and_tag ./node_modules/.bin/commit-and-tag-version --release-as $version
  push $branch
  npm_publish
done

# STEP 6 THESE NEED THEIR PACKAGE UPDATED FOR NODEJS VERSION INTERNALLY
# haxcms-desktop, haxcms-browser and create install the haxcms-nodejs release
# from npm. A fresh publish of a package that size can take an hour to be
# served, and `npm update` would quietly keep the old version, so wait here.
UBIQUITY_AT=6
node ~/haxtheweb/webcomponents/scripts/ubiquity-network.mjs landed --version "$version" --package @haxtheweb/haxcms-nodejs --timeout "$UBIQUITY_WAIT" --interval 20 ||
  stop "npm still does not serve @haxtheweb/haxcms-nodejs@$version after $((UBIQUITY_WAIT / 60)) minutes" \
    "if its publish run succeeded, npm is only slow: do not publish again, wait until this prints $version: npm view @haxtheweb/haxcms-nodejs@$version version" \
    "only if that run failed (https://github.com/haxtheweb/haxcms-nodejs/actions/workflows/publish.yml): node ~/haxtheweb/webcomponents/scripts/release-dispatch.mjs haxcms-nodejs --version $version"

# haxcms-desktop (renamed from desktop): Electron wrapper around the
# haxcms-nodejs release published above
enter ~/haxtheweb/haxcms-desktop/
git pull --no-rebase --no-edit --autostash origin master || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
npm install "@haxtheweb/haxcms-nodejs@$version" --save || exit 1
git add -A
git commit -m "ubiquity publish"
npm run build
version_and_tag ./node_modules/.bin/commit-and-tag-version --release-as $version
push master

# haxcms-browser: haxcms-nodejs bundled to run in a browser Worker. Built from
# the haxcms-nodejs checkout tagged above (HAXCMS_NODEJS_SRC) so the published
# Worker is exactly this release; its GitHub Pages demo rebuilds from main on push.
enter ~/haxtheweb/haxcms-browser/
git pull --no-rebase --no-edit --autostash origin main || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
npm install "@haxtheweb/haxcms-nodejs@$version" --save || exit 1
git add -A
git commit -m "ubiquity publish"
HAXCMS_NODEJS_SRC=~/haxtheweb/haxcms-nodejs/src npm run build
# commit-and-tag-version is run pinned via npx rather than added as a
# devDependency: its tree includes a CC-BY-3.0 data package that the repo's
# license gate does not allow
version_and_tag npx --yes commit-and-tag-version@12.7.3 --release-as $version
push main
npm_publish

# haxcms-mcp (Python): vendor the OpenAPI specs of the haxcms-nodejs release
# tagged above, regenerate the routes/tools/docs built from them, then version
# and tag to match. A failed regeneration stops here rather than tagging stale specs.
enter ~/haxtheweb/haxcms-mcp/
git pull --no-rebase --no-edit --autostash origin main || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
uv run python scripts/sync_specs.py --from ~/haxtheweb/haxcms-nodejs || exit 1
# version before the generators: docs/tools.md prints the installed package version, so
# gen_tool_docs must run after uv version or it stamps the previous release
uv version "$version" || stop "uv version $version failed" "check pyproject.toml and that uv is on PATH (uv --version)"
uv run python scripts/gen_routes.py || exit 1
uv run python scripts/gen_tools.py || exit 1
uv run python scripts/gen_tool_docs.py || exit 1
node ~/haxtheweb/webcomponents/scripts/release-references.mjs stamp --repos haxcms-mcp --version "$version" || exit 1
# hand-written Keep a Changelog: open a release section under [Unreleased]
node -e 'const fs=require("fs");const [v,d]=process.argv.slice(1);const t=fs.readFileSync("CHANGELOG.md","utf8");fs.writeFileSync("CHANGELOG.md",t.replace(/^## \[Unreleased\]$/m,`## [Unreleased]\n\n## [${v}] - ${d}`))' "$version" "$(date +%F)"
git add -A
git commit -m "ubiquity publish"
version_and_tag git tag -a "v$version" -m "v$version"
push main


enter ~/haxtheweb/create/
git pull --no-rebase --no-edit --autostash origin main || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
npm install "@haxtheweb/haxcms-nodejs@$version" --save || exit 1
git add -A
git commit -m "ubiquity publish"
npm run build
version_and_tag ./node_modules/.bin/commit-and-tag-version --release-as $version
push main
npm_publish

## STEP 7 SATELLITES, ONCE THE RELEASE IS PUBLIC
# Sites that load HAX from cdn.hax.cloud or build from what was just
# published (praw/hax.cloud, rpg-me, art, learn, haxtheweb.org) are refreshed,
# versioned, tagged and pushed only after every package is on npm and the CDN
# serves this version, so their deploys pick up the release and not the one
# before it. If the wait runs out, nothing here has been touched: rerun
#   node scripts/ubiquity-network.mjs satellites --version <version>
# once `node scripts/ubiquity-network.mjs landed --once` passes.
enter ~/haxtheweb/webcomponents
UBIQUITY_AT=satellites
node scripts/ubiquity-network.mjs landed --version "$version" --timeout "$UBIQUITY_WAIT" ||
  stop "not everything this release published is served yet (listed above)" \
    "if its publish run succeeded, npm or the CDN is only slow: wait, then resume" \
    "only if that run failed: node scripts/release-dispatch.mjs <repo> --version $version"
node scripts/ubiquity-network.mjs satellites --version "$version" || exit 1

## STEP 8 WHAT STILL NAMES THE LAST RELEASE (report only)
# Every tracked file in the network that still mentions the previous release
# line, minus history (changelogs, fixtures, lockfiles, build output). A new
# kind of reference shows up here once: list it in
# scripts/release-references.json, fix it where it is generated, or add it to
# scanIgnore if it is history. This never stops the release.
node scripts/release-references.mjs scan --version "$version"
