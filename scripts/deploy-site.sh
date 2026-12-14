#!/bin/zsh
# Deploys the committed app to Vercel from a clean export: exactly what git holds at HEAD, with no local .env files
# and no git details attached (Vercel's Hobby plan blocks a deployment whose commit lists a co-author).
#   scripts/deploy-site.sh           a preview deployment
#   scripts/deploy-site.sh --prod    production
# Any other arguments go to `vercel deploy`. Needs app/.vercel/project.json: run `vercel link` in app/ once.
set -e
ROOT=${0:A:h:h}
[[ -f $ROOT/app/.vercel/project.json ]] || { print "Link app/ to the Vercel project first: cd app && vercel link"; exit 1; }
[[ -z $(git -C $ROOT status --porcelain -- app) ]] || print "Note: app/ has uncommitted changes. Only the committed app is deployed."
OUT=$(mktemp -d)
trap 'rm -rf $OUT' EXIT
git -C $ROOT archive HEAD app | tar -x -C $OUT
mkdir -p $OUT/app/.vercel && cp $ROOT/app/.vercel/project.json $OUT/app/.vercel/
cd $OUT/app
print "Deploying commit $(git -C $ROOT rev-parse --short HEAD)"
vercel deploy --yes "$@"
