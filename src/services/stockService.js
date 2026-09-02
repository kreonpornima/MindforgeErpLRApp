// services/salesService.js
import { apiService } from './apiService';
import { storageService } from './storageService';
import { API_CONFIG } from '../config/api';

export const stockService = {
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
        Type: 'stockchecking',
        formvalues,
      };
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      return { success: true, data: result.data || [] };
    } catch (e) {
      console.warn('[stock] fetchSavedBarcodes failed:', e.message);
      return { success: false, data: [] };
    }
  },

  // Fetch Party Data (case = 13)
  fetchPartyData: async () => {
    try {
      const userData = await storageService.getUserData();
      const regid = await storageService.getCurrentRegId();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.FETCH_PARTY_DATA,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
      };

      console.log('Fetching Party Data with params:', params);

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      // Transform API response to dropdown format
      const formattedData = result.data.map(item => ({
        label: item.party || item.name || item.label || 'Unknown Party',
        value: item.partyid || item.id || item.value,
      }));

      return {
        success: true,
        data: formattedData,
        message: result.msg || 'Party data fetched successfully',
      };
    } catch (error) {
      console.error('Fetch Party Data Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch party data',
        data: [],
      };
    }
  },

  // Fetch Order No Data (case = 14) - requires partyId
  fetchOrderNoData: async partyId => {
    try {
      if (!partyId) {
        return {
          success: true,
          data: [],
          message: 'Party ID is required',
        };
      }

      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.FETCH_ORDER_NO,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        partyid: partyId,
      };

      console.log('Fetching Order No Data with params:', params);

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      // Transform API response to dropdown format
      const formattedData = result.data.map(item => ({
        label: item.entryno || item.name || item.label || 'Unknown Order',
        value: item.entryno || item.id || item.value,
      }));

      return {
        success: true,
        data: formattedData,
        message: result.msg || 'Order data fetched successfully',
      };
    } catch (error) {
      console.error('Fetch Order Data Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch order data',
        data: [],
      };
    }
  },

  // Fetch Entry No Data (case = 15) - requires partyId
  fetchEntryNoData: async partyId => {
    try {
      if (!partyId) {
        return {
          success: true,
          data: [],
          message: 'Party ID is required',
        };
      }

      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.FETCH_ENTRY_NO,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        partyid: partyId,
      };

      console.log('Fetching Entry No Data with params:', params);

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      // Transform API response to dropdown format
      const formattedData = result.data.map(item => ({
        label: item.entryno || item.name || item.label || 'Unknown Entry',
        value: item.entryno || item.id || item.value,
      }));

      return {
        success: true,
        data: formattedData,
        message: result.msg || 'Entry data fetched successfully',
      };
    } catch (error) {
      console.error('Fetch Entry Data Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch entry data',
        data: [],
      };
    }
  },

  // Submit sales challan
  submitSalesChallan: async formData => {
    try {
      const userData = await storageService.getUserData();

      // Prepare the data for submission
      const submissionData = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.SUBMIT_SALES_CHALLAN,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        partyid: formData.partyid,
        orderno: Array.isArray(formData.orderno)
          ? formData.orderno.join(',')
          : formData.orderno,
        //...formData,
      };

      console.log('Submitting Sales Challan with data:', submissionData);

      const result = await apiService.makeApiCall(
        'getMFAPI.php',
        submissionData,
      );

      return {
        success: true,
        data: result.data,
        message: result.msg || 'Sales challan submitted successfully',
      };
    } catch (error) {
      console.error('Submit Sales Challan Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to submit sales challan',
      };
    }
  },

  submitOrderNoData: async formData => {
    try {
      const userData = await storageService.getUserData();

      console.log('formData==', formData);
      // Prepare the data for submission
      const submissionData = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.SUBMIT_ORDER_DATA,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        ordernos: Array.isArray(formData.ordernos)
          ? formData.ordernos.join(',')
          : formData.ordernos,
        uniqueids: Array.isArray(formData.uniqueids)
          ? formData.uniqueids.join(',')
          : formData.uniqueids,
        party: formData.party,
        entryno: formData.entryno,
        //...formData,
      };

      console.log('Submitting Sales Challan with data:', submissionData);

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
      console.error('Submit Sales Challan Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to submit sales challan',
      };
    }
  },

  scanBarcode: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.SCAN_BARCODE,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        uniqueids: data.uniqueids,
        barcode: data.barcode,
        formvalues: data.formvalues,
      };

      console.log('barcode data:', submissionData);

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
      console.error('Barcode scan error:', error);
      throw error;
    }
  },

  // Remove selected scanned barcodes (case = 46, type = stockchecking)
  removeBarcodes: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'stockchecking',
        case: '46',
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        barcode: data?.barcode ?? '',
      };

      console.log('Stock Checking remove barcodes data:', submissionData);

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
      console.error('Stock Checking barcode remove error:', error);
      throw error;
    }
  },

  // Clear all scanned barcodes (case = 47, type = stockchecking)
  removeAllBarcodes: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'stockchecking',
        case: '47',
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        barcode: data?.barcode ?? '',
      };

      console.log('Stock Checking clear all barcodes data:', submissionData);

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
      console.error('Stock Checking barcode clear error:', error);
      throw error;
    }
  },

  saveOrderDetails: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.SAVE_ORDER_DETAILS,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        entryno: data?.entryno ?? '',
        formvalues: data?.formvalues ?? '',
      };

      console.log('Submitting data:', submissionData);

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
      console.error('Barcode scan error:', error);
      throw error;
    }
  },
};
