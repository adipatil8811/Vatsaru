# Vatsaru

Vatsaru is an India-first road-trip planning application built with React, Vite,
Express, MapLibre, Geoapify, Gemini, and Firebase.

## Requirements

- Node.js 22 or newer
- npm
- Geoapify browser and server API keys
- Gemini API key for AI routes
- Firebase project for authentication, group trips, and backups

## Environment

Copy `.env.example` to `.env.local` for local Vite/server variables. Never put
`GEMINI_API_KEY` or Firebase Admin credentials in a `VITE_*` variable.

Server variables:

- `GEMINI_API_KEY`
- `PORT` (default `3000`)
- `NODE_ENV`
- `STATIC_DIR`
- `GOOGLE_APPLICATION_CREDENTIALS` or Application Default Credentials

Browser variables:

- `VITE_GEOAPIFY_MAP_KEY`
- `GEOAPIFY_API_KEY`

## Commands

```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
npm run start
```

`npm run dev` uses Vite middleware with Express hot reload. `npm run build`
creates the frontend in `dist/` and a bundled Node server at `dist/server.cjs`.
`npm run start` executes the production server on port `3000`.

## Maps and location services

MapLibre renders Geoapify-hosted vector styles. Location search, geocoding,
places, and routing are proxied through the Express server to keep
`GEOAPIFY_API_KEY` private.

Configure `VITE_GEOAPIFY_MAP_KEY` for the browser-restricted map style and
`GEOAPIFY_API_KEY` for server API calls. Without credentials, saved itineraries
remain usable and map/location features show a configuration state.

## Firebase

Configure Firebase Authentication and Firestore for the project. Deploy rules:

```bash
firebase deploy --only firestore:rules
```

Firestore emulator tests require Java, `firebase-tools`, and emulator ports:

```bash
npx firebase emulators:exec --only firestore "npm test"
```
