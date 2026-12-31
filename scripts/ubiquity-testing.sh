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

## STEP 1 RUN BUILD ROUTINE FOR ALL WEBCOMPONENTS
# run new build routine in webcomponents
cd ~/haxtheweb/webcomponents
# this makes a new build available
yarn run ubiquity

# normalize internal wc-registry.json copies
# (gulpfile generates these, but ensure they stay in sync for demos)
cp ~/haxtheweb/webcomponents/wc-registry.json ~/haxtheweb/webcomponents/elements/replace-tag/demo/wc-registry.json

## STEP 1.5 AGENT SKILLS DISCOVERY (.well-known/agent-skills)
# praw is the canonical source for HAX agent skills. Build the index, then snapshot
# curated sets into the per-site boilerplate and deployment roots. The site set is
# copied into the nodejs boilerplate; STEP 4 mirrors the whole nodejs boilerplate
# into haxcms-php, so PHP sites get it automatically. The system set goes to both
# deployment roots explicitly (they are not part of the boilerplate mirror).
cd ~/haxtheweb/praw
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

# haxcms-php
# normalize build build.js build-haxcms.js wc-registry.json and .version
rm -rf ~/haxtheweb/haxcms-php/build
cp -R ~/haxtheweb/webcomponents/build ~/haxtheweb/haxcms-php/build

cp ~/haxtheweb/webcomponents/build.js ~/haxtheweb/haxcms-php/build.js
cp ~/haxtheweb/webcomponents/build-haxcms.js ~/haxtheweb/haxcms-php/build-haxcms.js
cp ~/haxtheweb/webcomponents/wc-registry.json ~/haxtheweb/haxcms-php/wc-registry.json
cp ~/haxtheweb/webcomponents/.version ~/haxtheweb/haxcms-php/.version

# haxcms-nodejs
# normalize build build.js build-haxcms.js wc-registry.json and .version
rm -rf ~/haxtheweb/haxcms-nodejs/src/public/build
cp -R ~/haxtheweb/webcomponents/build ~/haxtheweb/haxcms-nodejs/src/public/build

cp ~/haxtheweb/webcomponents/build.js ~/haxtheweb/haxcms-nodejs/src/public/build.js
cp ~/haxtheweb/webcomponents/build-haxcms.js ~/haxtheweb/haxcms-nodejs/src/public/build-haxcms.js
cp ~/haxtheweb/webcomponents/wc-registry.json ~/haxtheweb/haxcms-nodejs/src/public/wc-registry.json
cp ~/haxtheweb/webcomponents/.version ~/haxtheweb/haxcms-nodejs/src/.version

## build and build-haxcms live in site which gets boilerplate stamped
cp ~/haxtheweb/webcomponents/build.js ~/haxtheweb/haxcms-nodejs/src/boilerplate/site/build.js
cp ~/haxtheweb/webcomponents/build-haxcms.js ~/haxtheweb/haxcms-nodejs/src/boilerplate/site/build-haxcms.js

# haxsite
# normalize build.js build-haxcms.js wc-registry.json and .version

cp ~/haxtheweb/webcomponents/build.js ~/haxtheweb/haxsite/build.js
cp ~/haxtheweb/webcomponents/build-haxcms.js ~/haxtheweb/haxsite/build-haxcms.js
cp ~/haxtheweb/webcomponents/wc-registry.json ~/haxtheweb/haxsite/wc-registry.json
cp ~/haxtheweb/webcomponents/.version ~/haxtheweb/haxsite/.version

# psucdn
# normalize build build.js build-haxcms.js wc-registry.json
rm -rf ~/haxtheweb/psucdn/cdn/build
cp -R ~/haxtheweb/webcomponents/build ~/haxtheweb/psucdn/cdn/build

cp ~/haxtheweb/webcomponents/build.js ~/haxtheweb/psucdn/cdn/build.js
cp ~/haxtheweb/webcomponents/build-haxcms.js ~/haxtheweb/psucdn/cdn/build-haxcms.js
cp ~/haxtheweb/webcomponents/wc-registry.json ~/haxtheweb/psucdn/cdn/wc-registry.json

# we also have a haxcms path in case these would ever diverge; they haven't and probably won't
rm -rf ~/haxtheweb/psucdn/haxcms/build
cp -R ~/haxtheweb/webcomponents/build ~/haxtheweb/psucdn/haxcms/build

