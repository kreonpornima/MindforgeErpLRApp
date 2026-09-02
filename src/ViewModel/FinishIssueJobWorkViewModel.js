import { useState, useCallback, useRef, useEffect } from 'react';
import { Alert } from 'react-native';
import { issJobService } from '../services/issJobService';
import { useLazyList } from '../hooks/useLazyList';

// Finish Issue to Job Work (Lobson, form 8033). Same shape as the Stock-Checking
// view-model: three header dropdowns + a "No. Of Bale" input, then scan → grid →
// save. There are only scan + save SPs (no server-side remove/clear), so Remove
// and Clear act on the local list and the Save payload simply excludes them.
export const useFinishIssueJobWorkViewModel = () => {
  // ─── Header fields ──────────────────────────────────────────────────────────
  const [process, setProcess] = useState(null);
  const [transport, setTransport] = useState(null);
  const [deliveryAt, setDeliveryAt] = useState(null);
  const [noOfBale, setNoOfBale] = useState('');

  // ─── Dropdown data (loaded on first open, not on mount) ─────────────────────
  const processSrc = useLazyList(issJobService.fetchProcess, 'issJob/process');
  const transportSrc = useLazyList(issJobService.fetchTransport, 'issJob/transport');
  const delatSrc = useLazyList(issJobService.fetchDelat, 'issJob/delat');

  // ─── Barcode / grid ─────────────────────────────────────────────────────────
  const [scannedBarcodes, setScannedBarcodes] = useState([]);
  const [selectedGridItems, setSelectedGridItems] = useState([]);
  const [showScanner, setShowScanner] = useState(false);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [processingBarcodes, setProcessingBarcodes] = useState([]);
  const [columnTotals, setColumnTotals] = useState({});

  const scrollViewRef = useRef(null);
  const scannerSectionY = useRef(null);

  // ─── Pre-fill the grid on module open (case 48 / app_add_sp) ────────────────
  // Barcodes staged in ord_barscan from a previous session are still there —
  // load them so the grid matches server state and duplicates are visible.
  useEffect(() => {
    (async () => {
      const res = await issJobService.fetchSavedBarcodes({ formvalues: '' });
      if (res.success && Array.isArray(res.data) && res.data.length) {
        setScannedBarcodes(
          res.data.map((item, i) => ({ ...item, id: item.id || `saved_${i}` })),
        );
      }
    })();
  }, []);

  // ─── Barcode helpers ────────────────────────────────────────────────────────
  const cleanBarcode = barcode => {
    if (!barcode || typeof barcode !== 'string') return '';
    return barcode.replace(/-?\s*Not\s*Found/gi, '').trim();
  };

  // Header context sent with every scan + save: process||transport||deliveryat||noofbale
  const buildForm = () =>
    [
      `process=${process || '0'}`,
      `transport=${transport || '0'}`,
      `deliveryat=${deliveryAt || '0'}`,
      `noofbale=${noOfBale || '0'}`,
    ].join('||');

  const scannedKeys = items =>
    items
      .map(it => pickKey(it))
      .filter(Boolean)
      .join(',');

  const pickKey = it =>
    it.Refid || it.refid || it.uniqueid || it.UniqueId ||
    cleanBarcode(it.Barcode || it.barcode || '');

  const fetchBarcodeData = async barcode => {
    if (!barcode) return null;
    setLoading(true);
    try {
      const response = await issJobService.scanBarcode({
        barcode,
        uniqueids: scannedKeys(scannedBarcodes),
        form: buildForm(),
      });
      const item = (response.data || [])[0];
      if (!item) return null;
      const msgValue = item.Msg || item.msg || '';
      if (/not\s*found/i.test(msgValue)) {
        const msgKey = item.Msg !== undefined ? 'Msg' : 'msg';
        return { ...item, [msgKey]: 'Not Found', _notFound: true };
      }
      return item;
    } catch (e) {
      console.error('[issJob] scan error:', e);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleBarcodeScanned = useCallback(
    async barcodeData => {
      if (!barcodeData) return;
      const cleaned = cleanBarcode(barcodeData);
      if (processingBarcodes.includes(cleaned)) return;

      const alreadyScanned = scannedBarcodes.some(
        it => cleanBarcode(it.Barcode || it.barcode || '') === cleaned,
      );
      if (alreadyScanned) return;

      setProcessingBarcodes(prev => [...prev, cleaned]);
      setScanning(true);
      try {
        const barcodeItem = await fetchBarcodeData(cleaned);
        if (barcodeItem) {
          setScannedBarcodes(prev => [
            { ...barcodeItem, id: `${Date.now()}_${cleaned}` },
            ...prev,
          ]);
        } else {
          const notFoundItem = { _notFound: true, id: `${Date.now()}_${cleaned}` };
          const existing = scannedBarcodes.find(it => !it._notFound);
          if (existing) {
            Object.keys(existing).forEach(k => {
              if (k !== 'id' && k !== '_notFound') notFoundItem[k] = '';
            });
          }
          const barcodeKey = existing
            ? Object.keys(existing).find(k => k.toLowerCase().includes('barcode')) || 'Barcode'
            : 'Barcode';
          notFoundItem[barcodeKey] = cleaned + ' - Not Found';
          setScannedBarcodes(prev => [notFoundItem, ...prev]);
        }
      } finally {
        setProcessingBarcodes(prev => prev.filter(b => b !== cleaned));
        setScanning(false);
      }
    },
    [processingBarcodes, scannedBarcodes, process, transport, deliveryAt, noOfBale],
  );

  // ─── Grid selection / removal (local) ───────────────────────────────────────
  const handleSelectItem = item => {
    setSelectedGridItems(prev => {
      const isSel = prev.some(s => s.id === item.id);
      return isSel ? prev.filter(s => s.id !== item.id) : [...prev, item];
    });
  };

  const handleSelectAll = () => {
    setSelectedGridItems(
      selectedGridItems.length === scannedBarcodes.length ? [] : [...scannedBarcodes],
    );
  };

  const handleRemoveSelected = () => {
    if (selectedGridItems.length === 0) {
      Alert.alert('Info', 'Please select items to remove');
      return;
    }
    Alert.alert('Confirm Removal', `Remove ${selectedGridItems.length} selected item(s)?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          const ids = new Set(selectedGridItems.map(s => s.id));
          setScannedBarcodes(prev => prev.filter(it => !ids.has(it.id)));
          setSelectedGridItems([]);
        },
      },
    ]);
  };

  const handleClearAll = () => {
    if (scannedBarcodes.length === 0) return;
    Alert.alert('Confirm Clear', 'Clear all scanned items?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All',
        style: 'destructive',
        onPress: () => {
          setScannedBarcodes([]);
          setSelectedGridItems([]);
        },
      },
    ]);
  };

  const handleTotalsCalculated = useCallback(totals => {
    setColumnTotals(prev =>
      JSON.stringify(prev) === JSON.stringify(totals) ? prev : totals,
    );
  }, []);

  // ─── Save ───────────────────────────────────────────────────────────────────
  const handleSave = async navigation => {
    if (!process) return Alert.alert('Validation Error', 'Please select a Process.');
    const validItems = scannedBarcodes.filter(it => !it._notFound);
    if (validItems.length === 0)
      return Alert.alert('Validation Error', 'Scan at least one valid barcode.');

    setSaving(true);
    try {
      // SP reads header fields via EXTRACT_FORMVALUE (pipe-delimited "key=value||...",
      // same format as buildForm() used for scan) — line items come from ord_barscan
      // server-side (populated during scan), not from formvalues.
      const response = await issJobService.save({
        entryno: '',
        formvalues: buildForm(),
      });

      if (response.success) {
        Alert.alert(
          'Success',
          `Saved successfully${response.entryno ? ` (Entry ${response.entryno})` : ''}!`,
          [{ text: 'OK', onPress: () => navigation.popToTop() }],
        );
      } else {
        Alert.alert('Error', response.message || 'Failed to save.');
      }
    } catch (e) {
      console.error('[issJob] save error:', e);
      Alert.alert('Error', 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return {
    // header fields
    process, setProcess,
    transport, setTransport,
    deliveryAt, setDeliveryAt,
    noOfBale, setNoOfBale,
    // dropdown lists (each fetched on first open)
    processList: processSrc.data,
    processLoading: processSrc.loading,
    loadProcessList: processSrc.load,
    transportList: transportSrc.data,
    transportLoading: transportSrc.loading,
    loadTransportList: transportSrc.load,
    delatList: delatSrc.data,
    delatLoading: delatSrc.loading,
    loadDelatList: delatSrc.load,
    // barcode / grid
    scannedBarcodes, selectedGridItems, showScanner, setShowScanner,
    loading, scanning, saving, columnTotals,
    // refs
    scrollViewRef, scannerSectionY,
    // handlers
    handleBarcodeScanned, handleSelectItem, handleSelectAll,
    handleRemoveSelected, handleClearAll, handleTotalsCalculated, handleSave,
  };
};
