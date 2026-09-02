import { storageService } from './storageService';
import { API_CONFIG } from '../config/api';

// ─── Purchase Bill scan API (per-tenant, /api/ai/purchase-bill/app) ──────────
// Party-first flow: select supplier, photograph the paper bill, AI reads the
// bill number, match it against that supplier's posted purchase bills
// (acc_trns, formtype='BIL'), attach the photo. Every call carries `aireg`
// (Main.dbo.Aireg.ID) so the API resolves the right tenant DB internally.

// Backend (mssql driver) returns ISO datetimes ("2026-04-10T00:00:00.000Z"),
// not SQL Server's space-separated default — split on either.
function parseDate(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.split(/[ T]/)[0];
  if (typeof val === 'object' && val.date) return val.date.split(/[ T]/)[0];
  return '';
}

async function getAireg() {
  const userData = await storageService.getUserData();
  return (
    (await storageService.getCurrentRegId()) || userData?.userData?.RegID
  );
}

async function postBillApp(path, body) {
  const url = `${API_CONFIG.PURCHASE_BILL.BASE_URL}${path}`;
  const aireg = await getAireg();
  const payload = { aireg, registerid: aireg, ...body };

  const headers = { 'Content-Type': 'application/json' };
  if (API_CONFIG.PURCHASE_BILL.API_KEY) headers['X-API-Key'] = API_CONFIG.PURCHASE_BILL.API_KEY;
  if (aireg != null) {
    headers['X-Aireg-Id'] = String(aireg);
    headers['X-Register-Id'] = String(aireg);
  }

  console.log('PurchaseBill request:', url, JSON.stringify(payload));

  const response = await fetch(url, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify(payload),
  });

  const data = await response.json();
  console.log('PurchaseBill response:', path, response.status, JSON.stringify(data));

  if (!response.ok) {
    throw new Error(
      data?.error || data?.message || `HTTP error! status: ${response.status}`,
    );
  }
  return data;
}

function unwrapRows(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (data?.data && typeof data.data === 'object') return [data.data];
  if (data && typeof data === 'object') return [data];
  return [];
}