cp ~/haxtheweb/webcomponents/build.js ~/haxtheweb/psucdn/haxcms/build.js
cp ~/haxtheweb/webcomponents/build-haxcms.js ~/haxtheweb/psucdn/haxcms/build-haxcms.js
cp ~/haxtheweb/webcomponents/wc-registry.json ~/haxtheweb/psucdn/haxcms/wc-registry.json

## STEP 3 SYNC THEMES.JSON FROM WEBCOMPONENTS TO BOTH PLATFORMS
# Copy themes.json from webcomponents monorepo to both HAXcms platforms
cp ~/haxtheweb/webcomponents/elements/haxcms-elements/lib/themes.json ~/haxtheweb/haxcms-nodejs/src/coreConfig/themes.json
cp ~/haxtheweb/webcomponents/elements/haxcms-elements/lib/themes.json ~/haxtheweb/haxcms-php/system/coreConfig/themes.json

## STEP 3.2 THE HAXCMS CONTRACT INTO BOTH BACKENDS (haxtheweb/issues#3450)
# Same as ubiquity-push.sh STEP 3.2: OpenAPI specs from haxcms-nodejs into
# haxcms-php, and the plugin spec (with shipped core plugins) from
# haxcms-plugins into both backends. contract-copy still refuses uncommitted changes.
cp ~/haxtheweb/haxcms-nodejs/src/openapi/site-spec.yaml ~/haxtheweb/haxcms-php/system/backend/php/lib/siteRoutes/openapi/site-spec.yaml
cp ~/haxtheweb/haxcms-nodejs/src/openapi/system-spec.yaml ~/haxtheweb/haxcms-php/system/backend/php/lib/systemRoutes/openapi/system-spec.yaml
# On main, bring haxcms-plugins up to origin first, so plugins merged since
# the last pull reach the backends in this run and not only at the release.
# Any other branch is copied as it stands (a feature branch under test), and
# the run says which one went in.
cd ~/haxtheweb/haxcms-plugins
PLUGINS_BRANCH=$(git rev-parse --abbrev-ref HEAD)
if [ "$PLUGINS_BRANCH" = "main" ]; then
  git pull --ff-only origin main || echo "WARNING: haxcms-plugins could not fast-forward to origin/main; copying the plugins it has checked out"
else
  echo "NOTE: haxcms-plugins is on $PLUGINS_BRANCH, not main; copying that branch's plugins into the backends"
fi
node ~/haxtheweb/haxcms-plugins/scripts/contract-copy.mjs ~/haxtheweb/haxcms-nodejs/src/lib/plugins/spec || echo "WARNING: plugin spec not copied into haxcms-nodejs (often: uncommitted changes in ~/haxtheweb/haxcms-plugins)"
node ~/haxtheweb/haxcms-plugins/scripts/contract-copy.mjs ~/haxtheweb/haxcms-php/system/backend/php/lib/plugins/spec || echo "WARNING: plugin spec not copied into haxcms-php (often: uncommitted changes in ~/haxtheweb/haxcms-plugins)"
echo "plugins in the backends are from haxcms-plugins $PLUGINS_BRANCH at $(git rev-parse --short HEAD)"

## STEP 3.3 SANITIZE POLICY FOLLOWS THE BUILD
# Same as ubiquity-push.sh STEP 3.3: the list of globals the front end reads
# (clobberGlobals in the shared sanitize policy) is generated from the build
# STEP 2 just copied into haxcms-nodejs, and haxcms-php gets the same file.
cd ~/haxtheweb/haxcms-nodejs
if node scripts/generate-sanitize-policy.cjs && npx --no-install prettier --write src/lib/haxcmsSanitizePolicy.json; then
  cp ~/haxtheweb/haxcms-nodejs/src/lib/haxcmsSanitizePolicy.json ~/haxtheweb/haxcms-php/system/backend/php/lib/haxcms-sanitize-policy.json
else
  echo "WARNING: sanitize policy not regenerated (often: npm install needed in ~/haxtheweb/haxcms-nodejs); the backends' sanitize-parity tests may fail"
fi

## STEP 3.5 OUTLINE-DESIGNER -> SAVEOUTLINE CONTRACT FIXTURE
# Both backends replay real outline-designer output through their saveOutline
# in a contract test. Recapture that output from the designer in this monorepo
# so the test always checks what the designer actually sends. The fixture is
# only rewritten when the sessions change; STEP 5 commits it with the rest.
cd ~/haxtheweb/webcomponents
node scripts/outline-designer-contract-fixture.mjs --nodejs ~/haxtheweb/haxcms-nodejs --php ~/haxtheweb/haxcms-php || echo "WARNING: outline-designer contract fixture not refreshed"

