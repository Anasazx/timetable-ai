import Constants from 'expo-constants';

/**
 * Backend base URL resolution:
 * 1. EXPO_PUBLIC_API_URL (set in .env) wins.
 * 2. In development, reuse the dev server's LAN host (the machine running
 *    `expo start`) on port 8080 — works when Spring Boot runs on the same laptop.
 * 3. Fallback for the Android emulator.
 */
function resolveApiUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, '');

  const hostUri = Constants.expoConfig?.hostUri; // e.g. "192.168.1.20:8081"
  if (hostUri) {
    const host = hostUri.split(':')[0];
    return `http://${host}:8080`;
  }

  return 'http://10.0.2.2:8080';
}

export const API_URL = resolveApiUrl();
export const TIMETABLES_URL = `${API_URL}/api/timetables`;

export const POLL_INTERVAL_MS = 2000;
export const MAX_IMAGE_WIDTH = 2000;
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
