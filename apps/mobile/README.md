# Media Space — Mobile App

React Native (Expo) + TypeScript mobile client for the **Media Space** billboard
marketplace by MindsEYE Cr8tive Limited. It talks to the existing Node.js/Express
backend (`server/` at the repo root) — the web app and backend are unchanged.

## Features

- Advertiser & billboard-owner registration and login (JWT stored in SecureStore)
- Billboard marketplace: search by text, city, area, board type, max price, sort
- Board detail: photos, specs, GPS map preview, directions, direct contact
  (WhatsApp / call / email)
- Compare up to 3 boards side-by-side
- Booking requests with date selection and live availability checks
- Paystack checkout in the system browser + automatic payment verification
  (works in mock mode too — no keys needed for testing)
- Owner dashboard: board CRUD, booking approvals, inquiries, earnings,
  payout (Paystack subaccount) setup, listing payments
- Advertiser dashboard: bookings, pay approved bookings, sent inquiries
- Admin console: stats, users, board moderation, bookings, transactions, inquiries
- Local notifications for booking status changes + notification history
- Offline detection with graceful fallback messaging

## Requirements

- Node.js ≥ 22, npm
- Expo SDK 58 toolchain. Because the app uses native modules
  (`react-native-maps`, `expo-location`, `expo-notifications`,
  `expo-secure-store`, `@react-native-async-storage/async-storage`,
  `@react-native-community/datetimepicker`, `@react-native-community/netinfo`),
  a **development build** is required — Expo Go will not run it.

## Getting started (development)

```bash
cd apps/mobile
npm install

# 1. Start the backend (repo root)
cd ../..
npm run server          # API on http://localhost:4000

# 2. Start the mobile dev server
cd apps/mobile
npx expo start
```

### Pointing the app at your API

The app resolves the API URL in this order (`src/lib/config.ts`):

1. `EXPO_PUBLIC_API_URL` env var (see `.env.example`)
2. The Metro bundler host IP + port `4000` — works automatically for
   simulators, emulators and physical devices on the same Wi-Fi
3. Platform fallback (`10.0.2.2:4000` on Android emulator, `localhost:4000` on iOS sim)

For a physical device, either leave the auto-detection (same LAN as the dev
machine) or set `EXPO_PUBLIC_API_URL=http://<your-LAN-IP>:4000` in `.env`.

### Development build

```bash
npx expo run:android     # local Android build (needs Android SDK)
npx expo run:ios         # macOS only
# or cloud builds:
npx eas-cli build --profile development --platform android
```

## Building release artifacts

EAS Build is the recommended path (no local Xcode/Android SDK needed):

```bash
# Android APK (sideload / internal testing)
npx eas-cli build --profile preview --platform android

# Android App Bundle (Play Store)
npx eas-cli build --profile production --platform android

# iOS (requires Apple Developer account; run on macOS or via EAS)
npx eas-cli build --profile production --platform ios
```

Before building, set the real API URL in `eas.json` → `env.EXPO_PUBLIC_API_URL`
(or via EAS environment variables / secrets).

### Local Android build (APK/AAB)

With Android Studio + SDK installed:

```bash
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease bundleRelease
# APK → android/app/build/outputs/apk/release/app-release.apk
# AAB → android/app/build/outputs/bundle/release/app-release.aab
```

### iOS signing

iOS production builds must be signed with an Apple Developer certificate and
provisioning profile. EAS handles this automatically (`eas credentials`), or use
Xcode after `npx expo prebuild --platform ios`.

## Testing checklist

- [ ] Register/login as advertiser and owner (demo accounts in root README)
- [ ] Owner: accept terms → list a board → Paystack test-mode payment → board live
- [ ] Marketplace: search, filter by city/area/type/price, sort
- [ ] Board detail: photo, map, directions, WhatsApp/call/email
- [ ] Compare 2–3 boards
- [ ] Booking: pick dates → check availability → request → owner approves → pay (Paystack test card `4084084084084081`)
- [ ] Owner: earnings summary, payout account link, listing payments
- [ ] Admin: stats, suspend user/board, cancel booking, transactions
- [ ] Notifications on booking status change
- [ ] Airplane mode → offline banner

Paystack **test mode**: set `PAYSTACK_SECRET_KEY=sk_test_...` on the backend and
use Paystack's test cards/MoMo. Without keys the backend runs in mock mode and
payments settle instantly.

## Security notes

- Auth token (JWT) is stored in `expo-secure-store` (Keychain / Keystore).
- Only `EXPO_PUBLIC_*` env vars ship to the app — **never** put the Paystack
  secret key in the mobile app; it stays server-side only.
- All API calls go over HTTPS in production.

## Project layout

```
apps/mobile
├── app.json / eas.json      # Expo + EAS build config
├── src/
│   ├── app/                 # Expo Router screens
│   │   ├── index.tsx        # Marketplace
│   │   ├── board/[id].tsx   # Board detail + booking + inquiry
│   │   ├── compare.tsx      # Side-by-side comparison
│   │   ├── auth.tsx         # Login / register
│   │   ├── terms.tsx        # Owner terms acceptance
│   │   ├── dashboard.tsx    # Role-aware dashboard
│   │   ├── list-board.tsx   # Board listing/edit + GPS + pay-first
│   │   ├── notifications.tsx
│   │   └── admin.tsx        # Admin console
│   └── lib/                 # api client, auth, compare, notifications, UI kit, constants
```
