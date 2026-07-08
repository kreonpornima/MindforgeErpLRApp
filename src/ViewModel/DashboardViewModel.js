import { useState } from 'react';
import { fetchDashboardData } from '../services/dashboardApi';
import { formatToApiDate } from '../utils/dateFormatter';
import { storageService } from '../services/storageService';

export const useDashboardViewModel = () => {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadDashboard = async (fromDateObj, toDateObj) => {
    try {
      setLoading(true);

      const fromDate = formatToApiDate(fromDateObj);
      const toDate = formatToApiDate(toDateObj);

      const userData = await storageService.getUserData();
      const companyData = await storageService.getSelectedCompany();

      const response = await fetchDashboardData({
        regId: companyData?.RegID || userData?.userData?.RegID,
        userId: userData?.userId,
        compId: companyData?.CompanyID || userData?.companyId,
        fromDate,
        toDate,
      });

      if (response?.data) {
        setData(response.data);
      }

      setLoading(false);
    } catch (error) {
      setLoading(false);
    }
  };

  const formatCurrency = amount => {
    return `₹${Number(amount).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  };

  return {
    data,
    loading,
    loadDashboard,
    formatCurrency,
  };
};
