# Google Play Store assets (InCloser)

Assets for **Play Console → Main store listing**, built from **real app UI** (colors, copy, logos, avatars) — not generic AI mockups.

## Phone screenshots (upload these)

Portrait **1080×1920** JPEGs in `phone-screenshots/`:

| File | Screen |
|------|--------|
| `01-welcome-1920.jpg` | Landing / welcome |
| `02-home-connect-1920.jpg` | Male home — online friends, Call tab |
| `03-video-call-1920.jpg` | In-call video UI |
| `04-chat-1920.jpg` | Active chat thread |
| `05-create-profile-1920.jpg` | Create profile |

Legacy `*-promo*.jpg` files are old landscape AI placeholders — **do not use** for Play listing.

## Icons & feature graphic

| File | Use |
|------|-----|
| `icon-512.png` | **Canonical** Play listing + launcher icon — keep in sync with `assets/icon.png` |
| `icon-1024.png` | Legacy 1024 export (do not use for Play if it differs from `icon-512.png`) |
| `feature-graphic-1024x500.jpg` | Feature graphic |

## Regenerate everything

From repo root (requires Node + Playwright once):

```bash
cd playstore-assets
npm install playwright@1.49.1
npx playwright install chromium
node scripts/render-playstore-screenshots.mjs
```

Mockup sources: `mockups/*.html` + `mockups/styles.css` (uses `assets/images/` from the app).

## Even better for review

Google prefers **device captures** of the shipped APK. After login with [GOOGLE_PLAY_TEST.md](../GOOGLE_PLAY_TEST.md), replace any frame with:

```bash
adb exec-out screencap -p > playstore-assets/phone-screenshots/capture.png
```

Resize/crop to 9:16 if needed.

## Play Console checklist

- [ ] App icon → `icon-512.png`
- [ ] Feature graphic → `feature-graphic-1024x500.jpg`
- [ ] At least **2** phone screenshots (use `*-1920.jpg` set)
- [ ] Delete account → `https://incloser.in/delete-account.html`
- [ ] Privacy → `https://incloser.in/privacy.html`
- [ ] Test credentials → `GOOGLE_PLAY_TEST.md`
