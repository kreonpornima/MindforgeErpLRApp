// services/apiService.js
import { API_CONFIG } from '../config/api';
import { storageService } from './storageService';

class ApiService {
  // Base API call method
  async makeApiCall(endpoint, params = {}) {
    const baseURL = API_CONFIG.BASE_URL;
    const queryString = new URLSearchParams(params).toString();
    const url = `${baseURL}${endpoint}${queryString ? `?${queryString}` : ''}`;
    const tag = params.case ? `case=${params.case}` : endpoint;
    const startedAt = Date.now();

    console.log('════════════════════════════════');
    console.log(`📤 API REQUEST [${tag}]`);
    console.log(`   Method : GET`);
    console.log(`   URL    : ${url}`);
    console.log(`   Params :`, JSON.stringify(params, null, 2));
    console.log('────────────────────────────────');

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const elapsed = Date.now() - startedAt;

      if (!response.ok) {
        console.log(`📥 API RESPONSE ❌ [${tag}]  ${response.status}  ${elapsed}ms`);
        console.log('════════════════════════════════');
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();

      console.log(`📥 API RESPONSE ✅ [${tag}]  ${response.status}  ${elapsed}ms`);
      console.log(`   Body   :`, JSON.stringify(result, null, 2));
      console.log('════════════════════════════════');

      if (result.error !== 0) {
        throw new Error(result.msg || 'API Error');
      }

      return result;
    } catch (error) {
      console.log(`💥 API ERROR [${tag}]  ${error.message}`);
      console.log('════════════════════════════════');
      throw error;
    }
  }

  // Get companies
  async getCompanies() {
    const userData = await storageService.getUserData();

    const params = {
      type: 'general.php',
      case: '4',
      group_id: userData?.groupId || '10',
      UserID: userData?.userId || '1025',
      RegID: userData?.userData?.RegID || '30',
      role: userData?.role || '1',
      Category: userData?.category || '2',
    };

    return this.makeApiCall('getMFAPI.php', params);
  }

  // Get divisions based on company
  async getDivisions(companyId) {
    const userData = await storageService.getUserData();

    const params = {
      type: 'general.php',
      case: '4',
      group_id: userData?.groupId || '10',
      UserID: userData?.userId || '1025',
      RegID: userData?.userData?.RegID || '30',
      role: userData?.role || '1',
      Category: userData?.category || '2',
      CompanyID: companyId,
    };

    return this.makeApiCall('getMFAPI.php', params);
  }

  // Get years based on company and division
  async getYears(companyId, divisionId) {
    const userData = await storageService.getUserData();

    const params = {
      type: 'general.php',
      case: '4',
      group_id: userData?.groupId || '10',
      UserID: userData?.userId || '1025',
      RegID: userData?.userData?.RegID || '30',
      role: userData?.role || '1',
      Category: userData?.category || '2',
      CompanyID: companyId,
      DivisionID: divisionId,
    };

    return this.makeApiCall('getMFAPI.php', params);
  }
}

// Create singleton instance
export const apiService = new ApiService();
