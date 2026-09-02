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

// Case-insensitive key lookup — these SPs are not consistent about casing
// (app_issjob_delat returns City/Cityid, app_issjob_process returns process/processid).
const pick = (o, ks) => {
  if (!o) return undefined;
  const lower = {};
  Object.keys(o).forEach(k => {
    lower[k.toLowerCase()] = o[k];
  });
  return ks.map(k => lower[String(k).toLowerCase()]).find(v => v != null);
};

// Last-resort fallbacks: these dropdown SPs return one label column plus one
// <name>id column, so if none of the expected names match, take the first key
// that doesn't end in "id" as the label and the first that does as the value.
// Without this a renamed column silently renders every row as "Unknown".
const firstNonIdValue = o => {
  const k = Object.keys(o || {}).find(
    x => !/id$/i.test(x) && o[x] != null && o[x] !== '',
  );
  return k ? o[k] : undefined;
};
const firstIdValue = o => {
  const k = Object.keys(o || {}).find(x => /id$/i.test(x) && o[x] != null);
  return k ? o[k] : undefined;
};

// Shared mapper for the three header dropdowns ({ label, value }).
const toOptions = (rows, labelKeys, idKeys) =>
  (rows || []).map(x => ({
    label: String(pick(x, labelKeys) ?? firstNonIdValue(x) ?? 'Unknown'),
    value: pick(x, idKeys) ?? firstIdValue(x) ?? '',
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
        // app_issjob_delat actually returns City / Cityid.
        data: toOptions(result.data, ['city', 'delat', 'deliveryat', 'name', 'label'],
          ['cityid', 'delatid', 'deliveryatid', 'id', 'value']),
      };
    } catch (e) {
      console.warn('[issJob] fetchDelat failed:', e.message);
      return { success: false, data: [] };
    }
  },

  // Case 48 — already-scanned rows for this user (app_add_sp). Called when the
  // module opens so the grid shows anything left staged in ord_barscan from a
  // previous session. Same contract as salesService.fetchSavedBarcodes.
  fetchSavedBarcodes: async ({ formvalues = '' } = {}) => {
    try {
      const params = await baseParams({
        case: '48',
        Type: 'issjob',
        formvalues,
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      return { success: true, data: result.data || [] };
    } catch (e) {
      console.warn('[issJob] fetchSavedBarcodes failed:', e.message);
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
