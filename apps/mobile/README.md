# حصّة — mobile (Expo)

Expo SDK 58 · expo-router · TanStack Query 5 · zod contracts from `@hessa/contracts` · forced RTL · Reem Kufi + Almarai · light/dark.

## Run (Windows + phone with Expo Go)

1. `pnpm install` at the repo root, and `pnpm --filter @hessa/contracts build` (the app imports the built `dist`).
2. Start the API: `pnpm dev:api` (listens on port 3000). Its CORS setting does not matter to native apps.
3. Find your PC's LAN IP: `ipconfig` → "IPv4 Address" (e.g. `192.168.1.20`). Allow Node through Windows Firewall on **Private** networks (ports 3000 and 8081).
4. `copy apps\mobile\.env.example apps\mobile\.env` and set `EXPO_PUBLIC_API_URL=http://192.168.1.20:3000/api/v1`.
   (The default `http://10.0.2.2:3000/api/v1` only works on the Android emulator.)
5. `pnpm dev:mobile`, then scan the QR with Expo Go (Android) or the Camera app (iOS). Phone and PC must be on the same Wi-Fi; if the network isolates clients, use `pnpm --filter mobile dev -- --tunnel`.
6. On first launch the app switches to RTL and reloads itself once (Expo Go dev only).

Dev builds show demo-login buttons (student / parent / teacher), which call `POST /auth/demo`.

## Scripts

- `pnpm --filter mobile typecheck`
- `pnpm --filter mobile test`: jest-expo unit tests for the api client, refresh flow and formatting
- `pnpm --filter mobile export:android`: production bundle smoke test
- `pnpm --filter mobile doctor`: expo-doctor

## Layout

- `app/`: routes. `s/` = student tabs, `p/` = parent tabs, `t/` = teacher tabs. Detail screens (lesson, exam, thread, …) are pushed on the root stack.
- `src/shared/`: api client (`api/`), config, formatting (Latin digits), UI kit and theme.
- `src/domains/<domain>/`: TanStack Query hooks per bounded context (identity, learning, billing, reporting, communication, people) plus the screens shared across roles.

## Session transport

The access token is kept in memory. The refresh token is stored in expo-secure-store. Every request sends `X-Client: mobile`. The current API issues the refresh token only as an httpOnly cookie, so persisting a session needs the API change listed in the top-level hand-off notes. Until that change lands, a login lasts until the app is closed.
