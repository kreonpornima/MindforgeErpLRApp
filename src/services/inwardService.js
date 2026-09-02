import { apiService } from './apiService';
import { storageService } from './storageService';
import { API_CONFIG } from '../config/api';

// Column casing is not consistent across these SPs — app_Stkchk_checker returns
// `checker`/`checkerid` while app_Stkchk_godown returns `Godown`/`Godownid`.
// Match on the lower-cased name so either spelling works.
const col = (item, base) => {
  if (!item) return undefined;
  const k = Object.keys(item).find(x => x.toLowerCase() === base);
  return k ? item[k] : undefined;
};

export const inwardService = {
  // Fetch Register Data (case = 25)
  fetchRegisterData: async () => {
    try {
      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.INWARD_FETCH_REGISTER,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
      };

      console.log('Fetching Register Data with params:', params);

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      const formattedData = result.data.map(item => ({
        label: col(item, 'reg') || 'Unknown Register',
        value: col(item, 'regid'),
      }));

      return {
        success: true,
        data: formattedData,
        message: result.msg || 'Register data fetched successfully',
      };
    } catch (error) {
      console.error('Fetch Register Data Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch register data',
        data: [],
      };
    }
  },

  // Fetch Party Data (case = 26)
  fetchPartyData: async () => {
    try {
      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.INWARD_FETCH_PARTY,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
      };

      console.log('Fetching Inward Party Data with params:', params);

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      const formattedData = result.data.map(item => ({
        label: col(item, 'party') || 'Unknown Party',
        value: col(item, 'partyid'),
      }));

      return {
        success: true,
        data: formattedData,
        message: result.msg || 'Party data fetched successfully',
      };
    } catch (error) {
      console.error('Fetch Inward Party Data Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch party data',
        data: [],
      };
    }
  },

  // Fetch Checker Data (case = 27)
  fetchCheckerData: async () => {
    try {
      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.INWARD_FETCH_CHECKER,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
      };

      console.log('Fetching Checker Data with params:', params);

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      const formattedData = result.data.map(item => ({
        label: col(item, 'checker') || 'Unknown Checker',
        value: col(item, 'checkerid'),
      }));

      return {
        success: true,
        data: formattedData,
        message: result.msg || 'Checker data fetched successfully',
      };
    } catch (error) {
      console.error('Fetch Checker Data Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch checker data',
        data: [],
      };
    }
  },

  // Fetch Godown Data (case = 28)
  fetchGodownData: async () => {
    try {
      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.INWARD_FETCH_GODOWN,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
      };

      console.log('Fetching Godown Data with params:', params);

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      const formattedData = result.data.map(item => ({
        label: col(item, 'godown') || 'Unknown Godown',
        value: col(item, 'godownid'),
      }));

      return {
        success: true,
        data: formattedData,
        message: result.msg || 'Godown data fetched successfully',
      };
    } catch (error) {
      console.error('Fetch Godown Data Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch godown data',
        data: [],
      };
    }
  },

  // Fetch Stock Checker Data (case = 33)
  fetchStockCheckerData: async () => {
    try {
      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.STOCK_FETCH_CHECKER,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
      };

      console.log('Fetching Stock Checker Data with params:', params);

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      const formattedData = result.data.map(item => ({
        label: col(item, 'checker') || 'Unknown Checker',
        value: col(item, 'checkerid'),
      }));

      return {
        success: true,
        data: formattedData,
        message: result.msg || 'Checker data fetched successfully',
      };
    } catch (error) {
      console.error('Fetch Stock Checker Data Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch checker data',
        data: [],
      };
    }
  },

  // Fetch Stock Godown Data (case = 34)
  fetchStockGodownData: async () => {
    try {
      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.STOCK_FETCH_GODOWN,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
      };

      console.log('Fetching Stock Godown Data with params:', params);

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      const formattedData = result.data.map(item => ({
        label: col(item, 'godown') || 'Unknown Godown',
        value: col(item, 'godownid'),
      }));

      return {
        success: true,
        data: formattedData,
        message: result.msg || 'Godown data fetched successfully',
      };
    } catch (error) {
      console.error('Fetch Stock Godown Data Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch godown data',
        data: [],
      };
    }
  },

  // Fetch Stock Rack Data (case = 35)
  fetchStockRackData: async () => {
    try {
      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.STOCK_FETCH_RACK,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
      };

      console.log('Fetching Stock Rack Data with params:', params);

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      const formattedData = result.data.map(item => ({
        label: col(item, 'rack') || 'Unknown Rack',
        value: col(item, 'rackid'),
      }));

      return {
        success: true,
        data: formattedData,
        message: result.msg || 'Rack data fetched successfully',
      };
    } catch (error) {
      console.error('Fetch Stock Rack Data Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch rack data',
        data: [],
      };
    }
  },

  // Scan Barcode (case = 29)
  scanBarcode: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.INWARD_SCAN_BARCODE,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        uniqueids: '',
        barcode: data.barcode,
        formvalues: data.formvalues,
      };

      console.log('Inward barcode scan data:', submissionData);

      const result = await apiService.makeApiCall(
        'getMFAPI.php',
        submissionData,
      );

      return {
        success: true,
        data: result.data,
        message: result.msg || '',
      };
    } catch (error) {
      console.error('Inward barcode scan error:', error);
      throw error;
    }
  },

  // Remove selected scanned barcodes (case = 46, type = inwardchecking)
  removeBarcodes: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'inwardchecking',
        case: '46',
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        barcode: data?.barcode ?? '',
      };

      console.log('Inward Checking remove barcodes data:', submissionData);

      const result = await apiService.makeApiCall(
        'getMFAPI.php',
        submissionData,
      );

      return {
        success: true,
        data: result.data,
        message: result.msg || '',
      };
    } catch (error) {
      console.error('Inward Checking barcode remove error:', error);
      throw error;
    }
  },

  // Clear all scanned barcodes (case = 47, type = inwardchecking)
  removeAllBarcodes: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'inwardchecking',
        case: '47',
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        barcode: data?.barcode ?? '',
      };

      console.log('Inward Checking clear all barcodes data:', submissionData);

      const result = await apiService.makeApiCall(
        'getMFAPI.php',
        submissionData,
      );

      return {
        success: true,
        data: result.data,
        message: result.msg || '',
      };
    } catch (error) {
      console.error('Inward Checking barcode clear error:', error);
      throw error;
    }
  },

  // Save Inward Details (case = 30)
  saveInwardDetails: async formData => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.INWARD_SAVE,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId,
        entryno: formData.entryno,
        formvalues: formData.formvalues,
      };

      console.log('Saving Inward Details with data:', submissionData);

      const result = await apiService.makeApiCall(
        'getMFAPI.php',
        submissionData,
      );
      console.log('result==', result);

      return {
        success: true,
        data: result.data,
        message: result.msg || 'Inward details saved successfully',
      };
    } catch (error) {
      console.error('Save Inward Details Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to save inward details',
      };
    }
  },
};
