import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

/**
 * Resolves the Media Space API base URL.
 *
 * Priority:
 *  1. EXPO_PUBLIC_API_URL env var (set in .env or eas.json env)
 *  2. The Metro bundler host (works for simulators, emulators and devices on the same LAN)
 *  3. Platform defaults for standalone builds
 */
function resolveApiUrl(): string {
  const env = process.env.EXPO_PUBLIC_API_URL;
  if (env) {
    const url = env.replace(/\/+$/, '');
    // Android emulators can't reach the host's localhost — use the emulator alias.
    if (Platform.OS === 'android' && !Device.isDevice &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(url)) {
      return url.replace(/\/\/(localhost|127\.0\.0\.1)/, '//10.0.2.2');
    }
    return url;
  }

  const host = Constants.expoConfig?.hostUri?.split(':')[0];
  if (host) return `http://${host}:4000`;

  return Platform.OS === 'android' ? 'http://10.0.2.2:4000' : 'http://localhost:4000';
}

export const API_URL = resolveApiUrl();

/** Board images are stored as site-relative paths (e.g. /boards/02.jpg). */
export function boardImageUrl(image?: string | null): string | null {
  if (!image) return null;
  if (/^https?:\/\//i.test(image)) return image;
  return `${API_URL}${image.startsWith('/') ? image : `/${image}`}`;
}
