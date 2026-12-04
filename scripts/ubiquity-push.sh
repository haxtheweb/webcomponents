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
  cd "$1" || {
    echo "ERROR: $1 is missing; stopping. Run: node scripts/ubiquity-network.mjs preflight"
    exit 1
  }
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

## RESUME: UBIQUITY_RESUME=6 yarn run ubiquity-publish picks up at STEP 6
# (haxcms-desktop onward) after a run stopped there, without rebuilding,
# re-tagging or re-publishing what already went out.
if [ "${UBIQUITY_RESUME:-}" = "6" ]; then
  version=$(cat ~/haxtheweb/webcomponents/.version)
  echo "ubiquity: resuming at STEP 6 for $version"
  eval "$(sed -n '/^# STEP 6 /,$p' "${BASH_SOURCE[0]}")"
  exit $?
fi

## PREFLIGHT, before anything changes: every repo PRAW names is accounted for,
## and every checkout is there, on its release branch, with the tools it needs
enter ~/haxtheweb/webcomponents
node scripts/ubiquity-network.mjs preflight || exit 1

## STEP 0 EVERY ELEMENT IS ON NPM AT THE RELEASE VERSION
# Versioning and publishing the elements happen before this script, as two
# steps a release can redo on their own:
#   yarn run release-version <x.y.z>   one version everywhere, commit, tag, push
#   yarn run release-publish           publish what is missing; re-run until done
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
cp ~/haxtheweb/webcomponents/.version ~/haxtheweb/praw/.version
cp ~/haxtheweb/webcomponents/.version ~/haxtheweb/praw/plugins/hax-onboarding/.version
# the release references praw holds (ecosystem data, the DDD token reference
# the snapshots below copy into every new site); scripts/release-references.json
node ~/haxtheweb/webcomponents/scripts/release-references.mjs stamp --repos praw || exit 1
node scripts/build-agent-skills-index.js
node scripts/snapshot-agent-skills.js site ~/haxtheweb/haxcms-nodejs/src/boilerplate/site/.well-known/agent-skills
node scripts/snapshot-agent-skills.js system ~/haxtheweb/haxcms-nodejs/.well-known/agent-skills
node scripts/snapshot-agent-skills.js system ~/haxtheweb/haxcms-php/.well-known/agent-skills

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

# waxam mirror (a maintainer-machine target; skipped where it is not checked out)
if [ -d ~/Documents/git/waxam/cdn ]; then
rm -rf ~/Documents/git/waxam/cdn/build
cp -R ~/haxtheweb/webcomponents/build ~/Documents/git/waxam/cdn/build

cp ~/haxtheweb/webcomponents/build.js ~/Documents/git/waxam/cdn/build.js
cp ~/haxtheweb/webcomponents/build-haxcms.js ~/Documents/git/waxam/cdn/build-haxcms.js
cp ~/haxtheweb/webcomponents/wc-registry.json ~/Documents/git/waxam/cdn/wc-registry.json
cp ~/haxtheweb/webcomponents/wc-registry-graph.json ~/Documents/git/waxam/cdn/wc-registry-graph.json
fi

## STEP 3 SYNC THEMES.JSON FROM WEBCOMPONENTS TO BOTH PLATFORMS
# Copy themes.json from webcomponents monorepo to both HAXcms platforms
cp ~/haxtheweb/webcomponents/elements/haxcms-elements/lib/themes.json ~/haxtheweb/haxcms-nodejs/src/coreConfig/themes.json
cp ~/haxtheweb/webcomponents/elements/haxcms-elements/lib/themes.json ~/haxtheweb/haxcms-php/system/coreConfig/themes.json

## STEP 3.5 OUTLINE-DESIGNER -> SAVEOUTLINE CONTRACT FIXTURE
# Both backends replay real outline-designer output through their saveOutline
# in a contract test. Recapture that output from the designer in this monorepo
# so the test always checks what the designer actually sends. The fixture is
# only rewritten when the sessions change; STEP 5 commits it with the rest.
enter ~/haxtheweb/webcomponents
# A release must not ship with a fixture that no longer matches the designer,
# so a failed capture (e.g. Playwright's Chromium missing) stops the push here,
# before anything is tagged. ubiquity-testing.sh only warns.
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
  echo "ERROR: release gate failed, nothing was committed or tagged. Report: ~/haxtheweb/create/parity-results/release-gate.md"
  exit 1
