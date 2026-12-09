# Fix Play Store upload key mismatch (InCloser)

Play Console expects upload certificate **SHA1 `73:4C:70:12:…`** (EAS keystore **okP7KhATXT**, created for `com.projjwal09.incloser`).

After the package was renamed to **`com.Incloser`**, EAS created a **new** keystore (**CtNpUmcL**, SHA1 **`90:AF:39:4F:…`**). Bundles signed with that key are rejected.

You must sign **`com.Incloser`** builds with the **same** keystore as before (**okP7KhATXT**).

## Fix (recommended): Re-use the original EAS keystore

Run from the project root (`eas login` as **projjwal09**):

### 1) Download the original keystore

```bash
# Temporarily point native Gradle at the old application id (EAS keys credentials by id)
sed -i '' "s/applicationId 'com.Incloser'/applicationId 'com.projjwal09.incloser'/" android/app/build.gradle
sed -i '' "s/namespace 'com.Incloser'/namespace 'com.projjwal09.incloser'/" android/app/build.gradle

eas credentials -p android
```

In the menu:

1. **production** (or the profile you use for Play)
2. **Keystore** → **Download existing keystore**
3. Save the `.jks` and note **keystore password**, **key alias**, **key password** (shown once).

Restore Gradle:

```bash
sed -i '' "s/applicationId 'com.projjwal09.incloser'/applicationId 'com.Incloser'/" android/app/build.gradle
sed -i '' "s/namespace 'com.projjwal09.incloser'/namespace 'com.Incloser'/" android/app/build.gradle
```

Verify the download matches Play (optional):

```bash
keytool -list -v -keystore /path/to/downloaded.jks -alias YOUR_ALIAS | grep SHA1
# Should include 73:4C:70:12:F1:21:1A:FC:5D:03:B5:5B:86:E0:D9:18:5B:64:DE:1A
```

### 2) Upload that keystore for `com.Incloser`

```bash
eas credentials -p android
```

1. **production**
2. **Keystore** → **Change keystore** (or **Set up new keystore** → **Upload**)
3. Select the **same `.jks`** file and enter the passwords from step 1.

Confirm:

```bash
EAS_NON_INTERACTIVE=1 eas credentials:configure-build -p android -e production
# Should say: Build Credentials okP7KhATXT (default)
```

### 3) Rebuild the AAB

```bash
npm run build:aab
```

Upload the new `.aab` (same **versionCode 10** is fine if the previous upload was rejected before processing).

---

## Alternative: Reset upload key in Play Console

Only if you **lost** the original keystore and cannot download **okP7KhATXT** from EAS:

1. Play Console → **App integrity** → **Request upload key reset**
2. Submit the **PEM** for the key you want to use (e.g. export from the **current** EAS keystore after download)
3. Wait for Google approval, then upload again

This is slower and not needed if **okP7KhATXT** is still on your Expo account.

---

## Web UI (same steps)

[expo.dev](https://expo.dev) → **incloser** → **Credentials** → **Android** → select application id → **Keystore**.
