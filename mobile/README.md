# Laystra mobile

Expo (React Native + TypeScript) app for Laystra. See the repo root [`README.md`](../README.md) for the project and [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for details.

## Setup

```
npm install
cp .env.example .env
```

Edit `.env` and set `EXPO_PUBLIC_API_URL` to your machine's **LAN IP** (not `localhost`) plus the backend port, e.g. `http://192.168.1.129:8000`. The phone can't reach `localhost` — that resolves to the phone itself, not your machine. Find your LAN IP with `ipconfig` (Windows) if it changes.

## Run

With the [backend](../backend/README.md) running on the same machine:

```
npx expo start
```

Scan the QR code with the Expo Go app on your iPhone (same Wi-Fi network as your machine).

## Structure

```
App.tsx         # navigation and providers
src/screens/    # one file per screen
src/session/    # running workout: timers, persisted draft, forgotten workouts
src/offline/    # local copy and queue of pending workouts
src/api/        # one module per backend resource, typed fetch wrappers
src/components/ # ui/ (design system) and shared components
src/config.ts   # reads EXPO_PUBLIC_API_URL, fails loudly if unset
```

No Xcode/simulator — there's no Mac. Daily development uses Expo Go; the installed app is an EAS build (see `eas.json`) that receives JS changes through EAS Update (`npm run actualizar`).
