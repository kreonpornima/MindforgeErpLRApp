//const BASE_URL = 'https://dummy.kreonsolutions.in/getMFAPI.php';

import { API_CONFIG } from '../config/api';

export const fetchHomeData = async ({
  username,
  user_id,
  RegID,
  Role,
  GroupID,
  session_token,
}) => {
  try {
    const url = `${API_CONFIG.BASE_URL}&case=${API_CONFIG.GENERAL_CASES.HOME_MODULES}&username=${username}&user_id=${user_id}&RegID=${RegID}&Role=${Role}&GroupID=${GroupID}&session_token=${encodeURIComponent(session_token || '')}`;

    console.log('Home API url:', url);

    const response = await fetch(url);
    const json = await response.json();

    return json;
  } catch (error) {
    console.log('Home API Error:', error);
    throw error;
  }
};
