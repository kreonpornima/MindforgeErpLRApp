//const BASE_URL = 'https://dummy.kreonsolutions.in/getMFAPI.php';
import { API_CONFIG } from '../config/api';

export const fetchGroupBy = async (regId, userId) => {
  const url = `${API_CONFIG.BASE_URL1}${API_CONFIG.ENDPOINTS.HISABGURU}?case=${API_CONFIG.HISABGURU_CASES.SALES_GROUP_BY}&RegID=${regId}&user_id=${userId}&isfrom=1`;

  const res = await fetch(url);
  return await res.json();
};

export const fetchReportList = async ({
  regId,
  userId,
  compId,
  fromDate,
  toDate,
  voucherType,
  groupId,
}) => {
  const url = `${API_CONFIG.BASE_URL1}${API_CONFIG.ENDPOINTS.HISABGURU}?case=${API_CONFIG.HISABGURU_CASES.SALES_LIST}&RegID=${regId}&user_id=${userId}&compid=${compId}&datefrom=${fromDate}&dateto=${toDate}&isfrom=${voucherType}&groupby=${groupId}`;

  const res = await fetch(url);
  return await res.json();
};
