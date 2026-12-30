#!/usr/bin/env bash
# ==============================================================================
# OptiRoute Client Android APK Builder (Capacitor + Gradle)
# Designed & Owned by Mitendra Prasai (मितेन्द्र प्रसाई) — All Rights Reserved
#
# Run on Ubuntu 22.04/24.04 or WSL2 with Node.js 22, Java 17+, and Android SDK:
#   bash android-apk/build-apk.sh https://portal.yourisp.com.np
#
# Output:
#   android/app/build/outputs/apk/debug/app-debug.apk
# ==============================================================================
set -euo pipefail

PORTAL_URL="${1:-}"
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "=== [1/4] Building web client bundle (dist/) ==="
npm install
npm run build

echo "=== [2/4] Setting up Capacitor Android dependencies ==="
if ! node -e "require('@capacitor/core')" >/dev/null 2>&1; then
  npm install @capacitor/core @capacitor/android
fi
if ! node -e "require('@capacitor/cli')" >/dev/null 2>&1; then
  npm install -D @capacitor/cli
fi

cp -f android-apk/capacitor.config.json ./capacitor.config.json
if [[ -n "$PORTAL_URL" ]]; then
  if [[ ! "$PORTAL_URL" =~ ^https?://[a-zA-Z0-9.:/_-]+$ ]]; then
    echo "[ERROR] Invalid portal URL: $PORTAL_URL"
    exit 1
  fi
  node -e '
    const fs = require("fs");
    const cfg = JSON.parse(fs.readFileSync("capacitor.config.json", "utf8"));
    const url = process.argv[1].replace(/\/+$/, "");
    cfg.server = { url: url + "/?portal=client", androidScheme: "https", cleartext: url.startsWith("http://") };
    fs.writeFileSync("capacitor.config.json", JSON.stringify(cfg, null, 2) + "\n");
  ' "$PORTAL_URL"
fi

echo "=== [3/4] Syncing Android project ==="
if [[ ! -d android ]]; then
  npx cap add android
fi
npx cap sync android

echo "=== [4/4] Compiling Android APK (debug) ==="
if [[ -x android/gradlew ]]; then
  (cd android && ./gradlew assembleDebug)
  echo ""
  echo "=================================================================="
  echo "  APK Ready!"
  echo "  File: android/app/build/outputs/apk/debug/app-debug.apk"
  echo "  (For Play Store / production release, open in Android Studio"
  echo "   to sign with your private upload keystore.)"
  echo "=================================================================="
else
  echo "[NEXT] Open the generated 'android/' folder in Android Studio and click Build -> Build APK(s)."
fi
