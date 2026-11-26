/**
 * API base URL. EXPO_PUBLIC_API_URL is inlined at bundle time.
 * Default targets the Android emulator's alias for the host machine; on a real phone set it to
 * http://<your-PC-LAN-IP>:3000/api/v1 (see README).
 */
export const API_BASE = (process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:3000/api/v1').replace(/\/$/, '');

/** Demo-login buttons on the login screen (dev builds only, API rejects them in production). */
export const SHOW_DEMO = __DEV__;
