# Build an Android APK for InCloser

The project is fully prepped for EAS Build. The only manual steps left are
account login and providing your Supabase secrets — those cannot be automated
on someone else's machine.

## One-time setup (5 minutes)

```bash
# 1. Log in to your Expo account (creates one if you don't have it)
eas login

# 2. Link this folder to an Expo project (first time only)
#    This will fill `extra.eas.projectId` in app.json automatically.
eas init

# 3. Store Supabase credentials as build-time secrets
eas secret:create --name EXPO_PUBLIC_SUPABASE_URL      --value 'https://YOUR_PROJECT.supabase.co'
eas secret:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value 'YOUR_ANON_KEY'
```

When `eas build` runs Android for the first time it will prompt:
> "Generate a new Android Keystore?" — answer **yes**.

EAS stores the keystore securely on your account. Download a backup with
`eas credentials` later.

## Build the APK

| Use case | Command | Output |
|---|---|---|
| Quick internal share (debug-shareable APK) | `npm run build:apk:preview` | APK URL |
| Production APK (sign-able, side-loadable) | `npm run build:apk` | APK URL |
| Play Store upload | `npm run build:aab` | AAB URL |

A build link appears in the terminal. When it finishes (~15–25 min on the
free tier) you can download the APK directly from that link or from
`https://expo.dev/accounts/<you>/projects/incloser/builds`.

## Android app icon (Play Store must match launcher)

This project uses a **bare** `android/` folder. Keep **`playstore-assets/icon-512.png`**
and **`assets/icon.png`** identical; **installed** icons come from regenerated native mipmaps.

After changing `assets/icon.png` or `adaptive-icon.png`:

```bash
npx expo prebuild --platform android --no-install
# Bump versionCode in app.json AND android/app/build.gradle, then build.
```

Launcher label is set in `android/app/src/main/res/values/strings.xml` as
`InCloser` (`android:label` in `AndroidManifest.xml`). Keep it in sync with
`expo.name` in `app.json`.

## Release R8 (Play DEX optimization)

Release builds use **R8** minify + resource shrink (`expo-build-properties`:
`enableMinifyInReleaseBuilds`, `enableShrinkResourcesInReleaseBuilds`). Mapping
output: `android/app/build/outputs/mapping/release/mapping.txt` — upload to Play
Console per release for crash deobfuscation.

Edge-to-edge: `plugins/withInCloserAndroidTheme.js` removes deprecated
`android:statusBarColor` from `AppTheme` after prebuild (API 36 / Play warning).

## Each subsequent release

1. Bump `expo.android.versionCode` in `app.json` **and** `versionCode` in
   `android/app/build.gradle` (bare workflow uses native Gradle value).
2. Run the build command again.

## Faster builds on your own machine (optional)

```bash
npm run build:apk -- --local
```

Needs JDK 17 + Android SDK locally.

## What's already wired up

- `app.json` — Android `package`, `versionCode`, permissions (camera/mic for
  Agora calls), splash, icons, plugins (`expo-camera`, `expo-secure-store`,
  `expo-build-properties` with **compile/target SDK 36** for Play).
- `eas.json` — `preview`, `production-apk`, and `production` profiles, with
  Supabase secrets passed at build time.
- `package.json` — All previously-undeclared runtime deps
  (`@supabase/supabase-js`, `react-native-agora`, `expo-camera`,
  `expo-constants`, `expo-secure-store`, `@react-native-async-storage/async-storage`,
  `expo-file-system`, `expo-clipboard`, `@expo/vector-icons`).
- `scripts/build-android.sh` — shortcut wrapper.

## Common build failures and fixes

| Symptom | Fix |
|---|---|
| `eas init` asks to overwrite — choose **yes** | Re-runs are fine |
| Build fails on Agora linking | Make sure `newArchEnabled: true` stays in `app.json` (already set) and `react-native-agora` is in deps (it is) |
| App opens but Supabase calls fail | Re-check `eas secret:list` — the two `EXPO_PUBLIC_*` secrets must exist |
| Camera/mic permission popup never shows on Android 13+ | Already declared. Verify the device's app info → Permissions screen |
