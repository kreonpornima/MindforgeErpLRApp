// Navigation ref so non-React code (FCM push handlers) can navigate.
import { createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

// Queue a navigation until the container is ready (push may arrive during boot).
let pending = null;

export function navigate(name, params) {
  if (navigationRef.isReady()) {
    navigationRef.navigate(name, params);
  } else {
    pending = { name, params };
  }
}

export function flushPendingNavigation() {
  if (pending && navigationRef.isReady()) {
    const { name, params } = pending;
    pending = null;
    navigationRef.navigate(name, params);
  }
}
