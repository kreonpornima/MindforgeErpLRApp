import { ToastAndroid, Platform, Alert } from 'react-native';

class ToastService {
  show(message, duration = ToastAndroid.SHORT) {
    if (Platform.OS === 'android') {
      ToastAndroid.show(message, duration);
    } else {
      // For iOS, we'll use a simple alert or you can use a custom toast library
      Alert.alert('Info', message);
    }
  }

  showLong(message) {
    this.show(message, ToastAndroid.LONG);
  }
}

// Create singleton instance
export const toastService = new ToastService();
