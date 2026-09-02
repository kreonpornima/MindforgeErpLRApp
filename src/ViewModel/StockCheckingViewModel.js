import { useState, useCallback, useRef, useEffect } from 'react';
import { Alert } from 'react-native';
import { stockService } from '../services/stockService';
import { inwardService } from '../services/inwardService';
import { useLazyList } from '../hooks/useLazyList';

export const useStockCheckingViewModel = ({ selectedItems, formData, challanData } = {}) => {
  // ─── Dropdown field state ───────────────────────────────────────────────────
  const [checker, setChecker] = useState(null);
  const [godown, setGodown] = useState(null);
  const [rack, setRack] = useState(null);

  // ─── Dropdown data (each fetched on first open, not on mount) ───────────────
  const checkerSrc = useLazyList(inwardService.fetchStockCheckerData, 'stock/checker');
  const godownSrc = useLazyList(inwardService.fetchStockGodownData, 'stock/godown');
  const rackSrc = useLazyList(inwardService.fetchStockRackData, 'stock/rack');

  // ─── Barcode / grid state ───────────────────────────────────────────────────
  const [scannedBarcodes, setScannedBarcodes] = useState([]);
  const [selectedGridItems, setSelectedGridItems] = useState([]);
  const [showScanner, setShowScanner] = useState(false);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [processingBarcodes, setProcessingBarcodes] = useState([]);
  const [columnTotals, setColumnTotals] = useState({});

  // ─── Refs for scroll-to-scanner ─────────────────────────────────────────────
  const scrollViewRef = useRef(null);
  const scannerSectionY = useRef(null);

  // ─── Pre-fill the grid on module open (case 48 / app_add_sp) ────────────────
  // Barcodes staged in ord_barscan from a previous session are still there —
  // load them so the grid matches server state and duplicates are visible.
  useEffect(() => {
    (async () => {
      const res = await stockService.fetchSavedBarcodes({ formvalues: '' });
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

  const prepareBarcodesForAPI = items =>
    items
      .map(item =>
        cleanBarcode(item.Barcode || item.scannedBarcode || item.barcode || ''),
      )
      .filter(b => b !== '')
      .join(',');

  const fetchBarcodeData = async barcode => {
    if (!barcode) {
      Alert.alert('Error', 'No barcode provided');
      return null;
    }

    const formvalues = [
      `checker=${checker || '0'}`,
      `godown=${godown || '0'}`,
      `rack=${rack || '0'}`,
    ].join('||');

    setLoading(true);
    try {
      const response = await stockService.scanBarcode({
        barcode: barcode,
        formvalues: formvalues,
      });

      console.log('Barcode API Response:', response);

      if (
        response.data &&
        Array.isArray(response.data) &&
        response.data.length > 0
      ) {
        const item = response.data[0];
        // Check if the item's Msg/msg field contains "Not Found"
        const msgValue = item.Msg || item.msg || '';
        if (/not\s*found/i.test(msgValue)) {
          const msgKey = item.Msg !== undefined ? 'Msg' : 'msg';
          return { ...item, [msgKey]: 'Not Found', _notFound: true };
        }
        return item;
      } else {
        return null;
      }
    } catch (error) {
      console.error('Barcode scan error:', error);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const handleBarcodeScanned = useCallback(
    async barcodeData => {
      if (!barcodeData) return;

      const cleanedBarcode = cleanBarcode(barcodeData);

      if (processingBarcodes.includes(cleanedBarcode)) {
        return;
      }

      const alreadyScanned = scannedBarcodes.some(item => {
        const itemBarcode =
          item.Barcode || item.scannedBarcode || item.barcode || '';
        return cleanBarcode(itemBarcode) === cleanedBarcode;
      });

      if (alreadyScanned) return;

      setProcessingBarcodes(prev => [...prev, cleanedBarcode]);
      setScanning(true);

      try {
        const barcodeItem = await fetchBarcodeData(cleanedBarcode);

        if (barcodeItem) {
          const newItem = {
            ...barcodeItem,
            id: `${Date.now()}_${cleanedBarcode}`,
          };
          setScannedBarcodes(prev => [newItem, ...prev]);
        } else {
          const notFoundItem = { _notFound: true, id: `${Date.now()}_${cleanedBarcode}` };
          const existingItem = scannedBarcodes.find(item => !item._notFound);
          if (existingItem) {
            Object.keys(existingItem).forEach(key => {
              if (key !== 'id' && key !== '_notFound') {
                notFoundItem[key] = '';
              }
            });
          }
          const barcodeKey = existingItem
            ? Object.keys(existingItem).find(k => k.toLowerCase().includes('barcode')) || 'Barcode'
            : 'Barcode';
          notFoundItem[barcodeKey] = cleanedBarcode + ' - Not Found';
          setScannedBarcodes(prev => [notFoundItem, ...prev]);
        }
      } catch (error) {
        console.error('Barcode scan error:', error);
      } finally {
        setProcessingBarcodes(prev => prev.filter(b => b !== cleanedBarcode));
        setScanning(false);
      }
    },
    [processingBarcodes, scannedBarcodes, checker, godown, rack],
  );

  // ─── Grid selection handlers ────────────────────────────────────────────────
  const handleSelectItem = item => {
    setSelectedGridItems(prev => {
      const isSelected = prev.some(
        s => s.id === item.id || s.Barcode === item.Barcode,
      );
      if (isSelected) {
        return prev.filter(s => s.id !== item.id && s.Barcode !== item.Barcode);
      }
      return [...prev, item];
    });
  };

  const handleSelectAll = () => {
    if (selectedGridItems.length === scannedBarcodes.length) {
      setSelectedGridItems([]);
    } else {
      setSelectedGridItems([...scannedBarcodes]);
    }
  };

  const removeItemsFromUI = () => {
    setScannedBarcodes(prev =>
      prev.filter(
        item =>
          !selectedGridItems.some(
            s => s.id === item.id || s.Barcode === item.Barcode,
          ),
      ),
    );
    setSelectedGridItems([]);
  };

  const handleRemoveSelected = async () => {
    if (selectedGridItems.length === 0) {
      Alert.alert('Info', 'Please select items to remove');
      return;
    }

    const barcodesString = prepareBarcodesForAPI(selectedGridItems);

    if (barcodesString === '') {
      Alert.alert('Warning', 'No valid barcodes found in selected items');
      return;
    }

    Alert.alert(
      'Confirm Removal',
      `Remove ${selectedGridItems.length} selected item(s)?\n\nBarcodes: ${barcodesString}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);
              const apiResponse = await stockService.removeBarcodes({
                barcode: barcodesString,
              });

              console.log('Stock Checking remove API response:', apiResponse);

              const isSuccess =
                apiResponse.success === true ||
                apiResponse.error === 0 ||
                apiResponse.response === 'true';

              if (isSuccess) {
                removeItemsFromUI();
                Alert.alert('Success', 'Items removed successfully');
              } else {
                Alert.alert(
                  'Server Error',
                  'Failed to remove from server. Remove locally anyway?',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Remove Locally',
                      onPress: () => {
                        removeItemsFromUI();
                        Alert.alert('Info', 'Items removed locally');
                      },
                    },
                  ],
                );
              }
            } catch (error) {
              console.error('Remove error:', error);
              Alert.alert(
                'Connection Error',
                'Failed to connect to server. Remove locally?',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Remove Locally',
                    onPress: () => {
                      removeItemsFromUI();
                      Alert.alert('Info', 'Items removed locally');
                    },
                  },
                ],
              );
            } finally {
              setLoading(false);
            }
          },
        },
      ],
    );
  };

  const handleClearAll = () => {
    if (scannedBarcodes.length === 0) return;

    Alert.alert('Confirm Clear', 'Clear all scanned items?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All',
        style: 'destructive',
        onPress: async () => {
          try {
            const barcodesString = prepareBarcodesForAPI(scannedBarcodes);

            if (barcodesString === '') {
              Alert.alert('Warning', 'No valid barcodes found to remove');
              return;
            }

            setLoading(true);
            const apiResponse = await stockService.removeAllBarcodes({
              barcode: barcodesString,
            });

            console.log('Stock Checking clear API response:', apiResponse);

            const isSuccess =
              apiResponse.success === true ||
              apiResponse.error === 0 ||
              apiResponse.response === 'true' ||
              apiResponse.message?.toLowerCase().includes('success');

            if (isSuccess) {
              setScannedBarcodes([]);
              setSelectedGridItems([]);
              Alert.alert('Success', 'All items removed successfully');
            } else {
              Alert.alert(
                'Server Error',
                'Failed to remove from server. Clear locally anyway?',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Clear Locally',
                    onPress: () => {
                      setScannedBarcodes([]);
                      setSelectedGridItems([]);
                      Alert.alert('Info', 'Items cleared locally');
                    },
                  },
                ],
              );
            }
          } catch (error) {
            console.error('Clear All error:', error);
            Alert.alert(
              'Connection Error',
              'Failed to connect to server. Clear locally?',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Clear Locally',
                  onPress: () => {
                    setScannedBarcodes([]);
                    setSelectedGridItems([]);
                    Alert.alert('Info', 'Items cleared locally');
                  },
                },
              ],
            );
          } finally {
            setLoading(false);
          }
        },
      },
    ]);
  };

  const handleTotalsCalculated = useCallback(totals => {
    setColumnTotals(prev => {
      if (JSON.stringify(prev) === JSON.stringify(totals)) return prev;
      return totals;
    });
  }, []);

  // ─── Save handler ───────────────────────────────────────────────────────────
  const handleSave = async navigation => {
    setSaving(true);
    try {
      const formvalues = [
        `checker=${checker || '0'}`,
        `godown=${godown || '0'}`,
        `rack=${rack || '0'}`,
      ].join('||');

      const response = await stockService.saveOrderDetails({
        entryno: '',
        formvalues,
      });

      if (response.success === true || response.success === 'true') {
        Alert.alert('Success', 'Order details saved successfully!', [
          {
            text: 'OK',
            onPress: () => navigation.popToTop(),
          },
        ]);
      } else {
        Alert.alert(
          'Error',
          response.message || 'Failed to save order details',
        );
      }
    } catch (error) {
      console.error('Save error:', error);
      Alert.alert('Error', 'Failed to save order details. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // ─── Return public interface ────────────────────────────────────────────────
  return {
    // Form state
    checker,
    setChecker,
    godown,
    setGodown,
    rack,
    setRack,

    // Dropdown lists
    checkerList: checkerSrc.data,
    checkerLoading: checkerSrc.loading,
    loadCheckerList: checkerSrc.load,
    godownList: godownSrc.data,
    godownLoading: godownSrc.loading,
    loadGodownList: godownSrc.load,
    rackList: rackSrc.data,
    rackLoading: rackSrc.loading,
    loadRackList: rackSrc.load,

    // Barcode / grid
    scannedBarcodes,
    selectedGridItems,
    showScanner,
    setShowScanner,
    loading,
    scanning,
    saving,
    columnTotals,

    // Refs
    scrollViewRef,
    scannerSectionY,

    // Handlers
    handleBarcodeScanned,
    handleSelectItem,
    handleSelectAll,
    handleRemoveSelected,
    handleClearAll,
    handleTotalsCalculated,
    handleSave,
  };
};
