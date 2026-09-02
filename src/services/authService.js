import { apiService } from './apiService';
import { storageService } from './storageService';
import { API_CONFIG } from '../config/api';
import { axiosApiService } from './axiosApiService'; // Import axios service
import { xhrService } from './xhrApiService'; // Fallback service
import { registerDeviceForUser } from './pushService'; // 2FA: enroll this phone

class AuthService {
  constructor() {
    this.useFallback = false;
  }

  async makeRequest(serviceMethod, ...args) {
    // Try axios first, then fallback to XHR if needed
    if (!this.useFallback) {
      try {
        const result = await serviceMethod.call(axiosApiService, ...args);

        // If we get a network error with axios, switch to fallback
        if (!result.success && result.error.includes('Network')) {
          console.log('🔄 Switching to XHR fallback due to network error');
          this.useFallback = true;
          return await serviceMethod.call(xhrService, ...args);
        }

        return result;
      } catch (error) {
        console.log('🔄 Switching to XHR fallback due to exception');
        this.useFallback = true;
        return await serviceMethod.call(xhrService, ...args);
      }
    } else {
      // Use fallback service
      return await serviceMethod.call(xhrService, ...args);
    }
  }

  async checkUserExists(username) {
    if (!username || username.trim() === '') {
      return {
        success: false,
        error: 'Please enter username or mobile number',
        type: null,
        label: null,
      };
    }

    const result = await this.makeRequest(
      this.useFallback
        ? xhrService.checkUserExists
        : axiosApiService.checkUserExists,
      username,
    );

    if (result.success) {
      return {
        success: true,
        error: null,
        type: result.data?.type || API_CONFIG.LOGIN_TYPES.PASSWORD,
        label: result.data?.label || 'Enter Password',
        message: result.data?.msg || '',
        // Temp: when Telegram is down, case 1 returns the OTP directly.
        otp: result.data?.otp || null,
      };
    }

    return result;
  }

  async login(username, credential, type) {
    if (!username || !credential) {
      return {
        success: false,
        error: 'Please enter all required fields',
        data: null,
      };
    }

    const result = await this.makeRequest(
      this.useFallback ? xhrService.login : axiosApiService.login,
      username,
      credential,
      type,
    );

    if (result.success && result.data) {
      const storageSuccess = await storageService.setUserData(result.data);

      // 2FA: register this phone as an approval device (best-effort, non-blocking).
      registerDeviceForUser(result.data?.user_id).catch(() => {});

      if (storageSuccess) {
        return {
          success: true,
          error: null,
          data: result.data,
          message: result.data?.msg || '',
        };
      } else {
        return {
          success: false,
          error: 'Failed to save user data',
          data: null,
        };
      }
    }

    return result;
  }

  // Test connection
  async testConnection() {
    console.log('🧪 Testing API connection with current service...');

    if (this.useFallback) {
      const result = await xhrService.checkUserExists('test@test.com');
      return {
        method: 'XHR',
        success: result.success,
        error: result.error,
      };
    } else {
      const result = await axiosApiService.testAPIConnection();
      return {
        method: 'Axios',
        success: result.success,
        error: result.error,
      };
    }
  }

  async logout() {
    return await storageService.logout();
  }

  async checkAuthStatus() {
    return await storageService.isUserLoggedIn();
  }

  async getCurrentUser() {
    return await storageService.getUserData();
  }

  validateUsername(username) {
    // Accept both email and mobile numbers
    if (!username) return false;

    const trimmedUsername = username.trim();

    // Check if it's a mobile number (digits only, 6-15 digits)
    if (/^\d{6,15}$/.test(trimmedUsername)) {
      return true;
    }

    // Check if it's an email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(trimmedUsername);
  }
}

// Create singleton instance
export const authService = new AuthService();
