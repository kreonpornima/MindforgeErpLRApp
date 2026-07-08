import { apiService } from './apiService';
import { storageService } from './storageService';
import { API_CONFIG } from '../config/api';

// Handle date values that may come as string, object {date, timezone_type, timezone}, or null
function parseDate(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.split(' ')[0]; // "2025-10-10 00:00:00" → "2025-10-10"
  if (typeof val === 'object' && val.date) return val.date.split(' ')[0];
  return '';
}

// ─── New LR Update API (per-tenant, /api/ai/lr/app) ───────────────────────────
// Every call carries `aireg` (Main.dbo.Aireg.ID) so the API resolves the right
// tenant DB + per-tenant SPs internally. No tenant-specific logic lives here —
// if a client gets a customization later, the API picks it up with no app change.

// Resolve the Aireg.ID for the active company. This is the same value the legacy
// LR cases passed as RegID (the selected company's RegID identifies the tenant +
// company + year + division).
async function getAireg() {
  const userData = await storageService.getUserData();
  return (
    (await storageService.getCurrentRegId()) || userData?.userData?.RegID
  );
}

// POST a JSON body to an LR Update endpoint and return the parsed response.
// Auth: SSO cookie (credentials) OR X-API-Key when configured.
async function postLrApp(path, body) {
  const url = `${API_CONFIG.LR_APP.BASE_URL}${path}`;
  const aireg = await getAireg();
  // aireg IS the company's RegID. The server's tenant resolver reads `registerid`
  // (body) / X-Register-Id (header), so send it under both names.
  const payload = { aireg, registerid: aireg, ...body };

  const headers = { 'Content-Type': 'application/json' };
  if (API_CONFIG.LR_APP.API_KEY) headers['X-API-Key'] = API_CONFIG.LR_APP.API_KEY;
  // Aireg may also travel as a header; keep both in sync for proxies that read it.
  if (aireg != null) {
    headers['X-Aireg-Id'] = String(aireg);
    headers['X-Register-Id'] = String(aireg);
  }

  console.log('LR app request:', url, JSON.stringify(payload));

  const response = await fetch(url, {
    method: 'POST',
    headers,
    credentials: 'include', // send SSO cookie when present
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(
      data?.error || data?.message || `HTTP error! status: ${response.status}`,
    );
  }
  return data;
}

// The list endpoints return a bare array; `save` returns { ok, data:[...] }.
// Normalize both so callers always get the underlying rows.
function unwrapRows(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (data?.data && typeof data.data === 'object') return [data.data];
  if (data && typeof data === 'object') return [data];
  return [];
}

// Scan-time duplicate check (read-only) via general.php case 63. Returns
// { dup: true } when the same LR No + Transporter already exists. Used by both
// API variants — it always hits general.php, independent of USE_NEW_LR_API.
async function checkDuplicateLR({ lrno, transport }) {
  try {
    const userData = await storageService.getUserData();
    const params = {
      type: 'general.php',
      case: API_CONFIG.GENERAL_CASES.LR_DUP_CHECK,
      RegID:
        (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
      user_id: userData?.userId || userData?.user_id,
      lrno: lrno || '',
      transport: transport || '',
    };
    const result = await apiService.makeApiCall('getMFAPI.php', params);
    const row = (result.data || [])[0];
    return { success: true, dup: !!row && String(row.dup) === '1', data: row || null };
  } catch (e) {
    console.warn('LR checkDuplicateLR error:', e?.message);
    return { success: false, dup: false };
  }
}

const lrAppApi = {
  fetchPartyList: async () => {
    try {
      const data = await postLrApp(API_CONFIG.LR_APP.ENDPOINTS.PARTY, {});
      const formattedData = unwrapRows(data).map(item => ({
        label: item.PartyName || 'Unknown Party',
        value: item.PartyId,
        gstno: item.Gstno || '',
      }));
      return { success: true, data: formattedData };
    } catch (error) {
      console.error('LR fetchPartyList error:', error);
      return { success: false, data: [], error: error.message };
    }
  },

  fetchInvoiceList: async partyId => {
    try {
      const data = await postLrApp(API_CONFIG.LR_APP.ENDPOINTS.INV, { partyId });
      const formattedData = unwrapRows(data).map(item => ({
        label: item.InvNo,
        value: item.UniqueId,
        invId: item.InvId,
        invNo: item.InvNo,
        invDate: parseDate(item.InvDate),
        transport: item.Transport || '',
        ewayBillNo: item.EwayBillNo || '',
        uniqueId: item.UniqueId,
      }));
      return { success: true, data: formattedData };
    } catch (error) {
      console.error('LR fetchInvoiceList error:', error);
      return { success: false, data: [], error: error.message };
    }
  },

  fetchInvoiceDetail: async uniqueId => {
    try {
      const data = await postLrApp(API_CONFIG.LR_APP.ENDPOINTS.INV_DETAIL, {
        uniqueId,
      });
      const item = unwrapRows(data)[0];
      if (item) {
        return {
          success: true,
          data: {
            invId: item.InvId,
            uniqueId: item.UniqueId,
            invNo: item.InvNo,
            invDate: parseDate(item.InvDate),
            transport: item.Transport || '',
            ewayBillNo: item.EwayBillNo || '',
            lrNo: item.LRNo || '',
            lrDate: parseDate(item.LRDate),
          },
        };
      }
      return { success: false, data: null };
    } catch (error) {
      console.error('LR fetchInvoiceDetail error:', error);
      return { success: false, data: null, error: error.message };
    }
  },

  // Resolve an invoice directly from an E-WAY BILL or INVOICE number and return
  // it WITH its linked party. This is the authoritative party source — the app
  // takes the party from the matched invoice instead of OCR party-name matching.
  findInvoice: async ({ ewayBillNo, invoiceNo }) => {
    try {
      const data = await postLrApp(API_CONFIG.LR_APP.ENDPOINTS.FIND, {
        ewayBillNo: ewayBillNo || '',
        invoiceNo: invoiceNo || '',
      });
      if (data?.found && data.data) {
        const it = data.data;
        return {
          success: true,
          found: true,
          matchedVia: data.matchedVia || null,
          data: {
            invId: it.InvId,
            uniqueId: it.UniqueId,
            invNo: it.InvNo,
            invDate: parseDate(it.InvDate),
            partyId: it.PartyId,
            partyName: it.PartyName || '',
            transport: it.Transport || '',
            ewayBillNo: it.EwayBillNo || '',
            lrNo: it.LRNo || '',
            lrDate: parseDate(it.LRDate),
          },
        };
      }
      return { success: true, found: false };
    } catch (error) {
      console.error('LR findInvoice error:', error);
      return { success: false, found: false, error: error.message };
    }
  },

  saveLR: async ({ uniqueId, lrNo, lrDate, queueId }) => {
    try {
      // The server's /save requires lrFormId (the tenant's LR-update form id).
      // Fetch it from /config for the current tenant before saving.
      let lrFormId = null;
      try {
        const cfg = await postLrApp(API_CONFIG.LR_APP.ENDPOINTS.CONFIG, {});
        lrFormId =
          cfg?.lrUpdateFormId ??
          (Array.isArray(cfg?.lrFormIds) ? cfg.lrFormIds[0] : null);
      } catch (e) {
        console.warn('LR config (lrFormId) fetch failed:', e.message);
      }
      // userId for kmainmedia.UploadedBy; queueId lets the server attach the
      // scanned receipt (it locates the temp image + uploads it to the img server).
      let userId = null;
      try {
        const ud = await storageService.getUserData();
        userId = ud?.userId || ud?.user_id || ud?.userData?.user_id || null;
      } catch (e) {}
      const data = await postLrApp(API_CONFIG.LR_APP.ENDPOINTS.SAVE, {
        uniqueId,
        lrNo,
        lrDate,
        lrFormId,
        queueId,
        userId,
      });
      const resultData = unwrapRows(data)[0];
      if (resultData?.Result === 'OK') {
        return { success: true };
      }
      return { success: false, message: resultData?.Result || 'Save failed' };
    } catch (error) {
      console.error('LR saveLR error:', error);
      return { success: false, error: error.message };
    }
  },

  checkDuplicateLR,
};

// ─── Legacy LR Update API (general.php cases 36–39) ───────────────────────────
// Kept in parallel during migration. Selected when USE_NEW_LR_API is false.
const lrLegacyApi = {
  // Case 36 — Party List
  fetchPartyList: async () => {
    try {
      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.LR_FETCH_PARTY,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
      };

      const fullUrl = `${API_CONFIG.BASE_URL1}getMFAPI.php?${new URLSearchParams(
        params,
      ).toString()}`;
      console.log('LR fetchPartyList URL:', fullUrl);

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      const formattedData = (result.data || []).map(item => ({
        label: item.PartyName || 'Unknown Party',
        value: item.PartyId,
      }));

      return { success: true, data: formattedData };
    } catch (error) {
      console.error('LR fetchPartyList error:', error);
      return { success: false, data: [], error: error.message };
    }
  },

  // Case 37 — Invoice List by Party
  fetchInvoiceList: async partyId => {
    try {
      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.LR_FETCH_INVOICES,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        party_id: partyId,
      };

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      const formattedData = (result.data || []).map(item => ({
        label: item.InvNo,
        value: item.UniqueId,
        invId: item.InvId,
        invNo: item.InvNo,
        invDate: parseDate(item.InvDate),
        transport: item.Transport || '',
        ewayBillNo: item.EwayBillNo || '',
        uniqueId: item.UniqueId,
      }));

      return { success: true, data: formattedData };
    } catch (error) {
      console.error('LR fetchInvoiceList error:', error);
      return { success: false, data: [], error: error.message };
    }
  },

  // Case 38 — Invoice Detail
  fetchInvoiceDetail: async uniqueId => {
    try {
      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.LR_FETCH_INVOICE_DETAIL,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        unique_id: uniqueId,
      };

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      if (result.data && result.data.length > 0) {
        const item = result.data[0];
        return {
          success: true,
          data: {
            invId: item.InvId,
            uniqueId: item.UniqueId,
            invNo: item.InvNo,
            invDate: parseDate(item.InvDate),
            transport: item.Transport || '',
            ewayBillNo: item.EwayBillNo || '',
            lrNo: item.LRNo || '',
            lrDate: parseDate(item.LRDate),
          },
        };
      }

      return { success: false, data: null };
    } catch (error) {
      console.error('LR fetchInvoiceDetail error:', error);
      return { success: false, data: null, error: error.message };
    }
  },

  // Legacy backend has no direct find endpoint — callers fall back to the
  // party→invoice path. Stub keeps the interface uniform.
  findInvoice: async () => ({ success: true, found: false }),

  // Case 39 — Save LR
  saveLR: async ({ uniqueId, lrNo, lrDate }) => {
    try {
      const userData = await storageService.getUserData();

      const params = {
        type: 'general.php',
        case: API_CONFIG.GENERAL_CASES.LR_SAVE,
        RegID:
          (await storageService.getCurrentRegId()) || userData?.userData?.RegID,
        user_id: userData?.userId || userData?.user_id,
        unique_id: uniqueId,
        lr_no: lrNo,
        lr_date: lrDate,
      };

      const result = await apiService.makeApiCall('getMFAPI.php', params);

      const resultData = result.data?.[0];
      if (resultData?.Result === 'OK') {
        return { success: true };
      }

      return { success: false, message: resultData?.Result || 'Save failed' };
    } catch (error) {
      console.error('LR saveLR error:', error);
      return { success: false, error: error.message };
    }
  },

  checkDuplicateLR,
};

// Public service — transport is selected by the USE_NEW_LR_API flag. The return
// shapes are identical for both backends, so callers (ScanScreen) need no change.
export const lrService = API_CONFIG.USE_NEW_LR_API ? lrAppApi : lrLegacyApi;
