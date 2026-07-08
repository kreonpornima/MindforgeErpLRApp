import { useState, useEffect } from 'react';
import { getCurrentFinancialYear } from '../utils/financialYear';
import { formatToApiDate } from '../utils/dateFormatter';
import { fetchSalesFullDetailList } from '../services/salesApi';
import { storageService } from '../services/storageService';

export const useSalesFullDetailViewModel = (
  data,
  voucherType = 'SALES',
  initialDateRange,
) => {
  const [summary, setSummary] = useState({ totalAmount: 0 });
  const [list, setList] = useState([]);
  const [dateRange, setDateRange] = useState({});
  const [searchText, setSearchText] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fy =
      initialDateRange?.fromDate
        ? initialDateRange
        : getCurrentFinancialYear();
    setDateRange(fy);
    loadSales(fy);
  }, []);

  /* ---------------- BUILD JOIN QUERY ---------------- */

  const buildJoinQuery = () => {
    return Object.entries(data || {})
      .filter(
        ([k]) =>
          k.toLowerCase() !== 'netamt' &&
          !k.toLowerCase().includes('qty') &&
          !k.toLowerCase().includes('uom'),
      )
      .map(([k, v]) => `AND ${k}='${v}'`)
      .join(' ');
  };

  /* ---------------- LOAD SALES LIST ---------------- */

  const loadSales = async (rangeObj = dateRange) => {
    try {
      setLoading(true);

      const userData = await storageService.getUserData();
      const companyData = await storageService.getSelectedCompany();

      const fromDate = formatToApiDate(rangeObj.fromDate);
      const toDate = formatToApiDate(rangeObj.toDate);
      const joinquery = buildJoinQuery();

      const response = await fetchSalesFullDetailList({
        regId: companyData?.RegID || userData?.userData?.RegID,
        userId: userData?.userId,
        compId: companyData?.CompanyID || userData?.companyId,
        fromDate,
        toDate,
        voucherType,
        joinquery,
      });

      const result = Array.isArray(response?.data) ? response.data : [];
      setList(result);

      const total = result.reduce(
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

  const filteredList = list.filter(item =>
    JSON.stringify(item).toLowerCase().includes(searchText.toLowerCase()),
  );

  return {
    summary,
    list,
    filteredList,
    formatCurrency,
    formatDate,
    dateRange,
    setDateRange,
    searchText,
    setSearchText,
    loadSales,
    loading,
  };
};