export const purchaseBillService = {
  fetchPartyList: async () => {
    try {
      const data = await postBillApp(API_CONFIG.PURCHASE_BILL.ENDPOINTS.PARTY, {});
      const formattedData = unwrapRows(data).map(item => ({
        label: item.PartyName || 'Unknown Party',
        value: item.PartyId,
        gstno: item.Gstno || '',
      }));
      return { success: true, data: formattedData };
    } catch (error) {
      console.error('PurchaseBill fetchPartyList error:', error);
      return { success: false, data: [], error: error.message };
    }
  },

  fetchBillList: async partyId => {
    try {
      const data = await postBillApp(API_CONFIG.PURCHASE_BILL.ENDPOINTS.BILLS, { partyId });
      const formattedData = unwrapRows(data).map(item => ({
        label: item.BillNo,
        value: item.UniqueId,
        billId: item.BillId,
        billNo: item.BillNo,
        billDate: parseDate(item.BillDate),
        entryNo: item.EntryNo,
        entryDate: parseDate(item.EntryDate),
        uniqueId: item.UniqueId,
      }));
      return { success: true, data: formattedData };
    } catch (error) {
      console.error('PurchaseBill fetchBillList error:', error);
      return { success: false, data: [], error: error.message };
    }
  },

  fetchBillDetail: async uniqueId => {
    try {
      const data = await postBillApp(API_CONFIG.PURCHASE_BILL.ENDPOINTS.BILL_DETAIL, { uniqueId });
      const item = unwrapRows(data)[0];
      if (item) {
        return {
          success: true,
          data: {
            billId: item.BillId,
            uniqueId: item.UniqueId,
            billNo: item.BillNo,
            billDate: parseDate(item.BillDate),
            entryNo: item.EntryNo,
            entryDate: parseDate(item.EntryDate),
            partyId: item.PartyId,
            partyName: item.PartyName || '',
            partyGstin: item.PartyGstin || '',
            amount: item.Amount ?? null,
            scannedImg: item.ScannedImg || null,
          },
        };
      }
      return { success: false, data: null };
    } catch (error) {
      console.error('PurchaseBill fetchBillDetail error:', error);
      return { success: false, data: null, error: error.message };
    }
  },

  // Resolve a purchase bill directly from the scanned BILL NUMBER, scoped to
  // the already-selected party. No OCR party-name matching is ever used.
  findBill: async ({ partyId, billNo }) => {
    try {
      const data = await postBillApp(API_CONFIG.PURCHASE_BILL.ENDPOINTS.FIND, {
        partyId,
        billNo: billNo || '',
      });
      if (data?.found && data.data) {
        const it = data.data;
        return {
          success: true,
          found: true,
          data: {
            billId: it.BillId,
            uniqueId: it.UniqueId,
            billNo: it.BillNo,
            billDate: parseDate(it.BillDate),
            entryNo: it.EntryNo,
            entryDate: parseDate(it.EntryDate),
            partyId: it.PartyId,
            partyName: it.PartyName || '',
            partyGstin: it.PartyGstin || '',
            amount: it.Amount ?? null,
          },
        };
      }
      return { success: true, found: false };
    } catch (error) {
      console.error('PurchaseBill findBill error:', error);
      return { success: false, found: false, error: error.message };
    }
  },

  // ── Create-New-Bill flow (used when the scanned bill isn't found) ──────────
  // Pull the tenant's resolved bill form + register + the expense-account picker
  // list in one call, so the Create form can be populated without hardcoding.
  fetchCreateContext: async (partyId = null) => {
    try {
      const data = await postBillApp(API_CONFIG.PURCHASE_BILL.ENDPOINTS.CREATE_CONTEXT, { partyId });
      const d = data?.data || {};
      return {
        success: true,
        formId: d.formId ?? null,
        registerId: d.registerId ?? null,
        canCreate: !!d.canCreate,
        accounts: Array.isArray(d.accounts)
          ? d.accounts.map(a => ({ label: a.label, value: a.value }))
          : [],
        units: Array.isArray(d.units)
          ? d.units.map(u => ({ label: u.label, value: u.value }))
          : [],
        // Suggested expense account for this party (prefill default) with a
        // confidence flag, plus a few alternatives from the party's history.
        suggestedAccount: d.suggestedAccount
          ? { label: d.suggestedAccount.label, value: d.suggestedAccount.value, confidence: d.suggestedAccount.confidence || null }
          : null,
        accountAlternatives: Array.isArray(d.accountAlternatives)
          ? d.accountAlternatives.map(a => ({ label: a.label, value: a.value, pct: a.pct }))
          : [],
      };
    } catch (error) {
      console.error('PurchaseBill fetchCreateContext error:', error);
      return { success: false, canCreate: false, accounts: [], error: error.message };
    }
  },

  // Insert a brand-new purchase bill from the scanned details + user-picked
  // account. `items` is an array of { debitId, hsncode, quantity, rate, gstrate }.
  // Optional queueIds attach the scanned image(s) to the freshly-created bill.
  createBill: async ({ formId, registerId, partyId, billNo, billDate, entryDate, rcm, tdsyn, items, queueIds, suggestedDebitId }) => {
    try {
      let userId = null;
      try {
        const ud = await storageService.getUserData();
        userId = ud?.userId || ud?.user_id || ud?.userData?.user_id || null;
      } catch (e) {}
      const data = await postBillApp(API_CONFIG.PURCHASE_BILL.ENDPOINTS.CREATE, {
        formId, registerId, partyId, billNo, billDate, entryDate,
        rcm: !!rcm, tdsyn, items, queueIds, userId, suggestedDebitId,
      });
      const d = unwrapRows(data)[0];
      if (d?.Result === 'OK') {
        return { success: true, entryId: d.entryId, entryno: d.entryno, uniqueId: d.uniqueid, mediaIds: d.mediaIds || [] };
      }
      return { success: false, message: d?.Result || data?.error || 'Create failed' };
    } catch (error) {
      console.error('PurchaseBill createBill error:', error);
      return { success: false, error: error.message };
    }
  },

  // Accepts one or more queueIds — every scanned page becomes its own
  // acc_trns_attachments row server-side; the first drives Meta/acc_billscan.
  saveBillScan: async ({ uniqueId, billNo, queueIds }) => {
    try {
      let userId = null;
      try {
        const ud = await storageService.getUserData();
        userId = ud?.userId || ud?.user_id || ud?.userData?.user_id || null;
      } catch (e) {}
      const data = await postBillApp(API_CONFIG.PURCHASE_BILL.ENDPOINTS.SAVE, {
        uniqueId,
        billNo,
        queueIds,
        userId,
      });
      const resultData = unwrapRows(data)[0];
      if (resultData?.Result === 'OK') {
        return { success: true, mediaId: resultData.mediaId || null, mediaIds: resultData.mediaIds || [] };
      }
      return { success: false, message: resultData?.Result || 'Save failed' };
    } catch (error) {
      console.error('PurchaseBill saveBillScan error:', error);
      return { success: false, error: error.message };
    }
  },
};
