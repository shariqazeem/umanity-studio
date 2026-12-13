#!/usr/bin/env bash
# Build the program as SBPF v3: since SIMD-0500 (devnet 2 Dec 2026, mainnet 10 Dec 2026) the upgradeable loader
# only deploys or upgrades v3 programs. Needs cargo-build-sbf from Agave 4.4.2 or later, which fetches
# platform-tools v1.57 on first use. `anchor build` still makes the IDL and types; this replaces its v0 .so.
set -euo pipefail
cd "$(dirname "$0")/.."
cargo-build-sbf --manifest-path programs/umanity-studio/Cargo.toml --arch v3 --tools-version v1.57 \
  --sbf-out-dir target/deploy
python3 - <<'PY'
import struct, sys
d = open("target/deploy/umanity_studio.so", "rb").read(64)
machine, flags = struct.unpack_from("<H", d, 18)[0], struct.unpack_from("<I", d, 48)[0]
print(f"target/deploy/umanity_studio.so: e_machine {machine}, flags {flags:#x}")
sys.exit(0 if (machine, flags) == (247, 3) else "not an SBPF v3 binary (expected EM_BPF 247, flags 0x3)")
PY
