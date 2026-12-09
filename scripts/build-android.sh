#!/usr/bin/env bash
# Build an Android APK for distribution via EAS.
#
# Usage:
#   scripts/build-android.sh preview         # internal-distribution APK
#   scripts/build-android.sh production-apk  # production-signed APK
#   scripts/build-android.sh production      # Play Store .aab
#
# Requirements:
#   1. eas-cli installed   (npm i -g eas-cli)
#   2. Logged in           (eas login)
#   3. Project linked      (eas init  — first time only)
#   4. Supabase secrets set (one-time):
#        eas secret:create --name EXPO_PUBLIC_SUPABASE_URL      --value 'https://YOUR.supabase.co'
#        eas secret:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value 'YOUR_ANON_KEY'

set -euo pipefail

PROFILE="${1:-preview}"

if ! command -v eas >/dev/null 2>&1; then
  echo "eas-cli not found. Install with: npm i -g eas-cli" >&2
  exit 1
fi

echo "Building Android with profile: ${PROFILE}"
eas build --platform android --profile "${PROFILE}"
