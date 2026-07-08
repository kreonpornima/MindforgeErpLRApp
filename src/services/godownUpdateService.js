import { apiService } from './apiService';
import { storageService } from './storageService';
import { API_CONFIG } from '../config/api';

export const godownUpdateService = {
  // Fetch Godown Data (case = 43, DropdownType = 'from' | 'to')
  fetchGodownData: async dropdownType => {
    try {
      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.GODOWN_UPDATE_FETCH_GODOWN,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        DropdownType: dropdownType,
      };

      console.log(
        `Fetching ${dropdownType} Godown Data with params:`,
        params,
      );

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
      console.error(`Fetch ${dropdownType} Godown Data Error:`, error);
      return {
        success: false,
        error: error.message || 'Failed to fetch godown data',
        data: [],
      };
    }
  },

  // Scan Barcode for Godown Update
  scanBarcode: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.GODOWN_UPDATE_SCAN,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        Type: 'godown',
        uniqueids: data?.uniqueids ?? '',
        barcode: data?.barcode ?? '',
        formvalues: data?.formvalues ?? '',
      };

      console.log('Godown Update barcode scan data:', submissionData);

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
      console.error('Godown Update barcode scan error:', error);
      throw error;
    }
  },

  // Remove selected scanned barcodes (case = 46, type = godownupdateentry)
  removeBarcodes: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'godownupdateentry',
        case: '46',
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        barcode: data?.barcode ?? '',
      };

      console.log('Godown Update remove barcodes data:', submissionData);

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
      console.error('Godown Update barcode remove error:', error);
      throw error;
    }
  },

  // Clear all scanned barcodes (case = 47, type = godownupdateentry)
  removeAllBarcodes: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'godownupdateentry',
        case: '47',
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        barcode: data?.barcode ?? '',
      };

      console.log('Godown Update clear all barcodes data:', submissionData);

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
      console.error('Godown Update barcode clear error:', error);
      throw error;
    }
  },

  // Save Godown Update
  saveGodownUpdate: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.GODOWN_UPDATE_SAVE,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        Type: 'godown',
        entryno: data?.entryno ?? '',
        formvalues: data?.formvalues ?? '',
      };

      console.log('Saving Godown Update with data:', submissionData);

      const result = await apiService.makeApiCall(
        'getMFAPI.php',
        submissionData,
      );

      return {
        success: true,
        data: result.data,
        message: result.msg || 'Godown update saved successfully',
      };
    } catch (error) {
      console.error('Save Godown Update Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to save godown update',
      };
    }
  },
};
