import { Platform } from 'react-native';
import { API_CONFIG } from '../config/api';

class XHRService {
  constructor() {
    this.baseURL = API_CONFIG.BASE_URL;
  }

  request(endpoint, params = {}) {
    return new Promise(resolve => {
      const queryParams = new URLSearchParams(params).toString();
      const url = `${this.baseURL}/${endpoint}?${queryParams}`;

      console.log('📡 XHR Request:', url);

      const xhr = new XMLHttpRequest();
      xhr.timeout = 45000;
      xhr.open('GET', url, true);
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.setRequestHeader('Accept', 'application/json');

      xhr.onreadystatechange = () => {
        if (xhr.readyState === 4) {
          if (xhr.status === 200) {
            try {
              const data = JSON.parse(xhr.responseText);
              console.log('✅ XHR Success:', data);

              if (String(params.case) === '1') {
                resolve({
                  success: true,
                  data: data,
                  error: null,
                });
                return;
              }

              if (data.error !== 0) {
                resolve({
                  success: false,
                  data: null,
                  error: data.msg || `API Error: ${data.error}`,
                });
                return;
              }

              resolve({
                success: true,
                data: data.data || data,
                response: data,
                error: null,
              });
            } catch (error) {
              resolve({
                success: false,
                data: null,
                error: 'Failed to parse response',
              });
            }
          } else {
            resolve({
              success: false,
              data: null,
              error: `HTTP Error: ${xhr.status}`,
            });
          }
        }
      };

      xhr.ontimeout = () => {
        resolve({
          success: false,
          data: null,
          error: 'Request timeout',
        });
      };

      xhr.onerror = () => {
        resolve({
          success: false,
          data: null,
          error: 'Network request failed',
        });
      };

      xhr.send();
    });
  }

  async checkUserExists(username) {
    const params = {
      case: API_CONFIG.CASES.CHECK_USER,
      email: username.trim(),
    };
    return await this.request(API_CONFIG.ENDPOINTS.GENERAL, params);
  }

  async login(username, password, type) {
    const params = {
      case: API_CONFIG.CASES.LOGIN,
      email: username.trim(),
      pwd: password,
      type: type,
    };
    return await this.request(API_CONFIG.ENDPOINTS.GENERAL, params);
  }
}

export const xhrService = new XHRService();
