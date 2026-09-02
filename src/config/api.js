export const API_CONFIG = {

  // ─── Base URLs ───────────────────────────────────────────────────────────────
  BASE_URL: 'https://ai.mindforgeerp.com/api/general.php?type=',  // used by legacy services
  BASE_URL1: 'https://ai.mindforgeerp.com/api/',                   // main base for all endpoints

  // ─── Web-module 2FA (number-match push approval) ─────────────────────────────
  // The phone registers its FCM token here after login, and approves web
  // sign-ins by POSTing the tapped number. Same host as the LR/bill endpoints.
  TWO_FA_BASE: 'https://mfms.mindforgeerp.com/api/auth/2fa',       // /register-device, /respond

  // ─── LR Update API (new, per-tenant) ─────────────────────────────────────────
  // Mobile LR Update goes through these endpoints instead of the legacy
  // general.php cases 36–39. Same response shapes per tenant, but every request
  // carries `aireg` (Main.dbo.Aireg.ID = the selected company's RegID) so the API
  // can resolve the correct tenant DB + per-tenant stored procedures internally.
  // Auth: SSO cookie OR X-API-Key (same as the /api/ai/lr scan endpoints).
  LR_APP: {
    BASE_URL: 'https://mfms.mindforgeerp.com/api/ai/lr/app',
    API_KEY: null, // optional X-API-Key; SSO cookie is used when null
    ENDPOINTS: {
      CONFIG: '/config',        // { aireg }                       → { lrUpdateFormId, salesFormIds, lrFormIds, ... }
      PARTY: '/party',          // { aireg }                       → [{ PartyId, PartyName, Gstno }]
      INV: '/inv',              // { aireg, partyId }              → [{ InvId, UniqueId, InvNo, InvDate, Transport, EwayBillNo }]
      INV_DETAIL: '/inv-detail',// { aireg, uniqueId }             → { InvId, UniqueId, InvNo, InvDate, Transport, EwayBillNo, LRNo, LRDate }
      FIND: '/find',            // { aireg, ewayBillNo?, invoiceNo? }→ { found, matchedVia, data:{ ...InvDetail, PartyId, PartyName } }
      SAVE: '/save',            // { aireg, uniqueId, lrNo, lrDate, lrFormId }→ { ok, data:[{ Result, up_id, entryno, uniqueid }] }
    },
  },
  // Purchase Bill scan module — party-first: select supplier, photograph the
  // paper bill, AI reads the bill number, match it against that supplier's
  // posted purchase bills (acc_trns, formtype='BIL'), attach the photo.
  PURCHASE_BILL: {
    BASE_URL: 'https://mfms.mindforgeerp.com/api/ai/purchase-bill/app',
    API_KEY: null, // optional X-API-Key; SSO cookie is used when null
    ENDPOINTS: {
      CONFIG:      '/config',       // { aireg }                     → { billFormIds, ... }
      PARTY:       '/party',        // { aireg }                     → [{ PartyId, PartyName, Gstno }]
      BILLS:       '/bills',        // { aireg, partyId }             → [{ BillId, UniqueId, EntryNo, BillNo, BillDate }]
      BILL_DETAIL: '/bill-detail',  // { aireg, uniqueId }            → { BillId, UniqueId, BillNo, BillDate, PartyId, PartyName, ScannedImg }
      FIND:        '/find',         // { aireg, partyId, billNo }     → { found, data:{ ...BillDetail } }
      SAVE:        '/save',         // { aireg, uniqueId, billNo, queueIds[] } → { ok, data:[{ Result, uniqueid, mediaId, mediaIds }] }
      CREATE_CONTEXT: '/create-context', // { aireg } → { formId, registerId, canCreate, accounts:[{value,label}] }
      CREATE:      '/create',       // { aireg, partyId, billNo, billDate, items:[...], queueIds[] } → { ok, data:{ entryId, entryno, uniqueid, mediaIds } }
    },
  },
  // Packing Challan module — inserts into tenant fabout/fabout_det (form 8046 on Lobson).
  PACKING_CHALLAN: {
    BASE_URL: 'https://mfms.mindforgeerp.com/api/packing-challan',
    ENDPOINTS: {
      CONFIG: '/config',         // { registerid }            → { formId, companyId, ... }
      LOOKUP: '/lookup',         // { registerid, type, q? }  → { data:[{id,name}] }
      ORDERS: '/orders',         // { registerid, partyId }   → orders (fabso) for party
      ORDER_ITEMS: '/order-items', // { registerid, orderId } → line items (fabso_det)
      SCAN: '/scan',             // { registerid, barcode, orderUniqueIds? } → { found, item|status }
      SAVE: '/save',             // { registerid, date, partyId, ..., details:[...] } → { ok, id, entryno }
    },
  },
  // Feature flag: route LR Update through the new /api/ai/lr/app endpoints.
  // Set to false to fall back to the legacy general.php LR cases (36–39) while
  // the old app_lr_* SPs remain alive in parallel during migration.
  USE_NEW_LR_API: true,

  // ─── Endpoints ───────────────────────────────────────────────────────────────
  ENDPOINTS: {
    GENERAL: 'general.php',       // general.php — auth, home, stock, challan, PDF
    HISABGURU: 'hisabguru.php',   // hisabguru.php — dashboard, sales reports
    QR_CLAIM: 'qr_claim.php',     // qr_claim.php — QR operations
  },

  // ─── Cases for general.php ───────────────────────────────────────────────────
  GENERAL_CASES: {
    CHECK_USER: 1,              // LoginScreen      → Check if user exists
    LOGIN: 2,                   // LoginScreen      → Login with password / OTP
    HOME_MODULES: 3,            // HomeScreen       → Load user access modules
    GET_COMPANIES: 4,           // CompanySelection → Get companies / divisions / years
    FETCH_PARTY_DATA: 13,       // StockChecking    → Party dropdown list
    FETCH_ORDER_NO: 14,         // StockChecking    → Order numbers by party
    FETCH_ENTRY_NO: 15,         // StockChecking    → Entry numbers by party
    SUBMIT_SALES_CHALLAN: 16,   // SalesChallan     → Create new sales challan
    SUBMIT_ORDER_DATA: 17,      // OrderDetails     → Submit order data
    SCAN_BARCODE: 20,           // BarcodeScanner   → Scan & validate barcode
    SAVE_ORDER_DETAILS: 23,     // OrderDetails     → Save final order details
    PDF_REPORT: 24,             // PdfReportScreen  → Generate & fetch PDF report
    INWARD_FETCH_REGISTER: 25,  // InwardChecking   → Register dropdown
    INWARD_FETCH_PARTY: 26,     // InwardChecking   → Party dropdown
    INWARD_FETCH_CHECKER: 27,   // InwardChecking   → Checker dropdown
    INWARD_FETCH_GODOWN: 28,    // InwardChecking   → Godown dropdown
    INWARD_SCAN_BARCODE: 29,    // InwardChecking   → Scan & validate barcode
    INWARD_SAVE: 30,            // InwardChecking   → Save inward details
    SALES_FETCH_CONSIGNEE: 32,  // SalesChallanDetail → Consignee dropdown
    STOCK_FETCH_CHECKER: 33,    // StockChecking     → Checker dropdown
    STOCK_FETCH_GODOWN: 34,     // StockChecking     → Godown dropdown
    STOCK_FETCH_RACK: 35,       // StockChecking     → Rack dropdown
    LR_FETCH_PARTY: 36,         // LR Entry          → Party dropdown
    LR_FETCH_INVOICES: 37,      // LR Entry          → Invoice list by party
    LR_FETCH_INVOICE_DETAIL: 38,// LR Entry          → Invoice detail
    LR_SAVE: 39,                // LR Entry          → Save LR
    GATE_PASS_FETCH_MUKADAM: 40,// Gate Pass         → Mukadam dropdown
    GATE_PASS_SCAN: 41,         // Gate Pass         → Scan & validate barcode
    GATE_PASS_SAVE: 42,         // Gate Pass         → Save gate pass
    GODOWN_UPDATE_FETCH_GODOWN: 43, // GodownUpdateEntry → Godown dropdown (DropdownType=fromgodown|togodown)
    GODOWN_UPDATE_SCAN: 44,        // GodownUpdateEntry → Scan & validate barcode (Type=godown)
    GODOWN_UPDATE_SAVE: 45,        // GodownUpdateEntry → Save godown update (Type=godown)
    RACK_UPDATE_FETCH: 43,         // RackUpdate         → Godown / Rack dropdown (DropdownType=godown|rackno)
    RACK_UPDATE_SCAN: 44,          // RackUpdate         → Scan & validate barcode (Type=rack)
    RACK_UPDATE_SAVE: 45,          // RackUpdate         → Save rack update (Type=rack)
    // Stock Report (WareHouse Stock Report — web ReportID 5685). Cascading filters
    // Quality → Design → Shade, then the report rows. The backend resolves the
    // tenant + company from RegID (same as every other case here).
    STOCK_REPORT_QUALITY: 50,      // StockReport        → Quality Name dropdown
    STOCK_REPORT_DESIGN: 51,       // StockReport        → Design dropdown   (filtered by quality_id)
    STOCK_REPORT_SHADE: 52,        // StockReport        → Shade dropdown    (filtered by quality_id + design_id)
    STOCK_REPORT_DATA: 53,         // StockReport        → Report rows (Grade, BalancePcs, BalanceQty, Barcode)
    STOCK_REPORT_GRADEGROUP: 74,   // StockReport        → Grade Group dropdown (app_stockreport_gradegroup, session-only)
    // Packing Challan — 1:1 mirror of Sales Challan cases 13-22 (own app_pc_* SPs).
    PC_PARTY: 54,                  // ← mirrors 13 / app_pc_party       (session)
    PC_ORDERNO: 55,                // ← mirrors 14 / app_pc_orderno     (partyid)
    PC_ENTRYNO: 56,                // ← mirrors 15 / app_pc_entryno     (partyid)
    PC_ORDERSHOW: 57,              // ← mirrors 16 / app_pc_ordershow   (partyid, orderno)
    PC_OK: 58,                     // ← mirrors 17 / app_pc_ok          (ordernos, uniqueids, party, entryno)
    PC_SCAN: 59,                   // ← mirrors 18 / app_pc_scan        (barcode, uniqueids, form)
    PC_SAVE: 60,                   // ← mirrors 19 / app_pc_save        (entryno, formvalues)
    PC_SCAN_REMOVE: 61,            // ← mirrors 21 / app_pc_scan_remove (barcode)
    PC_SCAN_CLEAR: 62,             // ← mirrors 22 / app_pc_scan_clear  (barcode)
    LR_DUP_CHECK: 63,              // LR scan-time duplicate check (lrno, transport) -> { dup }
    PC_HASTEY: 65,                 // Packing Challan: Hastey DD / app_pc_hastey (session)
    // Finish Issue to Job Work (Lobson, form 8033) — Stock-Checking-style scan+save.
    ISSJOB_PROCESS: 66,            // Process DD      / app_issjob_process   (session)
    ISSJOB_TRANSPORT: 67,          // Transport DD    / app_issjob_transport (session)
    ISSJOB_DELAT: 68,              // Delivery At DD  / app_issjob_delat     (session)
    ISSJOB_SCAN: 69,               // Barcode scan    / app_issjob_scan      (barcode, uniqueids, form)
    ISSJOB_SAVE: 70,               // Entry save      / app_issjob_save      (entryno, formvalues)
    // Finish Cutpack (Lobson, Master_GenAppModules id 14, group 51) — header
    // fields Packer + Remark, then barcode scan → grid → save.
    FCP_PACKER: 71,                // Packer DD       / app_fcp_packer       (session)
    FCP_SCAN: 72,                  // Barcode scan    / app_fcp_scan         (barcode, uniqueids, form)
    FCP_SAVE: 73,                  // Entry save      / app_fcp_save         (entryno, formvalues)
  },

  // ─── Cases for hisabguru.php ─────────────────────────────────────────────────
  HISABGURU_CASES: {
    DASHBOARD_SUMMARY: 1,       // DashboardScreen      → Account summary
    SALES_GROUP_BY: 2,          // SalesScreen          → Group by options
    SALES_LIST: 3,              // SalesScreen          → Sales list
    SALES_SUB_DETAIL: 4,        // SalesSubDetailScreen → Sub detail list
    SALES_FULL_DETAIL: 5,       // SalesFullDetailScreen→ Full detail list
    SALES_BILL_DETAIL: 6,       // SalesBillDetailScreen→ Bill line items
  },

  // ─── Login types ─────────────────────────────────────────────────────────────
  LOGIN_TYPES: {
    PASSWORD: 1,
    TELEGRAM_OTP: 2,
  },

  // ─── Order PDF params (used after saving a sales challan) ────────────────────
  ORDER_PDF: {
    RegID: 71,
    ReportID: 4703,
    user_id: 1025,
    templateId: 357,
    paramData: '',
    ssdt: '2025-04-01',
    lldt: '2026-03-20',
    company: 17,
    division: 1,
    year: 2526,
    printer: '',
    papersize: '',
    paperorientation: '',
    exporttype: 31,
    refsource: '',
    refsubsource: '',
  },

  // ─── PDF Report params (used from home/standalone) ───────────────────────────
  PDF_REPORT: {
    RegID: 71,
    ReportID: 4703,
    user_id: 1025,
    templateId: 357,
    filterData:
      'sourceForm=1&sourceCompany=&destinationCompany=17&template=357&company=17&division=1&year=2526&printer=&papersize=&paperorientation=&exporttype=31&bankid=&partyid=&selectedid=&id=3796&ssdt=2025-04-01&lldt=2026-03-20&division=1&year=2526&company=17',
    paramData: '',
    ssdt: '2025-04-01',
    lldt: '2026-03-20',
    company: 17,
    division: 1,
    year: 2526,
    printer: '',
    papersize: '',
    paperorientation: '',
    exporttype: 31,
    refsource: '',
    refsubsource: '',
  },
};