fi


## STEP 4 COMPONENT GALLERY NEEDS REBUILT FOR CDN PUBLISHING
enter ~/haxtheweb/webcomponents
yarn run build-gallery


## STEP 5 VERSION CONTROL ALL THE THINGS AND TAG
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
git push --follow-tags origin master || { echo "ERROR: git push failed in $PWD; stopping"; exit 1; }

# praw (its CLI pin, .version, and the agent-skills index written in STEP
# 1.5) is committed, tagged and pushed in STEP 7: hax.cloud builds from
# haxcms-nodejs main and webcomponents master on that push, and its CLI pin
# must not point at a create release that is not on npm yet.

enter ~/haxtheweb/hax11ty/
git pull --no-rebase --no-edit --autostash origin master || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
git add -A
git commit -m "ubiquity publish"
./node_modules/.bin/commit-and-tag-version --release-as $version
git push --follow-tags origin master || { echo "ERROR: git push failed in $PWD; stopping"; exit 1; }

enter ~/haxtheweb/haxcms-php/
git pull --no-rebase --no-edit --autostash origin master || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
git add -A
git commit -m "ubiquity publish"
./node_modules/.bin/commit-and-tag-version --release-as $version
git push --follow-tags origin master || { echo "ERROR: git push failed in $PWD; stopping"; exit 1; }
github_release haxcms-php

enter ~/haxtheweb/haxcms-nodejs/
git pull --no-rebase --no-edit --autostash origin main || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
git add -A
git commit -m "ubiquity publish"
npm run build
./node_modules/.bin/commit-and-tag-version --release-as $version
git push --follow-tags origin main || { echo "ERROR: git push failed in $PWD; stopping"; exit 1; }
github_release haxcms-nodejs
npm publish
# haxcms-desktop, haxcms-browser and create (STEP 6) install this release from
# npm. A fresh publish can take minutes to be served, and `npm update` would
# quietly keep the old version, so wait until npm serves it (a failed publish
# stops here too).
node ~/haxtheweb/webcomponents/scripts/ubiquity-network.mjs landed --version "$version" --package @haxtheweb/haxcms-nodejs --timeout 900 --interval 15 || exit 1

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
git push --follow-tags origin main || { echo "ERROR: git push failed in $PWD; stopping"; exit 1; }

enter ~/haxtheweb/HAXiam/
git pull --no-rebase --no-edit --autostash origin master || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
git add -A
git commit -m "ubiquity publish"
git push --follow-tags origin master || { echo "ERROR: git push failed in $PWD; stopping"; exit 1; }

enter ~/haxtheweb/psucdn/
git pull --no-rebase --no-edit --autostash origin master || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
git add -A
git commit -m "ubiquity publish"
# psucdn has no package.json; it is tagged directly, as praw is
git tag -a "v$version" -m "v$version"
git push --follow-tags origin master || { echo "ERROR: git push failed in $PWD; stopping"; exit 1; }

