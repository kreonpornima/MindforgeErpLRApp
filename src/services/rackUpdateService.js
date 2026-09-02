import { apiService } from './apiService';
import { storageService } from './storageService';
import { API_CONFIG } from '../config/api';

export const rackUpdateService = {
  // Case 48 — already-scanned rows for this user (app_add_sp). Called when the
  // module opens so the grid shows anything left staged in ord_barscan from a
  // previous session. Same contract as salesService.fetchSavedBarcodes.
  fetchSavedBarcodes: async ({ formvalues = '' } = {}) => {
    try {
      const userData = await storageService.getUserData();
      const params = {
        type: 'general.php',
        case: '48',
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        Type: 'rackupdate',
        formvalues,
      };
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      return { success: true, data: result.data || [] };
    } catch (e) {
      console.warn('[rackUpdate] fetchSavedBarcodes failed:', e.message);
      return { success: false, data: [] };
    }
  },

  // Fetch Godown Data (case = 43, DropdownType = 'godown')
  fetchGodownData: async () => {
    try {
      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.RACK_UPDATE_FETCH,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        DropdownType: 'godown',
      };

      console.log('Fetching Godown Data (Rack Update) with params:', params);

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      const formattedData = (result.data || []).map(item => ({
        label:
          item.godown ||
          item.Godown ||
          item.name ||
          item.label ||
          'Unknown Godown',
        value: item.godownid || item.Godownid || item.id || item.value,
      }));

      return {
        success: true,
        data: formattedData,
        message: result.msg || 'Godown data fetched successfully',
      };
    } catch (error) {
      console.error('Fetch Godown Data (Rack Update) Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch godown data',
        data: [],
      };
    }
  },

  // Fetch Rack Data (case = 43, DropdownType = 'rackno')
  fetchRackData: async godownId => {
    try {
      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.RACK_UPDATE_FETCH,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        DropdownType: 'rackno',
        godownid: godownId ?? '',
      };

      console.log('Fetching Rack Data (Rack Update) with params:', params);

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      const formattedData = (result.data || []).map(item => ({
        label:
          item.rack || item.Rack || item.name || item.label || 'Unknown Rack',
        value: item.rackid || item.Rackid || item.id || item.value,
      }));

      return {
        success: true,
        data: formattedData,
        message: result.msg || 'Rack data fetched successfully',
      };
    } catch (error) {
      console.error('Fetch Rack Data (Rack Update) Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch rack data',
        data: [],
      };
    }
  },

  // Scan Barcode for Rack Update
  scanBarcode: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.RACK_UPDATE_SCAN,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        Type: 'rack',
        uniqueids: data?.uniqueids ?? '',
        barcode: data?.barcode ?? '',
        formvalues: data?.formvalues ?? '',
      };

      console.log('Rack Update barcode scan data:', submissionData);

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
      console.error('Rack Update barcode scan error:', error);
      throw error;
    }
  },

  // Remove selected scanned barcodes (case = 46, type = rackupdate)
  removeBarcodes: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'rackupdate',
        case: '46',
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        barcode: data?.barcode ?? '',
      };

      console.log('Rack Update remove barcodes data:', submissionData);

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
      console.error('Rack Update barcode remove error:', error);
      throw error;
    }
  },

  // Clear all scanned barcodes (case = 47, type = rackupdate)
  removeAllBarcodes: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'rackupdate',
        case: '47',
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        barcode: data?.barcode ?? '',
      };

      console.log('Rack Update clear all barcodes data:', submissionData);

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
      console.error('Rack Update barcode clear error:', error);
      throw error;
    }
  },

  // Save Rack Update
  saveRackUpdate: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.RACK_UPDATE_SAVE,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        Type: 'rack',
        entryno: data?.entryno ?? '',
        formvalues: data?.formvalues ?? '',
      };

      console.log('Saving Rack Update with data:', submissionData);

      const result = await apiService.makeApiCall(
        'getMFAPI.php',
        submissionData,
      );

      return {
        success: true,
        data: result.data,
        message: result.msg || 'Rack update saved successfully',
      };
    } catch (error) {
      console.error('Save Rack Update Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to save rack update',
      };
    }
  },
};