// Reads user & company context from AsyncStorage and builds the PDF URL
export const buildOrderPdfUrl = async entryNo => {
  // Lazy-require to avoid circular dependency
  const { storageService } = require('../services/storageService');
  const [userData, companyData] = await Promise.all([
    storageService.getUserData(),
    storageService.getSelectedCompany(),
  ]);

  const p = API_CONFIG.ORDER_PDF;
  const params = new URLSearchParams({
    case: API_CONFIG.GENERAL_CASES.PDF_REPORT,
    RegID: companyData?.RegID || p.RegID,
    ReportID: p.ReportID,
    user_id: userData?.userId || p.user_id,
    templateId: p.templateId,
    filterData: `id=${entryNo}&`,
    paramData: p.paramData,
    ssdt: p.ssdt,
    lldt: p.lldt,
    company: companyData?.CompanyID || p.company,
    division: companyData?.DivisionID || p.division,
    year: companyData?.Year || p.year,
    printer: p.printer,
    papersize: p.papersize,
    paperorientation: p.paperorientation,
    exporttype: p.exporttype,
    refsource: p.refsource,
    refsubsource: p.refsubsource,
  });
  return `${API_CONFIG.BASE_URL1}${API_CONFIG.ENDPOINTS.GENERAL}?${params.toString()}`;
};