# STEP 5.5 SCHEMA / SPEC PACKAGES
# validators used by `hax audit schema` (create) and by agents, and the
# Waypoint and Kit specs; versioned with
# the ecosystem so every package shares one version number
for spec in json-outline-schema:master hax-schema:main hax-element-schema:master merlin-schema:main appstore-spec:master waypoint-schema:main kit-schema:main; do
  repo=${spec%%:*}
  branch=${spec#*:}
  enter ~/haxtheweb/$repo
  git pull --no-rebase --no-edit --autostash origin $branch || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
  git add -A
  git commit -m "ubiquity publish"
  npm test
  ./node_modules/.bin/commit-and-tag-version --release-as $version
  git push --follow-tags origin $branch || { echo "ERROR: git push failed in $PWD; stopping"; exit 1; }
  npm publish
done

# STEP 6 THESE NEED THEIR PACKAGE UPDATED FOR NODEJS VERSION INTERNALLY

# haxcms-desktop (renamed from desktop): Electron wrapper around the
# haxcms-nodejs release published above
enter ~/haxtheweb/haxcms-desktop/
git pull --no-rebase --no-edit --autostash origin master || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
npm install "@haxtheweb/haxcms-nodejs@$version" --save || exit 1
git add -A
git commit -m "ubiquity publish"
npm run build
./node_modules/.bin/commit-and-tag-version --release-as $version
git push --follow-tags origin master || { echo "ERROR: git push failed in $PWD; stopping"; exit 1; }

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
npx --yes commit-and-tag-version@12.7.3 --release-as $version
git push --follow-tags origin main || { echo "ERROR: git push failed in $PWD; stopping"; exit 1; }
npm publish

# haxcms-mcp (Python): vendor the OpenAPI specs of the haxcms-nodejs release
# tagged above, regenerate the routes/tools/docs built from them, then version
# and tag to match. A failed regeneration stops here rather than tagging stale specs.
enter ~/haxtheweb/haxcms-mcp/
git pull --no-rebase --no-edit --autostash origin main || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
uv run python scripts/sync_specs.py --from ~/haxtheweb/haxcms-nodejs || exit 1
uv run python scripts/gen_routes.py || exit 1
uv run python scripts/gen_tools.py || exit 1
uv run python scripts/gen_tool_docs.py || exit 1
node ~/haxtheweb/webcomponents/scripts/release-references.mjs stamp --repos haxcms-mcp --version "$version" || exit 1
uv version "$version"
# hand-written Keep a Changelog: open a release section under [Unreleased]
node -e 'const fs=require("fs");const [v,d]=process.argv.slice(1);const t=fs.readFileSync("CHANGELOG.md","utf8");fs.writeFileSync("CHANGELOG.md",t.replace(/^## \[Unreleased\]$/m,`## [Unreleased]\n\n## [${v}] - ${d}`))' "$version" "$(date +%F)"
git add -A
git commit -m "ubiquity publish"
git tag -a "v$version" -m "v$version"
git push --follow-tags origin main || { echo "ERROR: git push failed in $PWD; stopping"; exit 1; }


enter ~/haxtheweb/create/
git pull --no-rebase --no-edit --autostash origin main || { echo "ERROR: git pull failed in $PWD; stopping"; exit 1; }
npm install "@haxtheweb/haxcms-nodejs@$version" --save || exit 1
git add -A
git commit -m "ubiquity publish"
npm run build
./node_modules/.bin/commit-and-tag-version --release-as $version
git push --follow-tags origin main || { echo "ERROR: git push failed in $PWD; stopping"; exit 1; }
npm publish

## STEP 7 SATELLITES, ONCE THE RELEASE IS PUBLIC
# Sites that load HAX from cdn.hax.cloud or build from what was just
# published (praw/hax.cloud, rpg-me, art, learn, haxtheweb.org) are refreshed,
# versioned, tagged and pushed only after every package is on npm and the CDN
# serves this version, so their deploys pick up the release and not the one
# before it. If the wait runs out, nothing here has been touched: rerun
#   node scripts/ubiquity-network.mjs satellites --version <version>
# once `node scripts/ubiquity-network.mjs landed --once` passes.
enter ~/haxtheweb/webcomponents
node scripts/ubiquity-network.mjs landed --version "$version" || exit 1
node scripts/ubiquity-network.mjs satellites --version "$version" || exit 1

## STEP 8 WHAT STILL NAMES THE LAST RELEASE (report only)
# Every tracked file in the network that still mentions the previous release
# line, minus history (changelogs, fixtures, lockfiles, build output). A new
# kind of reference shows up here once: list it in
# scripts/release-references.json, fix it where it is generated, or add it to
# scanIgnore if it is history. This never stops the release.
node scripts/release-references.mjs scan --version "$version"
