/**
 * @format
 */

import { AppRegistry, Alert } from 'react-native';
import App from './App';
import { name as appName } from './app.json';

// Surface fatal JS errors as an on-screen alert (release builds otherwise die
// silently). Helps diagnose startup crashes without a tethered logcat.
if (global.ErrorUtils && global.ErrorUtils.setGlobalHandler) {
  const prev = global.ErrorUtils.getGlobalHandler && global.ErrorUtils.getGlobalHandler();
  global.ErrorUtils.setGlobalHandler((e, isFatal) => {
    try {
      Alert.alert('App error', (isFatal ? '[FATAL] ' : '') + (e && (e.message || String(e))));
    } catch (_) {}
    if (prev) prev(e, isFatal);
  });
}

// Background / quit-state FCM handler. Registered defensively — if the native
// Firebase module isn't ready, we must not let it crash app startup. The server
// sends a combined notification+data message, so Android auto-displays the tray
// notification; tapping it is routed via pushService (getInitialNotification /
// onNotificationOpenedApp).
try {
  const { getApp } = require('@react-native-firebase/app');
  const { getMessaging, setBackgroundMessageHandler } = require('@react-native-firebase/messaging');
  setBackgroundMessageHandler(getMessaging(getApp()), async () => {});
} catch (e) {
  console.log('[fcm] background handler init skipped:', e && e.message);
}

AppRegistry.registerComponent(appName, () => App);
