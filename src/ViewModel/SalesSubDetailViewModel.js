import { useState, useEffect } from 'react';
import { getCurrentFinancialYear } from '../utils/financialYear';
import { formatToApiDate } from '../utils/dateFormatter';
import {
  fetchSalesGroupBy,
  fetchSalesSubDetailList,
} from '../services/salesApi';
import { storageService } from '../services/storageService';

export const useSalesSubDetailViewModel = (
  groupBy,
  voucherType = 'SALES',
  registerName,
) => {
  const [summary, setSummary] = useState({
    totalAmount: 0,
  });
  const [list, setList] = useState([]);
  const [groupList, setGroupList] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [dateRange, setDateRange] = useState({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fy = getCurrentFinancialYear();
    setDateRange(fy);
    loadGroupBy(fy);
  }, []);

  /* ---------------- LOAD GROUP BY ---------------- */

  const loadGroupBy = async fy => {
    try {
      setLoading(true);

      const userData = await storageService.getUserData();
      const companyData = await storageService.getSelectedCompany();
      const response = await fetchSalesGroupBy({
        regId: companyData?.RegID || userData?.userData?.RegID,
        userId: userData?.userId,
      });

      setLoading(false);

      if (response?.data?.length > 0) {
        setGroupList(response.data);
        setSelectedGroup(response.data[0]);
        loadSales(response.data[0], fy, registerName);
      }
    } catch (error) {
      console.log(error);
      setLoading(false);
    }
  };

  /* ---------------- LOAD SALES LIST ---------------- */

  const loadSales = async (groupObj, rangeObj = dateRange, registerName) => {
    try {
      setLoading(true);

      const userData = await storageService.getUserData();
      const companyData = await storageService.getSelectedCompany();

      const fromDate = formatToApiDate(rangeObj.fromDate);
      const toDate = formatToApiDate(rangeObj.toDate);

      const response = await fetchSalesSubDetailList({
        regId: companyData?.RegID || userData?.userData?.RegID,
        userId: userData?.userId,
        compId: companyData?.CompanyID || userData?.companyId,
        fromDate,
        toDate,
        voucherType,
        groupId: groupObj?.Groupid,
        registerName: registerName,
        groupBy: groupBy.Groupid,
      });

      const data = Array.isArray(response?.data) ? response.data : [];
      setList(data);

      const total = data.reduce(
        (sum, item) => sum + Number(item.netamt || 0),
        0,
      );
      setSummary({ totalAmount: total });

      setLoading(false);
    } catch (error) {
      setLoading(false);
      console.log(error);
    }
  };

  const formatCurrency = amount =>
    `₹${Number(amount).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
    })}`;

  const formatDate = date => date?.toLocaleDateString('en-GB');

  return {
    summary,
    list,
    groupList,
    selectedGroup,
    setSelectedGroup,
    loadSales,
    formatCurrency,
    formatDate,
    dateRange,
    setDateRange,
    loading,
  };
};
