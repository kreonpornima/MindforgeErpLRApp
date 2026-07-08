import { apiService } from './apiService';
import { storageService } from './storageService';
import { API_CONFIG } from '../config/api';

export const gatePassService = {
  // Fetch Mukadam Data (case = 40)
  fetchMukadamData: async () => {
    try {
      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.GATE_PASS_FETCH_MUKADAM,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
      };

      console.log('Fetching Mukadam Data with params:', params);

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      const formattedData = (result.data || []).map(item => ({
        label:
          item.party ||
          item.Mukadam ||
          item.mukadam ||
          item.name ||
          item.label ||
          'Unknown Mukadam',
        value:
          item.partyid ||
          item.Mukadamid ||
          item.mukadamid ||
          item.id ||
          item.value,
      }));

      return {
        success: true,
        data: formattedData,
        message: result.msg || 'Mukadam data fetched successfully',
      };
    } catch (error) {
      console.error('Fetch Mukadam Data Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch mukadam data',
        data: [],
      };
    }
  },

  // Scan Barcode (case = 41)
  scanBarcode: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.GATE_PASS_SCAN,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        uniqueids: data?.uniqueids ?? '',
        barcode: data?.barcode ?? '',
        formvalues: data?.formvalues ?? '',
      };

      console.log('Gate Pass barcode scan data:', submissionData);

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
      console.error('Gate Pass barcode scan error:', error);
      throw error;
    }
  },

  // Remove selected scanned barcodes (case = 46, type = gatepass)
  removeBarcodes: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'gatepass',
        case: '46',
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        barcode: data?.barcode ?? '',
      };

      console.log('Gate Pass remove barcodes data:', submissionData);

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
      console.error('Gate Pass barcode remove error:', error);
      throw error;
    }
  },

  // Clear all scanned barcodes (case = 47, type = gatepass)
  removeAllBarcodes: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'gatepass',
        case: '47',
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        barcode: data?.barcode ?? '',
      };

      console.log('Gate Pass clear all barcodes data:', submissionData);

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
      console.error('Gate Pass barcode clear error:', error);
      throw error;
    }
  },

  // Save Gate Pass (case = 42)
  saveGatePass: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.GATE_PASS_SAVE,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        entryno: data?.entryno ?? '',
        formvalues: data?.formvalues ?? '',
      };

      console.log('Saving Gate Pass with data:', submissionData);

      const result = await apiService.makeApiCall(
        'getMFAPI.php',
        submissionData,
      );

      return {
        success: true,
        data: result.data,
        message: result.msg || 'Gate pass saved successfully',
      };
    } catch (error) {
      console.error('Save Gate Pass Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to save gate pass',
      };
    }
  },
};
