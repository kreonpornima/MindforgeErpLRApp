// services/salesService.js
import { apiService } from './apiService';
import { storageService } from './storageService';
import { API_CONFIG } from '../config/api';

export const salesService = {
  // Fetch Party Data (case = 13)
  fetchPartyData: async () => {
    try {
      const userData = await storageService.getUserData();
      const regid = await storageService.getCurrentRegId();

      const params = {
        type: 'general.php',
        case: '13',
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
        case: '14',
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
        case: '15',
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
        case: '16', // Case for create sales challan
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
        case: '17', // Case for create sales challan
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
        case: '18', // Case for create sales challan
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        uniqueids: data.uniqueids,
        barcode: data.barcode,
        form: data.form,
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
      console.error('Barcode scan error:', error);
      throw error;
    }
  },

  removeBarcodes: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'general.php',
        case: '21', // Case for create sales challan
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        ...data,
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
      console.error('Barcode remove error:', error);
      throw error;
    }
  },

  removeAllBarcodes: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'general.php',
        case: '22', // Case for create sales challan
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        ...data,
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
      console.error('Barcode remove error:', error);
      throw error;
    }
  },

  saveOrderDetails: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'general.php',
        case: '19', // Case for create sales challan
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        ...data,
      };

      console.log('Submitting data:', submissionData);

      const result = await apiService.makeApiCall(
        'getMFAPI.php',
        submissionData,
      );

      // general.php initialises error=1 and only sets it to 0 on success, so a
      // failed save returns error=1 with an empty data array. Reporting
      // success:true regardless made the caller treat a failure as "success with
      // no rows" — which is how a save error surfaced as a generic
      // "Please try again" instead of the server's actual reason.
      const ok = result?.error === 0 || result?.error === '0';
      return {
        success: ok,
        data: result?.data || [],
        message:
          result?.msg ||
          result?.message ||
          (ok ? '' : 'The server rejected the save (no detail returned).'),
      };
    } catch (error) {
      console.error('Save order details error:', error);
      throw error;
    }
  },

  // Fetch already-scanned barcodes for a challan (case = 48)
  // Used to pre-fill the grid so the user can see existing entries and avoid duplicates.
  fetchSavedBarcodes: async data => {
    try {
      const userData = await storageService.getUserData();

      const submissionData = {
        type: 'general.php',
        case: '48',
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        Type: 'saleschallan',
        formvalues: data?.formvalues ?? '',
      };

      console.log('Fetching saved barcodes with data:', submissionData);

      const result = await apiService.makeApiCall(
        'getMFAPI.php',
        submissionData,
      );

      return {
        success: true,
        data: result.data || [],
        message: result.msg || '',
      };
    } catch (error) {
      console.error('Fetch saved barcodes error:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch saved barcodes',
        data: [],
      };
    }
  },

  // Fetch Consignee Data (case = 32)
  fetchConsigneeData: async () => {
    try {
      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.SALES_FETCH_CONSIGNEE,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId,
      };

      console.log('Fetching Consignee Data with params:', params);

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      const formattedData = result.data.map(item => ({
        label: item.consignee || item.name || item.label || 'Unknown Consignee',
        value: item.consigneeid || item.id || item.value,
      }));

      return {
        success: true,
        data: formattedData,
        message: result.msg || 'Consignee data fetched successfully',
      };
    } catch (error) {
      console.error('Fetch Consignee Data Error:', error);
      return {
        success: false,
        error: error.message || 'Failed to fetch consignee data',
        data: [],
      };
    }
  },
};
