#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
runtime=$(command -v node || true)
if [[ -z "$runtime" && -x "/Applications/ChatGPT.app/Contents/Resources/node" ]]; then
  runtime="/Applications/ChatGPT.app/Contents/Resources/node"
fi
if [[ -z "$runtime" ]] || ! "$runtime" -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 24 ? 0 : 1)'; then
  print -u2 'Opening the local account edition requires Node 24 or later.'
  exit 1
fi
exec "$runtime" server/local.mjs start

