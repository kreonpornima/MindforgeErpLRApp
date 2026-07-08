// Finish Issue to Job Work service (Lobson, web form 8033).
// Mirrors the Stock-Checking flow but with its own SPs:
//   fetchProcess()    → case 66  app_issjob_process   (session)
//   fetchTransport()  → case 67  app_issjob_transport (session)
//   fetchDelat()      → case 68  app_issjob_delat     (session)
//   scanBarcode(...)  → case 69  app_issjob_scan      (barcode, uniqueids, form)
//   save(...)         → case 70  app_issjob_save      (entryno, formvalues)
import { apiService } from './apiService';
import { storageService } from './storageService';
import { API_CONFIG } from '../config/api';

async function baseParams(extra = {}) {
  const userData = await storageService.getUserData();
  return {
    type: 'general.php',
    RegID:
      (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
    user_id: userData?.userId || userData?.user_id,
    ...extra,
  };
}

const pick = (o, ks) => ks.map(k => o[k]).find(v => v != null);

// Shared mapper for the three header dropdowns ({ label, value }).
const toOptions = (rows, labelKeys, idKeys) =>
  (rows || []).map(x => ({
    label: String(pick(x, labelKeys) ?? 'Unknown'),
    value: pick(x, idKeys) ?? '',
  }));

export const issJobService = {
  // Case 66 — Process list (app_issjob_process)
  fetchProcess: async () => {
    try {
      const params = await baseParams({ case: API_CONFIG.GENERAL_CASES.ISSJOB_PROCESS });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      return {
        success: true,
        data: toOptions(result.data, ['process', 'Process', 'party', 'name', 'label'],
          ['processid', 'ProcessId', 'partyid', 'id', 'value']),
      };
    } catch (e) {
      console.warn('[issJob] fetchProcess failed:', e.message);
      return { success: false, data: [] };
    }
  },

  // Case 67 — Transport list (app_issjob_transport)
  fetchTransport: async () => {
    try {
      const params = await baseParams({ case: API_CONFIG.GENERAL_CASES.ISSJOB_TRANSPORT });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      return {
        success: true,
        data: toOptions(result.data, ['transport', 'Transport', 'name', 'label'],
          ['transportid', 'TransportId', 'id', 'value']),
      };
    } catch (e) {
      console.warn('[issJob] fetchTransport failed:', e.message);
      return { success: false, data: [] };
    }
  },

  // Case 68 — Delivery At list (app_issjob_delat)
  fetchDelat: async () => {
    try {
      const params = await baseParams({ case: API_CONFIG.GENERAL_CASES.ISSJOB_DELAT });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      return {
        success: true,
        data: toOptions(result.data, ['delat', 'deliveryat', 'DeliveryAt', 'name', 'label'],
          ['delatid', 'deliveryatid', 'id', 'value']),
      };
    } catch (e) {
      console.warn('[issJob] fetchDelat failed:', e.message);
      return { success: false, data: [] };
    }
  },

  // Case 69 — validate + stage one scanned barcode (app_issjob_scan).
  // Returns the raw row (Barcode/Quality/Design/Shade/RecQty/Pcs/Rate/Lotno/Grade…)
  // so the dynamic grid can render whatever columns the SP exposes.
  scanBarcode: async ({ barcode, uniqueids = '', form = '' }) => {
    try {
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.ISSJOB_SCAN,
        barcode,
        uniqueids: Array.isArray(uniqueids) ? uniqueids.join(',') : uniqueids,
        form,
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      return { success: true, data: result.data || [] };
    } catch (e) {
      console.error('[issJob] scanBarcode error:', e);
      throw e;
    }
  },

  // Case 70 — save (app_issjob_save). Header + scanned line items go as JSON in
  // `formvalues`, so removed/cleared rows are simply excluded from the payload.
  save: async ({ entryno = '', formvalues = '' }) => {
    try {
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.ISSJOB_SAVE,
        entryno,
        formvalues:
          typeof formvalues === 'string' ? formvalues : JSON.stringify(formvalues),
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      const row = (result.data || [])[0] || {};
      const ok =
        row.Result === 'OK' ||
        row.result === 'OK' ||
        pick(row, ['entryno', 'EntryNo']) != null;
      return {
        success: ok,
        entryno: pick(row, ['entryno', 'EntryNo']),
        message: ok ? 'Saved' : row.Result || row.msg || 'Save failed',
        data: result.data || [],
      };
    } catch (e) {
      console.error('[issJob] save error:', e);
      return { success: false, message: e.message };
    }
  },
};
