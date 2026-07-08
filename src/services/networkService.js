import { Platform } from 'react-native';
import NetInfo from '@react-native-community/netinfo';

class NetworkService {
  async checkConnection() {
    try {
      const netInfo = await NetInfo.fetch();
      return {
        isConnected: netInfo.isConnected,
        isInternetReachable: netInfo.isInternetReachable,
        type: netInfo.type,
      };
    } catch (error) {
      console.error('Network check error:', error);
      return {
        isConnected: false,
        isInternetReachable: false,
        type: 'unknown',
      };
    }
  }

  async ensureConnection() {
    const connection = await this.checkConnection();

    if (!connection.isConnected) {
      throw new Error('No internet connection');
    }

    if (connection.isInternetReachable === false) {
      throw new Error('Internet is not reachable');
    }

    return true;
  }
}

export const networkService = new NetworkService();
