#!/bin/zsh
# Launch day: Umanity on Solana mainnet, one step at a time. A step that spends SOL says how much and waits for
# "yes". Never prints a secret key, or the RPC address (a keyed RPC carries its key in it).
#
#   scripts/go-mainnet.sh check                          keys, balances, the binary and the costs. Spends nothing.
#   scripts/go-mainnet.sh deploy                         the program: exactly the binary tested on devnet (1.29 SOL)
#   scripts/go-mainnet.sh open <treasury> [first-day]    the config (mainnet USDC), the daily ($2 foils), the lookup table
#   scripts/go-mainnet.sh days                           writes each finished day, from the first day to yesterday
#   scripts/go-mainnet.sh vercel <lookup-table> [site]   Vercel's public production settings, from devnet to mainnet
#
# The first day is the first card anyone can collect on mainnet, and it never changes. By default it's yesterday
# (UTC): the card that can be collected today. `days` needs the app running in mainnet mode on port 3410 with the
# mainnet scribe key; it prints the command if it isn't. MAINNET_RPC_URL picks the RPC: a keyed one copes better than
# Solana's public endpoint.
set -e
ROOT=${0:A:h:h}
K=~/.config/umanity-studio
DEPLOYER=$K/mainnet-deployer.json
SCRIBE=$K/scribe-mainnet.json
SPONSOR=$K/sponsor-mainnet.json
PROGRAM_KP=$K/program-keypair.json
SO=$ROOT/target/deploy/umanity_studio.so
PID=E13BjRztWDboayQXThfKkppChiVz22FXue7u613WXYJV
USDC=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v
CONFIG=imQJ58iTwTGqoFzPg3UigvZogHs2DBdgUQ1kYhViBFW
DAILY=bad4EvpwuD8xsTUY7Cr7hgLEhLUbAEwcFwPDG2JTET5
# sha256 of the program running on devnet since 13 Dec, which a rebuild of main reproduces byte for byte.
TESTED=51d262cbd8c4fdc436913ef67284a737f6e5b6bc88c7c6639541f19bfabd0b1c
RPC=${MAINNET_RPC_URL:-https://api.mainnet-beta.solana.com}
APP=http://localhost:3410
# Agave 4.4.2's CLI: the one that deployed this SBPF v3 binary to devnet. 4.0's refuses v3 before sending anything.
export PATH="$HOME/.local/share/solana/install/releases/4.4.2/solana-release/bin:$PATH"
setopt pipefail

die() { print -u2 -- "$*"; exit 1; }
pub() { solana-keygen pubkey $1; }
bal() { solana balance $(pub $1) --url $RPC 2>/dev/null | cut -d' ' -f1; }
exists() { solana account $1 --url $RPC >/dev/null 2>&1; }
sha() { shasum -a 256 $1 | cut -d' ' -f1; }
host() { local h=${RPC#*://}; print -- ${h%%[/?]*}; }
rent() { solana rent $1 --url $RPC 2>/dev/null | head -1 | grep -o -E '[0-9]+\.[0-9]+' | head -1; }   # SOL for $1 bytes
program_rent() { rent $(( $(stat -f %z $SO) + 45 )); }   # the program's data account: the binary plus its header
yesterday() { TZ=UTC date -v-1d +%Y-%m-%d; }
next_day() { TZ=UTC date -j -v+1d -f %Y-%m-%d $1 +%Y-%m-%d; }
confirm() { print -- "\n$1"; print -n "Type yes to go on: "; local a; read -r a; [[ $a == yes ]] || die "Stopped. Nothing was sent."; }
studio() { (cd $ROOT && MAINNET_RPC_URL=$RPC node scripts/studio.cjs "$@" --cluster mainnet --keypair $DEPLOYER); }

check() {
  print "Umanity on Solana mainnet, through $(host)"
  [[ $(pub $PROGRAM_KP) == $PID ]] || die "$PROGRAM_KP isn't the program key $PID."
  if exists $PID; then print "program   $PID is deployed"; else print "program   $PID isn't deployed yet"; fi
  if [[ $(sha $SO) == $TESTED ]]; then print "binary    the one tested on devnet (sha256 ${TESTED[1,12]}…)"
  else print "binary    NOT the one tested on devnet: rebuild with scripts/build-program.sh and compare"; fi
  if exists $CONFIG; then print "config    open"; else print "config    not yet"; fi
  if exists $DAILY; then print "daily     open"; else print "daily     not yet"; fi
  for name file in deployer $DEPLOYER scribe $SCRIBE sponsor $SPONSOR; do
    printf "%-9s %s  %s SOL\n" $name $(pub $file) ${$(bal $file):-?}
  done
  print "\nRent on this chain, in SOL: the program $(program_rent) and opening ≈0.01 (deployer) · each day $(rent 118) (scribe)"
  print "· each new bear $(rent 190) (the sponsor, which also pays each free collect's fee) · each foil $(rent 65) (its buyer)"
}

deploy() {
  [[ $(pub $PROGRAM_KP) == $PID ]] || die "$PROGRAM_KP isn't the program key $PID."
  [[ $(sha $SO) == $TESTED ]] || die "$SO isn't the binary tested on devnet. Rebuild with scripts/build-program.sh; its sha256 must be $TESTED."
  exists $PID && die "The program is already on mainnet. Nothing to deploy."
  local have=$(bal $DEPLOYER) need=$(program_rent)
  [[ -n $need ]] || die "Couldn't read the rent from the chain."
  (( ${have:-0} >= need + 0.02 )) || die "The deployer $(pub $DEPLOYER) holds ${have:-?} SOL; the deploy needs $need SOL of rent plus fees."
  confirm "Deploy Umanity's program to Solana mainnet as $PID, paid by $(pub $DEPLOYER) (it holds $have SOL):
$need SOL of rent plus fees. That key stays the program's upgrade authority."
  # If a deploy stops partway the CLI prints a seed phrase for its buffer: a secret, so those lines never show.
  solana program deploy $SO --program-id $PROGRAM_KP --keypair $DEPLOYER --upgrade-authority $DEPLOYER \
    --url $RPC --max-sign-attempts 50 --with-compute-unit-price 20000 2>&1 | tr '\r' '\n' \
    | grep --line-buffered -v -i -E 'seed phrase|keygen recover|^([a-z]+ ){11,23}[a-z]+$' \
    || die "The deploy stopped. Rent in a half-written buffer isn't lost: 'solana program show --buffers --keypair $DEPLOYER --url mainnet-beta' lists it, and 'solana program close <buffer> --keypair $DEPLOYER --url mainnet-beta' returns it. Then run this step again."
  local out=$(mktemp)
  solana program dump $PID $out --url $RPC >/dev/null
  python3 - $out $SO <<'PY'
import sys
a = open(sys.argv[1], "rb").read(); b = open(sys.argv[2], "rb").read()
same = a[:len(b)] == b and not a[len(b):].strip(b"\0")
print("On mainnet:", "the tested binary, byte for byte." if same else "NOT the binary that was sent. Stop and check.")
sys.exit(0 if same else 1)
PY
  rm -f $out
  print "The deployer now holds $(bal $DEPLOYER) SOL. Next: scripts/go-mainnet.sh open <treasury>"
}

open() {
  local treasury=$1 first=${2:-$(yesterday)}
  [[ -n $treasury ]] || die "usage: scripts/go-mainnet.sh open <treasury> [first-day YYYY-MM-DD]"
  [[ $first =~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' ]] || die "The first day must be YYYY-MM-DD."
  exists $PID || die "Deploy the program first."
  confirm "Open Umanity on mainnet, paid by the deployer (about 0.01 SOL):
  config   USDC $USDC · admin $(pub $DEPLOYER)
  daily    scribe $(pub $SCRIBE)
           treasury $treasury   <- compare every character with the wallet app
           foils 2 USDC · first day $first, which never changes
  and the treasury's USDC account if it has none, then the lookup table."
  if exists $CONFIG; then print "The config is already open."; else studio init --mint $USDC; fi
  if exists $DAILY; then print "The daily is already open."; else studio open-daily --scribe $(pub $SCRIBE) --treasury $treasury --foil 2 --first-day $first; fi
  studio make-alt --edition 0
  print "Next: scripts/go-mainnet.sh days, then scripts/go-mainnet.sh vercel <the lookup table above>"
}

days() {
  exists $DAILY || die "Open the daily first."
  curl -s -m 10 -o /dev/null $APP/ || die "Start the app in mainnet mode on port 3410 first, in its own terminal:
cd $ROOT/app && NEXT_PUBLIC_CLUSTER=mainnet NEXT_PUBLIC_USDC_MINT=$USDC NEXT_PUBLIC_TEST_FAUCET=0 NEXT_PUBLIC_RPC_URL= RPC_URL=\"\${MAINNET_RPC_URL:-https://api.mainnet-beta.solana.com}\" SCRIBE_KEYPAIR=$SCRIBE SPONSOR_KEYPAIR=$SPONSOR NEXT_DIST_DIR=.next-golive npx next dev -p 3410"
  local first=$(studio status | grep -o 'first day [0-9-]*' | cut -d' ' -f3)
  [[ -n $first ]] || die "Couldn't read the daily's first day."
  local last=$(yesterday) d=$first n=0
  while [[ ! $d > $last ]]; do n=$((n + 1)); d=$(next_day $d); done
  (( n > 0 )) || die "No finished day to write yet."
  local each=$(rent 118)
  confirm "Write $n day(s) on mainnet, $first to $last, paid by the scribe $(pub $SCRIBE) ($(printf %.5f $((n * (each + 0.00001)))) SOL; it holds $(bal $SCRIBE) SOL)."
  d=$first
  while [[ ! $d > $last ]]; do
    print -- "$d  $(curl -s -m 180 "$APP/api/scribe?day=$d" | python3 -c '
import sys, json
r = json.load(sys.stdin)
print(r.get("note") or ("written, tx " + r["signature"] if r.get("written") else "NOT written: " + str(r.get("error"))))')"
    d=$(next_day $d)
  done
}

vercel_switch() {
  local alt=$1 site=${2:-https://umanity.studio}
  [[ -n $alt ]] || die "usage: scripts/go-mainnet.sh vercel <lookup-table> [site-url]"
  exists $alt || die "$alt isn't an account on mainnet."
  confirm "Switch Vercel's production settings to mainnet: remove the devnet cluster, the test USDC mint and the
faucet; lookup table $alt; site $site. The live site changes at the next production deploy."
  cd $ROOT/app
  for n in NEXT_PUBLIC_CLUSTER NEXT_PUBLIC_USDC_MINT NEXT_PUBLIC_TEST_FAUCET FAUCET_KEYPAIR; do
    if vercel env rm $n --environment production --yes >/dev/null 2>&1; then print "removed $n"; else print "$n wasn't set"; fi
  done
  vercel env add NEXT_PUBLIC_STUDIO_LOOKUP_TABLE --environment production --value $alt --no-sensitive --force --yes >/dev/null
  print "set NEXT_PUBLIC_STUDIO_LOOKUP_TABLE"
  vercel env add NEXT_PUBLIC_SITE_URL --environment production --value $site --no-sensitive --force --yes >/dev/null
  print "set NEXT_PUBLIC_SITE_URL"
  print "Next: the mainnet scribe and sponsor keys go into Vercel by Shariq's hand, then scripts/deploy-site.sh --prod"
}

case $1 in
  check) check ;;
  deploy) deploy ;;
  open) open $2 $3 ;;
  days) days ;;
  vercel) vercel_switch $2 $3 ;;
  *) sed -n '2,14p' $0 | sed 's/^# \{0,1\}//' ;;
esac
