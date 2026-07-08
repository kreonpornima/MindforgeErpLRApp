import { useState } from 'react';
import { fetchHomeData } from '../services/homeApi';
import { storageService } from '../services/storageService';
import { HomeModel } from '../model/HomeModel';

export const useHomeViewModel = () => {
  const [homeData, setHomeData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const loadHomeData = async () => {
    try {
      setLoading(true);
      setError(null);

      const userData = await storageService.getUserData();
      const companyData = await storageService.getSelectedCompany();

      if (!companyData || !companyData.RegID) {
        // No company selected yet, skip the call
        return;
      }

      const response = await fetchHomeData({
        username: userData?.userEmail,
        user_id: userData?.userId,
        RegID: companyData?.RegID,
        Role: userData?.role,
        GroupID: companyData?.GroupID,
        // Single-device login: token issued at login; home rejects it if a newer
        // login on another device replaced it → app force-logs-out (HomeScreen).
        session_token: userData?.userData?.LoginSession,
      });

      console.log('response==', response);

      setHomeData(new HomeModel(response));
    } catch (err) {
      setError(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return {
    homeData,
    loading,
    error,
    loadHomeData,
  };
};