## STEP 4 NODEJS IS BOILERPLATE AND CORECONFIG FOR PHP VERSION
rm -rf ~/haxtheweb/haxcms-php/system/boilerplate
cp -R ~/haxtheweb/haxcms-nodejs/src/boilerplate ~/haxtheweb/haxcms-php/system/boilerplate
rm -rf ~/haxtheweb/haxcms-php/system/coreConfig
cp -R ~/haxtheweb/haxcms-nodejs/src/coreConfig ~/haxtheweb/haxcms-php/system/coreConfig

## STEP 4.4 BOTH BACKENDS CARRY THE CONTRACT (haxtheweb/issues#3450)
# Same as ubiquity-push.sh STEP 4.4, as a warning.
if [ -d ~/haxtheweb/haxcms-contract ]; then
  cd ~/haxtheweb/haxcms-contract
  # a check that cannot run is not a difference, so the two are told apart
  if npm ls --depth=0 >/dev/null 2>&1 || npm ci; then
    npm run check -- --root ~/haxtheweb
    case $? in
      0) ;;
      2) echo "WARNING: some shared pieces could not be checked (the ? lines above; often a repo missing from ~/haxtheweb); the release stops on this" ;;
      *) echo "WARNING: a shared piece differs between the backends (the WRONG lines above); the release stops on this" ;;
    esac
  else
    echo "WARNING: haxcms-contract's dependencies did not install, so the shared pieces were not checked. Fix the npm error above, then: cd ~/haxtheweb/haxcms-contract && npm ci && npm run check -- --root ~/haxtheweb"
  fi
else
  echo "NOTE: no ~/haxtheweb/haxcms-contract, so the shared pieces were not checked (yarn run ubiquity-git-sync --clone brings it)"
fi

# create cli needs wc-reg for validation purposes
cp ~/haxtheweb/webcomponents/wc-registry.json ~/haxtheweb/create/src/lib/wc-registry.json

# BUILD CLI/NODE FOR LOCAL TESTING

cd ~/haxtheweb/haxcms-nodejs/
npm run build

# preview the haxsite managed-file refresh the publish script will commit; review it with
# `git -C ~/haxtheweb/haxsite diff` (nothing is committed here)
node ~/haxtheweb/webcomponents/scripts/refresh-haxsite.mjs --haxsite ~/haxtheweb/haxsite --haxcms ~/haxtheweb/haxcms-nodejs || echo "WARNING: haxsite refresh failed"

cd ~/haxtheweb/create
npm run build

# haxcms-desktop (renamed from desktop): confirm it still builds
cd ~/haxtheweb/haxcms-desktop
npm run build || echo "WARNING: haxcms-desktop build failed"

# haxcms-browser: build the Worker from the local haxcms-nodejs checkout, the
# same way ubiquity-push.sh builds the release
cd ~/haxtheweb/haxcms-browser
HAXCMS_NODEJS_SRC=~/haxtheweb/haxcms-nodejs/src npm run build || echo "WARNING: haxcms-browser build failed"

# haxcms-mcp: report whether its vendored OpenAPI specs trail haxcms-nodejs
# (ubiquity-push.sh re-syncs and regenerates them; nothing is written here)
cd ~/haxtheweb/haxcms-mcp
uv run python scripts/sync_specs.py --from ~/haxtheweb/haxcms-nodejs --check || echo "NOTE: haxcms-mcp specs will be re-synced by ubiquity-push.sh"


# release gate (haxtheweb/issues#3334), first half: both backends must serve
# the same OpenAPI contract. That is a file comparison and takes seconds.
# The golden parity suite, which boots both backends and takes minutes, runs
# in ubiquity-push.sh before anything is committed; to run it here as well:
#   cd ~/haxtheweb/create && npm run test:parity:release -- \
#     --nodejs ~/haxtheweb/haxcms-nodejs --php ~/haxtheweb/haxcms-php --link-cli --old-sites
# Report only here.
cd ~/haxtheweb/create
npm run test:parity:release -- --nodejs ~/haxtheweb/haxcms-nodejs --php ~/haxtheweb/haxcms-php --specs-only || echo "WARNING: the backends' OpenAPI specs differ; ubiquity-push.sh will stop until they match (report: ~/haxtheweb/create/parity-results/release-gate.md)"
