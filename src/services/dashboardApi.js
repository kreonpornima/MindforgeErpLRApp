import { API_CONFIG } from '../config/api';

//const BASE_URL = 'https://dummy.kreonsolutions.in/getMFAPI.php';

export const fetchDashboardData = async ({
  regId,
  userId,
  compId,
  fromDate,
  toDate,
}) => {
  try {
    const url = `${API_CONFIG.BASE_URL1}${API_CONFIG.ENDPOINTS.HISABGURU}?case=${API_CONFIG.HISABGURU_CASES.DASHBOARD_SUMMARY}&RegID=${regId}&user_id=${userId}&compid=${compId}&datefrom=${fromDate}&dateto=${toDate}`;

    console.log('url===', url);
    const response = await fetch(url);
    const json = await response.json();

    return json;
  } catch (error) {
    console.log('Dashboard API Error:', error);
    throw error;
  }
};
