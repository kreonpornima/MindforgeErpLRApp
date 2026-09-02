// Packing Challan service — now uses general.php cases 54-62, which are a 1:1
// mirror of the Sales Challan cases (13-22) but backed by dedicated app_pc_*
// stored procedures. Method names/return shapes are unchanged so the screens
// don't need edits.
//
//   lookup('party')      → case 54  app_pc_party
//   getOrders(partyId)   → case 55  app_pc_orderno
//   getOrderItems(o,p)   → case 57  app_pc_ordershow   (needs party + order)
//   scan(...)            → case 59  app_pc_scan
//   save(...)            → case 60  app_pc_save
//   scanRemove / clear   → case 61 / 62
//
// NOTE: the Sales Challan API set has NO transport/broker/etc. lookup — only
// party. lookup('transport') therefore returns [] (see PackingChallanDetailScreen).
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

export const packingChallanService = {
  // Case 64 — hastey list (app_pc_hastey). Top-level dropdown, loaded on open.
  getHastey: async () => {
    try {
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.PC_HASTEY,
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      return (result.data || []).map(x => ({
        value: pick(x, ['hasteyid', 'HasteyId', 'id', 'value']),
        label: pick(x, ['hastey', 'Hastey', 'name', 'label']),
      }));
    } catch (e) {
      console.warn('[packingChallan] getHastey failed:', e.message);
      return [];
    }
  },

  // Case 54 — party list (app_pc_party), now filtered by the selected hastey.
  // `lookup('party', hasteyId)` sends `hastey` so app_pc_party(@Hastey, @session)
  // returns only that hastey's parties.
  lookup: async (type, hasteyId = '') => {
    try {
      if (type !== 'party') return []; // no app_sc_* equivalent for other types
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.PC_PARTY,
        hastey: hasteyId,
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      return (result.data || []).map(x => ({
        value: pick(x, ['partyid', 'PartyId', 'id', 'value']),
        label: pick(x, ['party', 'PartyName', 'name', 'label']),
      }));
    } catch (e) {
      console.warn(`[packingChallan] lookup ${type} failed:`, e.message);
      return [];
    }
  },

  // Case 55 — order numbers for a party (app_pc_orderno)
  getOrders: async (partyId, formvalues = '') => {
    try {
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.PC_ORDERNO,
        partyid: partyId,
        formvalues: typeof formvalues === 'string' ? formvalues : JSON.stringify(formvalues),
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      return (result.data || []).map(x => {
        const entryno = pick(x, ['entryno', 'EntryNo', 'orderno', 'name']);
        const value = pick(x, ['entryno', 'orderno', 'id', 'value']);
        return { value, label: entryno, orderId: value, entryno };
      });
    } catch (e) {
      console.warn('[packingChallan] getOrders failed:', e.message);
      return [];
    }
  },

  // Case 57 — order line items (app_pc_ordershow). Needs party + order.
  // app_pc_ordershow returns raw so_t columns (uniqueid, Qty, Balqty, Quality,
  // Design, shade, Hastey…). Normalize them here into the shape the screens use
  // (orderRefId, qty, balanceQty, quality, …) — otherwise every row's orderRefId
  // is undefined and selecting one item selects all, and the cards render blank.
  getOrderItems: async (orderId, partyId = '') => {
    try {
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.PC_ORDERSHOW,
        partyid: partyId,
        orderno: orderId,
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      return (result.data || []).map(r => ({
        ...r,
        // unique per detail row — drives selection identity + save (uniqueids)
        orderRefId: pick(r, ['uniqueid', 'UniqueId', 'uniqueId', 'orderRefId']),
        uniqueid: pick(r, ['uniqueid', 'UniqueId', 'uniqueId']),
        qty: pick(r, ['Qty', 'qty', 'mtrs']) ?? 0,
        pcs: pick(r, ['Pcs', 'pcs']) ?? 0,
        balanceQty: pick(r, ['Balqty', 'BalanceQty', 'balanceQty', 'balqty']) ?? 0,
        quality: pick(r, ['Quality', 'quality']) || '',
        design: pick(r, ['Design', 'design']) || '',
        shade: pick(r, ['shade', 'Shade']) || '',
        grade: pick(r, ['Grade', 'grade']) || '',
        qualityId: pick(r, ['Qualityid', 'QualityId', 'qualityId']),
        designId: pick(r, ['designid', 'DesignId', 'designId']),
        shadeId: pick(r, ['Shadeid', 'ShadeId', 'shadeId']),
        hastey: pick(r, ['Hastey', 'hastey']),
        hasteyId: pick(r, ['Hasteyid', 'HasteyId', 'hasteyId']),
        partyid: pick(r, ['partyid', 'PartyId', 'partyId']),
        orderno: pick(r, ['Orderno', 'orderno', 'entryno', 'EntryNo']),
      }));
    } catch (e) {
      console.warn('[packingChallan] getOrderItems failed:', e.message);
      return [];
    }
  },

  // Case 59 — validate a scanned barcode (app_pc_scan)
  // → { found:true, item:{...} } | { found:false, status:'taken'|'not_found' }
  // Case 48 — already-scanned rows for this user (app_add_sp). Called when the
  // module opens so the grid shows anything left staged in ord_barscan from a
  // previous session. Same contract as salesService.fetchSavedBarcodes.
  fetchSavedBarcodes: async ({ formvalues = '' } = {}) => {
    try {
      const params = await baseParams({
        case: '48',
        Type: 'packingchallan',
        formvalues,
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      return { success: true, data: result.data || [] };
    } catch (e) {
      console.warn('[packingChallan] fetchSavedBarcodes failed:', e.message);
      return { success: false, data: [] };
    }
  },

  scan: async (barcode, orderUniqueIds = []) => {
    try {
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.PC_SCAN,
        barcode,
        uniqueids: Array.isArray(orderUniqueIds)
          ? orderUniqueIds.join(',')
          : orderUniqueIds,
        form: '',
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      const row = (result.data || [])[0];
      if (!row) return { found: false, status: 'not_found' };
      // app_pc_scan never returns a `status` column — it flags bad scans by writing
      // "<barcode>-Not Found" / "<barcode>-Taken" into `msg` and returning the row
      // with every other column NULL. Without this the screen accepted those rows
      // as valid scans, which is why they listed blank with 0 qty.
      const msg = String(row.msg || row.Msg || '');
      if (/not\s*found/i.test(msg)) return { found: false, status: 'not_found' };
      if (/taken/i.test(msg)) return { found: false, status: 'taken' };
      const status = row.status || row.Status;
      if (status && status !== 'found') return { found: false, status };
      return { found: true, item: row };
    } catch (e) {
      console.warn('[packingChallan] scan failed:', e.message);
      return { found: false, status: 'error', error: e.message };
    }
  },

  // Case 60 — save (app_pc_save). payload sent as JSON under `formvalues`.
  save: async payload => {
    try {
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.PC_SAVE,
        entryno: payload?.entryno || '',
        formvalues: JSON.stringify(payload),
      });
      const result = await apiService.makeApiCall('getMFAPI.php', params);
      const row = (result.data || [])[0] || {};
      const ok =
        row.Result === 'OK' ||
        row.result === 'OK' ||
        pick(row, ['entryno', 'EntryNo']) != null;
      if (ok) {
        return {
          success: true,
          entryno: pick(row, ['entryno', 'EntryNo']),
          id: pick(row, ['id', 'up_id', 'Id']),
        };
      }
      return { success: false, error: row.Result || row.msg || 'Save failed' };
    } catch (e) {
      console.error('[packingChallan] save error:', e);
      return { success: false, error: e.message };
    }
  },

  // Case 61 — remove one scanned barcode (app_pc_scan_remove)
  scanRemove: async barcode => {
    try {
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.PC_SCAN_REMOVE,
        barcode,
      });
      await apiService.makeApiCall('getMFAPI.php', params);
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  },

  // Case 62 — clear all scanned barcodes (app_pc_scan_clear)
  scanClear: async (barcode = '') => {
    try {
      const params = await baseParams({
        case: API_CONFIG.GENERAL_CASES.PC_SCAN_CLEAR,
        barcode,
      });
      await apiService.makeApiCall('getMFAPI.php', params);
      return { success: true };
    } catch (e) {
      return { success: false, error: e.message };
    }
  },
};
