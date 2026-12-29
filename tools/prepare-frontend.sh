#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# A fonte web é única; jamais copiar ou reescrever assets antes de empacotar.
for f in index.html assets/mark.svg css/{tokens,base,components,layout}.css js/{app,model,fixtures,store,router,ui,pages,native,real}.mjs; do
  test -s "frontend/$f" || { echo "Asset ausente: $f" >&2; exit 1; }
done
for f in frontend/js/*.mjs tests/frontend/*.mjs tests/frontend/*.cjs; do node --check "$f"; done
node --test tests/frontend/*.test.mjs
