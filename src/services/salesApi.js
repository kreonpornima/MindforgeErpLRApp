import { API_CONFIG } from '../config/api';

//const BASE_URL = 'https://dummy.kreonsolutions.in/getMFAPI.php';

/* ---------------- GROUP BY API ---------------- */
export const fetchSalesGroupBy = async ({ regId, userId }) => {
  try {
    const url = `${API_CONFIG.BASE_URL1}${API_CONFIG.ENDPOINTS.HISABGURU}?case=${API_CONFIG.HISABGURU_CASES.SALES_GROUP_BY}&RegID=${regId}&user_id=${userId}&isfrom=1`;

    const response = await fetch(url);
    return await response.json();
  } catch (error) {
    console.log('GroupBy API Error:', error);
    throw error;
  }
};

/* ---------------- SALES LIST API ---------------- */
export const fetchSalesList = async ({
  regId,
  userId,
  compId,
  fromDate,
  toDate,
  voucherType,
  groupId,
}) => {
  try {
    const url = `${API_CONFIG.BASE_URL1}${API_CONFIG.ENDPOINTS.HISABGURU}?case=${API_CONFIG.HISABGURU_CASES.SALES_LIST}&RegID=${regId}&user_id=${userId}&compid=${compId}&datefrom=${fromDate}&dateto=${toDate}&isfrom=${voucherType}&groupby=${groupId}`;

    console.log('url==', url);
    const response = await fetch(url);
    return await response.json();
  } catch (error) {
    console.log('Sales List API Error:', error);
    throw error;
  }
};

export const fetchSalesSubDetailList = async ({
  regId,
  userId,
  compId,
  fromDate,
  toDate,
  voucherType,
  groupId,
  registerName,
  groupBy,
}) => {
  try {
    const url = `${API_CONFIG.BASE_URL1}${API_CONFIG.ENDPOINTS.HISABGURU}?case=${API_CONFIG.HISABGURU_CASES.SALES_SUB_DETAIL}&RegID=${regId}&user_id=${userId}&compid=${compId}&datefrom=${fromDate}&dateto=${toDate}&isfrom=${voucherType}&groupby=${groupId}&joinquery=AND ${groupBy}='${registerName}'`;

    console.log('url==', url);
    const response = await fetch(url);
    return await response.json();
  } catch (error) {
    console.log('Sales List API Error:', error);
    throw error;
  }
};

/* ---------------- SALES FULL DETAIL API ---------------- */
export const fetchSalesFullDetailList = async ({
  regId,
  userId,
  compId,
  fromDate,
  toDate,
  voucherType,
  joinquery,
}) => {
  try {
    const url = `${API_CONFIG.BASE_URL1}${API_CONFIG.ENDPOINTS.HISABGURU}?case=${API_CONFIG.HISABGURU_CASES.SALES_FULL_DETAIL}&RegID=${regId}&user_id=${userId}&compid=${compId}&datefrom=${fromDate}&dateto=${toDate}&isfrom=${voucherType}&joinquery=${joinquery}`;

    console.log('url==', url);
    const response = await fetch(url);
    return await response.json();
  } catch (error) {
    console.log('Sales Full Detail API Error:', error);
    throw error;
  }
};

/* ---------------- SALES BILL DETAIL API ---------------- */
export const fetchSalesBillDetail = async ({
  regId,
  userId,
  compId,
  fromDate,
  toDate,
  isfrom,
  entno,
  sabid,
  vtype,
}) => {
  try {
    const url = `${
      API_CONFIG.BASE_URL1
    }${API_CONFIG.ENDPOINTS.HISABGURU}?case=${API_CONFIG.HISABGURU_CASES.SALES_BILL_DETAIL}&RegID=${regId}&user_id=${userId}&compid=${compId}&datefrom=${fromDate}&dateto=${toDate}&isfrom=${isfrom}&entno=${encodeURIComponent(
      entno,
    )}&sabid=${sabid}&vtype=${encodeURIComponent(vtype)}`;

    console.log('url==', url);
    const response = await fetch(url);
    return await response.json();
  } catch (error) {
    console.log('Sales Bill Detail API Error:', error);
    throw error;
  }
};
