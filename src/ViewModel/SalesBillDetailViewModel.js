import { useState, useEffect } from 'react';
import { storageService } from '../services/storageService';
import { fetchSalesBillDetail } from '../services/salesApi';

export const useSalesBillDetailViewModel = params => {
  const [bill, setBill] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadBillDetail();
  }, []);

  const loadBillDetail = async () => {
    try {
      setLoading(true);
      const userData = await storageService.getUserData();
      const companyData = await storageService.getSelectedCompany();

      const response = await fetchSalesBillDetail({
        regId: companyData?.RegID || userData?.userData?.RegID,
        userId: userData?.userId,
        compId: companyData?.CompanyID || userData?.companyId,
        fromDate: params.datefrom,
        toDate: params.dateto,
        isfrom: params.isfrom,
        entno: params.entno,
        sabid: params.sabid,
        vtype: params.vtype,
      });

      const result = Array.isArray(response?.data) ? response.data : [];

      const mappedItems = result.map((row, index) => ({
        id: index,
        name: row.ItemName,
        qty: Number(row.Qty || 0),
        rate: Number(row.rate || 0),
        taxableValue: Number(row.Amount || 0),
        gstRate: Number(row.gstrate || 0),
        sgst: Number(row.sgstamt || 0),
        cgst: Number(row.cgstamt || 0),
        igst: Number(row.igstamt || 0),
        midremark: row.midremark,
      }));

      setItems(mappedItems);

      if (result.length > 0) {
        const first = result[0];
        setBill({
          billNo: first.entno,
          partyName: first.partyname,
          invoiceDate: parseDateToDisplay(first.entdt),
          billType: first.VoucherType,
          netamt: Number(first.netamt || 0),
        });
      }

      setLoading(false);
    } catch (error) {
      setLoading(false);
      console.log(error);
    }
  };

  const parseDateToDisplay = dateObj => {
    if (!dateObj) return '';
    try {
      const dateStr = dateObj?.date || dateObj;
      const d = new Date(dateStr);
      return d.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
    } catch {
      return String(dateObj);
    }
  };

  const formatCurrency = amount =>
    `₹${Number(amount).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const calculateSummary = () => {
    const taxableValue = items.reduce((sum, item) => sum + item.taxableValue, 0);
    const totalTax = items.reduce(
      (sum, item) => sum + item.sgst + item.cgst + item.igst,
      0,
    );
    const billTotal = taxableValue + totalTax;
    return { taxableValue, totalTax, billTotal };
  };

  return {
    bill,
    items,
    formatCurrency,
    calculateSummary,
    loading,
  };
};
