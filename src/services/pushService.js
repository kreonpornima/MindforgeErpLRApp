// =============================================================
// Push / 2FA approval service.
//
// Responsibilities:
//   1. Ask for notification permission + fetch the FCM device token.
//   2. Register that token against the logged-in user so the server can
//      push web-sign-in approvals to this phone  (POST /2fa/register-device).
//   3. Route an incoming "signin_approval" push to SignInApprovalScreen,
//      whether the app is foreground, background, or was launched by the tap.
//   4. Submit the tapped number back to the server  (POST /2fa/respond).
//
// Uses @react-native-firebase/messaging only (no notifee) — the server sends
// a combined notification+data message, so Android shows the tray notification
// automatically when the app is backgrounded/quit.
// =============================================================
import { Platform, PermissionsAndroid, Alert } from 'react-native';
import { getApp } from '@react-native-firebase/app';
import {
  getMessaging,
  requestPermission as fbRequestPermission,
  getToken as fbGetToken,
  onMessage as fbOnMessage,
  onNotificationOpenedApp as fbOnNotificationOpenedApp,
  getInitialNotification as fbGetInitialNotification,
  onTokenRefresh as fbOnTokenRefresh,
  AuthorizationStatus,
} from '@react-native-firebase/messaging';
import { API_CONFIG, STORAGE_KEYS } from '../config/api';
import { storageService } from './storageService';
import { navigate } from '../navigation/navigationRef';

const fbMessaging = getMessaging(getApp());

const TFA = API_CONFIG.TWO_FA_BASE;

// While testing enrollment this showed the outcome on-screen so failures were
// visible without a tethered logcat. Off for release — enrollment is best-effort
// and silent; the console.log calls below still carry the same detail.
// Set to true to bring the on-screen alerts back while debugging.
const DEBUG_2FA = false;
function dbg(title, msg) { if (DEBUG_2FA) { try { Alert.alert(title, String(msg)); } catch (_) {} } }

// ---- permission + token ----------------------------------------------------
async function requestPermission() {
  try {
    if (Platform.OS === 'android' && Platform.Version >= 33) {
      await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    }
    const status = await fbRequestPermission(fbMessaging);
    return (
      status === AuthorizationStatus.AUTHORIZED ||
      status === AuthorizationStatus.PROVISIONAL
    );
  } catch (e) {
    console.log('[push] permission error', e?.message);
    return false;
  }
}

async function getToken() {
  try {
    return await fbGetToken(fbMessaging);
  } catch (e) {
    console.log('[push] getToken error', e?.message);
    return null;
  }
}

// ---- register this device against the logged-in user -----------------------
export async function registerDeviceForUser(userId) {
  let stage = 'start';
  try {
    if (!userId) { dbg('2FA enroll', 'No user id available — cannot register this device.'); return; }
    // Ask for notification permission, but do NOT block registration on it —
    // the FCM token works without display permission; only the tray banner needs it.
    stage = 'permission';
    const granted = await requestPermission();
    stage = 'token';
    const token = await getToken();
    if (!token) {
      dbg('2FA enroll failed', `Could not get an FCM token (permission granted=${granted}).\nLikely Firebase/Play Services not ready on this device.`);
      return;
    }
    stage = 'register';
    const res = await fetch(`${TFA}/register-device`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: String(userId),
        fcmToken: token,
        platform: Platform.OS,
        label: `${Platform.OS} ${Platform.Version}`,
      }),
    });
    const bodyTxt = await res.text().catch(() => '');
    dbg(
      res.ok ? '2FA enrolled ✓' : '2FA enroll HTTP error',
      `user=${userId}\nHTTP ${res.status}\ntoken ${String(token).slice(0, 16)}…\n${bodyTxt.slice(0, 120)}`,
    );
    console.log('[push] device registered for user', userId, res.status);
  } catch (e) {
    dbg('2FA enroll error', `stage=${stage}\n${e && (e.message || String(e))}`);
    console.log('[push] registerDevice error', e?.message);
  }
}

// Register using whatever user is already stored (boot + token-refresh paths).
async function registerStoredUser() {
  const uid = await storageService.getItem(STORAGE_KEYS.USER_ID);
  if (uid) await registerDeviceForUser(uid);
}

// ---- submit the tapped number ----------------------------------------------
export async function respondToChallenge(challengeId, selected) {
  const res = await fetch(`${TFA}/respond`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ challengeId, selected }),
  });
  return res.json();
}

// ---- route an approval push to the screen ----------------------------------
function openApproval(data) {
  if (!data || data.type !== 'signin_approval') return;
  const options = String(data.options || '')
    .split(',')
    .map(s => parseInt(s, 10))
    .filter(n => !Number.isNaN(n));
  navigate('SignInApprovalScreen', {
    challengeId: data.challengeId,
    options,
    ip: data.ip || '',
    userName: data.userName || '',
    ts: data.ts || '',
  });
}

// ---- wire up all listeners (call once at app start) ------------------------
export function initPushHandlers() {
  // Enroll an already-logged-in user on app open (fresh logins enroll via
  // authService.login; this covers remembered sessions that skip the login screen).
  registerStoredUser();

  // Foreground data/notification message.
  const unsubMsg = fbOnMessage(fbMessaging, remoteMessage => {
    openApproval(remoteMessage?.data);
  });

  // User tapped the notification while app was backgrounded.
  const unsubOpen = fbOnNotificationOpenedApp(fbMessaging, remoteMessage => {
    openApproval(remoteMessage?.data);
  });

  // App launched from a quit state by tapping the notification.
  fbGetInitialNotification(fbMessaging).then(remoteMessage => {
    if (remoteMessage) openApproval(remoteMessage.data);
  });

  // Token rotated → re-register for the stored user.
  const unsubRefresh = fbOnTokenRefresh(fbMessaging, () => {
    registerStoredUser();
  });

  return () => { unsubMsg(); unsubOpen(); unsubRefresh(); };
}
