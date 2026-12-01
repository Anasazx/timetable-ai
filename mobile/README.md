# Timetable AI — Mobile

React Native (Expo SDK 58 + expo-router) client for the Timetable AI backend.

Flow: **photo → AI extraction → review & fix → add to phone calendar**.

## Screens

| Route | What it does |
| --- | --- |
| `app/index.tsx` | Take a photo or pick from gallery, choose semester dates, upload |
| `app/job/[id].tsx` | Polls the job; shows processing, review/edit (NEEDS_CONFIRMATION), result (COMPLETED) or error |

On the result screen:
- **Add to my calendar** writes weekly recurring events (15 min reminder) into a dedicated
  "Timetable AI" calendar on the phone. Re-importing replaces that calendar, so no duplicates.
- **Share .ics** downloads the backend-generated `.ics` and opens the share sheet.

## Run it

1. Start PostgreSQL, LM Studio and the Spring Boot backend (`backend/timetable`) on your laptop.
2. Phone and laptop on the same Wi-Fi.
3. ```bash
   cd mobile
   npm install
   npx expo start
   ```
4. Scan the QR code with Expo Go.

The app calls `http://<your-laptop-LAN-IP>:8080` automatically (taken from the Expo dev server
address). To point somewhere else, create `mobile/.env`:

```env
EXPO_PUBLIC_API_URL=http://192.168.1.20:8080
```

If requests time out, allow port 8080 through your laptop firewall.

## Notes

- Images are downscaled to 2000 px wide and re-encoded as JPEG before upload (faster local
  inference, and matches the `image/jpeg` data URL the backend sends to LM Studio).
- Calendar uses `expo-calendar/legacy` because the new object API doesn't run in Expo Go yet.
- For a store build the backend must be hosted on HTTPS — LM Studio on a laptop is dev-only.

## Scripts

```bash
npm run typecheck   # tsc --noEmit
npx expo export     # verify the bundle builds
```