// Builds the default PDF URL (used from standalone PdfReportScreen)
export const buildDefaultPdfUrl = async () => {
  const { storageService } = require('../services/storageService');
  const [userData, companyData] = await Promise.all([
    storageService.getUserData(),
    storageService.getSelectedCompany(),
  ]);

  const p = API_CONFIG.PDF_REPORT;
  const params = new URLSearchParams({
    case: API_CONFIG.GENERAL_CASES.PDF_REPORT,
    RegID: companyData?.RegID || p.RegID,
    ReportID: p.ReportID,
    user_id: userData?.userId || p.user_id,
    templateId: p.templateId,
    filterData: p.filterData,
    paramData: p.paramData,
    ssdt: p.ssdt,
    lldt: p.lldt,
    company: companyData?.CompanyID || p.company,
    division: companyData?.DivisionID || p.division,
    year: companyData?.Year || p.year,
    printer: p.printer,
    papersize: p.papersize,
    paperorientation: p.paperorientation,
    exporttype: p.exporttype,
    refsource: p.refsource,
    refsubsource: p.refsubsource,
  });
  return `${API_CONFIG.BASE_URL1}${API_CONFIG.ENDPOINTS.GENERAL}?${params.toString()}`;
};

export const STORAGE_KEYS = {
  USER_DATA: 'user_data',
  USER_ID: 'user_id',
  USER_NAME: 'user_name',
  USER_EMAIL: 'user_email',
  ROLE: 'user_role',
  COMPANY_ID: 'company_id',
  DIVISION_ID: 'division_id',
  GROUP_ID: 'group_id',
  DEVELOPER_GROUP_ID: 'developer_group_id',
  CATEGORY: 'category',
  TOKEN: 'auth_token',
  TENANT_ID: 'tenant_id',
  SELECTED_COMPANY: '@selected_company',
};
