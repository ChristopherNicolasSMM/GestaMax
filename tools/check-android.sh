#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
# Verifica ambiente antes de consumir rede. P02 não executa assemble, bundle ou publicação.
bash tools/prepare-android-sdk.sh
JAVA_VERSION="$(java -version 2>&1 | grep -m1 -E '^(openjdk|java) version')"
if ! [[ "$JAVA_VERSION" =~ \"17([.\"]|$) ]]; then
  echo "Use JDK 17 (encontrado: $JAVA_VERSION)." >&2
  exit 1
fi
VERSION=8.9
EXPECTED=d725d707bfabd4dfdc958c624003b3c80accc03f7037b5122c4b1d0ef15cecab
TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT
# Mesmo padrão TermoIO: distribuição fixada, sem wrapper binário não verificado.
ZIP="${GESTAMAX_GRADLE_ZIP:-$TMP/gradle.zip}"
if [[ -z "${GESTAMAX_GRADLE_ZIP:-}" ]]; then
  curl --fail --location --retry 2 --proto '=https' "https://services.gradle.org/distributions/gradle-$VERSION-bin.zip" -o "$ZIP"
fi
printf '%s  %s\n' "$EXPECTED" "$ZIP" | shasum -a 256 -c -
unzip -q "$ZIP" -d "$TMP"
"$TMP/gradle-$VERSION/bin/gradle" -p "$ROOT/android" --no-daemon :app:testDebugUnitTest :app:lintDebug
# Não exportar APK/AAB: o gate distribuível pertence à etapa final.
