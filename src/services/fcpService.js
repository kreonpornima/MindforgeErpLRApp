// Finish Cutpack service (Lobson, Master_GenAppModules id 14, group 51).
// Mirrors the Finish-Issue-to-Job-Work flow but with a single Packer header
// dropdown + a free-text Remark, and its own app_fcp_* SPs:
//   fetchPacker()     → case 71  app_fcp_packer  (session)
//   scanBarcode(...)  → case 72  app_fcp_scan    (barcode, uniqueids, form)
//   save(...)         → case 73  app_fcp_save    (entryno, formvalues)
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

// Case-insensitive key lookup — the SPs are not consistent about column casing.
const pick = (o, ks) => {
  if (!o) return undefined;
  const lower = {};
  Object.keys(o).forEach(k => {
    lower[k.toLowerCase()] = o[k];
  });
  return ks.map(k => lower[String(k).toLowerCase()]).find(v => v != null);
};

// Last-resort fallbacks: a dropdown SP returns one label column plus one
// <name>id column, so if none of the expected names match, take the first key
// that doesn't end in "id" as the label and the first that does as the value.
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

// Shared mapper for a header dropdown ({ label, value }).
const toOptions = (rows, labelKeys, idKeys) =>
  (rows || []).map(x => ({
    label: String(pick(x, labelKeys) ?? firstNonIdValue(x) ?? 'Unknown'),
    value: pick(x, idKeys) ?? firstIdValue(x) ?? '',
  }));

export const fcpService = {
  // Case 71 — Packer list (app_fcp_packer)
  fetchPacker: async () => {
    try {
      const params = await baseParams({ case: API_CONFIG.GENERAL_CASES.FCP_PACKER });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      return {
        success: true,
        data: toOptions(result.data, ['packer', 'Packer', 'name', 'label'],
          ['packerid', 'PackerId', 'id', 'value']),
      };
    } catch (e) {
      console.warn('[fcp] fetchPacker failed:', e.message);
      return { success: false, data: [] };
    }
  },

  // Case 48 — already-scanned rows for this user (app_add_sp). Called when the
  // module opens so the grid shows anything left staged in ord_barscan from a
  // previous session.
  fetchSavedBarcodes: async ({ formvalues = '' } = {}) => {
    try {
      const params = await baseParams({
        case: '48',
        Type: 'finishcutpack',
        formvalues,
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      return { success: true, data: result.data || [] };
    } catch (e) {
      console.warn('[fcp] fetchSavedBarcodes failed:', e.message);
      return { success: false, data: [] };
    }
  },

  // Case 72 — validate + stage one scanned barcode (app_fcp_scan).
  scanBarcode: async ({ barcode, uniqueids = '', form = '' }) => {
    try {
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.FCP_SCAN,
        barcode,
        uniqueids: Array.isArray(uniqueids) ? uniqueids.join(',') : uniqueids,
        form,
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      return { success: true, data: result.data || [] };
    } catch (e) {
      console.error('[fcp] scanBarcode error:', e);
      throw e;
    }
  },

  // Case 73 — save (app_fcp_save). Header (packer/remark) + scanned line items
  // go as JSON in `formvalues`.
  save: async ({ entryno = '', formvalues = '' }) => {
    try {
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.FCP_SAVE,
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
      console.error('[fcp] save error:', e);
      return { success: false, message: e.message };
    }
  },
};
