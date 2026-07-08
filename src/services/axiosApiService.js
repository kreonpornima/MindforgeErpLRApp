import axios from 'axios';
import { Platform } from 'react-native';
import { API_CONFIG } from '../config/api';

// For Android SSL issues
class AxiosApiService {
  constructor() {
    this.baseURL = API_CONFIG.BASE_URL;
    this.setupAxios();
  }

  setupAxios() {
    // Android-specific configuration to handle SSL issues
    const androidConfig =
      Platform.OS === 'android'
        ? {
            // Bypass SSL verification for testing (remove in production)
            httpsAgent: undefined,
            // Additional Android-specific settings
            validateStatus: function (status) {
              return status >= 200 && status < 500; // Accept 4xx as valid responses
            },
          }
        : {};

    this.axiosInstance = axios.create({
      baseURL: this.baseURL,
      timeout: 45000, // Increased timeout for Android
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': 'ReactNativeApp/1.0.0',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
      ...androidConfig,
    });

    // Enhanced request interceptor for Android
    this.axiosInstance.interceptors.request.use(
      config => {
        console.log('🔄 API Request:', {
          url: `${config.baseURL}${config.url}`,
          method: config.method,
          params: config.params,
          platform: Platform.OS,
        });

        // Android-specific modifications
        if (Platform.OS === 'android') {
          // Force fresh connection
          config.headers['Pragma'] = 'no-cache';
          config.headers['Expires'] = '0';
        }

        return config;
      },
      error => {
        console.error('❌ Request Setup Error:', error);
        return Promise.reject(this.normalizeError(error));
      },
    );

    // Enhanced response interceptor
    this.axiosInstance.interceptors.response.use(
      response => {
        console.log('✅ API Success:', {
          status: response.status,
          url: response.config.url,
        });
        return response;
      },
      error => {
        console.error('❌ API Error Details:', {
          message: error.message,
          code: error.code,
          response: error.response?.status,
          config: error.config?.url,
        });
        return Promise.reject(this.normalizeError(error));
      },
    );
  }

  normalizeError(error) {
    if (axios.isAxiosError(error)) {
      if (error.code === 'ERR_NETWORK') {
        return new Error(
          'Network connection failed. Please check your internet and try again.',
        );
      }
      if (error.code === 'ECONNABORTED') {
        return new Error(
          'Request timeout. Server is taking too long to respond.',
        );
      }
      if (error.response) {
        return new Error(
          error.response.data?.msg || `Server error: ${error.response.status}`,
        );
      }
    }
    return error;
  }

  async request(endpoint, params = {}) {
    try {
      console.log(`📡 API Call: ${endpoint}`, params);

      const response = await this.axiosInstance.get(`/${endpoint}`, {
        params: params,
        // Additional Android timeout
        timeout: Platform.OS === 'android' ? 45000 : 30000,
      });

      const data = response.data;
      console.log(`✅ API Success: ${endpoint}`, data);

      // Handle API response format (case 1 = check-user). Compare as string —
      // the case is sent as a number, so '===' against '1' would miss it and the
      // type/label/msg (incl. the Telegram-down OTP fallback) would be lost.
      if (String(params.case) === '1') {
        return {
          success: true,
          data: data,
          error: null,
        };
      }

      if (data.error !== 0) {
        throw new Error(data.msg || `API Error: ${data.error}`);
      }

      return {
        success: true,
        data: data.data || data,
        response: data,
        error: null,
      };
    } catch (error) {
      console.error(`💥 API Failed: ${endpoint}`, error.message);
      return {
        success: false,
        data: null,
        response: null,
        error: error.message,
      };
    }
  }

  // Test method to verify connection
  async testAPIConnection() {
    try {
      console.log('🧪 Testing API connection...');

      const testResponse = await this.axiosInstance.get('/general.php', {
        params: {
          case: 1,
          email: 'test@test.com',
        },
        timeout: 10000,
      });

      console.log('✅ API Connection Test Successful:', testResponse.status);
      return {
        success: true,
        status: testResponse.status,
        message: 'API connection successful',
      };
    } catch (error) {
      console.error('❌ API Connection Test Failed:', error.message);
      return {
        success: false,
        error: error.message,
        message: 'API connection failed: ' + error.message,
      };
    }
  }

  // Your existing methods
  async login(email, password) {
    const params = {
      case: API_CONFIG.GENERAL_CASES.LOGIN,
      email: email.trim(),
      pwd: password,
    };
    return await this.request(API_CONFIG.ENDPOINTS.GENERAL, params);
  }

  async checkUserExists(username) {
    const params = {
      case: API_CONFIG.GENERAL_CASES.CHECK_USER,
      email: username.trim(),
    };
    return await this.request(API_CONFIG.ENDPOINTS.GENERAL, params);
  }

  async postRequest(endpoint, data = {}) {
    try {
      const response = await this.axiosInstance.post(`/${endpoint}`, data);
      const responseData = response.data;

      if (responseData.error && responseData.error !== 0) {
        throw new Error(responseData.msg || 'API request failed');
      }

      return {
        success: true,
        data: responseData.data || responseData,
        response: responseData,
        error: null,
      };
    } catch (error) {
      return {
        success: false,
        data: null,
        response: null,
        error: error.message,
      };
    }
  }
}

export const axiosApiService = new AxiosApiService();
