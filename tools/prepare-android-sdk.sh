#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
SDK_ROOT="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-/usr/local/share/android-sdk}}"
if [[ ! -d "$SDK_ROOT" ]]; then
  echo "SDK Android não encontrado: $SDK_ROOT" >&2
  exit 1
fi
# Exportar no shell chamador ou usar local.properties; não versionar caminhos locais.
printf 'sdk.dir=%s\n' "$SDK_ROOT" > android/local.properties
missing=()
[[ -f "$SDK_ROOT/platforms/android-35/android.jar" ]] || missing+=("platforms;android-35")
[[ -x "$SDK_ROOT/build-tools/34.0.0/aapt2" ]] || missing+=("build-tools;34.0.0")
if [[ ${#missing[@]} -gt 0 ]]; then
  manager=""
  for candidate in "$SDK_ROOT/cmdline-tools/latest/bin/sdkmanager" "$SDK_ROOT"/cmdline-tools/*/bin/sdkmanager "$SDK_ROOT/tools/bin/sdkmanager"; do
    if [[ -x "$candidate" ]]; then manager="$candidate"; break; fi
  done
  if [[ -z "$manager" ]]; then manager="$(command -v sdkmanager || true)"; fi
  if [[ -z "$manager" ]]; then echo "sdkmanager ausente; pacotes: ${missing[*]}" >&2; exit 1; fi
  "$manager" --sdk_root="$SDK_ROOT" --install "${missing[@]}"
fi
test -f "$SDK_ROOT/platforms/android-35/android.jar"
test -x "$SDK_ROOT/build-tools/34.0.0/aapt2"
echo "SDK 35 e Build Tools 34.0.0 disponíveis."
