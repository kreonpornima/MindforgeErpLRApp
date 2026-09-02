import { useState, useEffect, useCallback, useRef } from 'react';
import { Alert } from 'react-native';
import { rackUpdateService } from '../services/rackUpdateService';
import { useLazyList } from '../hooks/useLazyList';

export const useRackUpdateViewModel = () => {
  // ─── Form field state ──────────────────────────────────────────────────────
  const [godown, setGodown] = useState(null);
  const [rack, setRack] = useState(null);

  // ─── Dropdown data state ───────────────────────────────────────────────────
  // Godown loads on first open; Rack still cascades off the chosen godown.
  const godownSrc = useLazyList(rackUpdateService.fetchGodownData, 'rackUpdate/godown');
  const [rackList, setRackList] = useState([]);
  const [rackLoading, setRackLoading] = useState(false);

  // ─── Barcode state ─────────────────────────────────────────────────────────
  const [scannedBarcodes, setScannedBarcodes] = useState([]);
  const [selectedGridItems, setSelectedGridItems] = useState([]);
  const [showScanner, setShowScanner] = useState(false);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [processingBarcodes, setProcessingBarcodes] = useState([]);
  const [columnTotals, setColumnTotals] = useState({});

  // ─── Refs for scroll-to-scanner ────────────────────────────────────────────
  const scrollViewRef = useRef(null);
  const scannerSectionY = useRef(null);

  // ─── Reload rack list when godown changes ──────────────────────────────────
  useEffect(() => {
    if (godown) {
      loadRackData(godown);
    } else {
      setRackList([]);
      setRack(null);
    }
  }, [godown]);

  const loadRackData = async godownId => {
    setRackLoading(true);
    setRack(null);
    try {
      const rackRes = await rackUpdateService.fetchRackData(godownId);
      if (rackRes.success) setRackList(rackRes.data);
    } catch (error) {
      console.error('Error loading rack data:', error);
    } finally {
      setRackLoading(false);
    }
  };

  // ─── Pre-fill the grid on module open (case 48 / app_add_sp) ───────────────
  // Barcodes staged in ord_barscan from a previous session are still there —
  // load them so the grid matches server state and duplicates are visible.
  useEffect(() => {
    (async () => {
      const res = await rackUpdateService.fetchSavedBarcodes({ formvalues: '' });
      if (res.success && Array.isArray(res.data) && res.data.length) {
        setScannedBarcodes(
          res.data.map((item, i) => ({ ...item, id: item.id || `saved_${i}` })),
        );
      }
    })();
  }, []);

  // ─── Barcode helpers ───────────────────────────────────────────────────────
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

  const buildFormValues = () =>
    [`godown=${godown || '0'}`, `rack=${rack || '0'}`].join('||');

  const fetchBarcodeData = async barcode => {
    if (!barcode) {
      Alert.alert('Error', 'No barcode provided');
      return null;
    }

    setLoading(true);
    try {
      const response = await rackUpdateService.scanBarcode({
        barcode,
        formvalues: buildFormValues(),
      });

      console.log('Rack Update Barcode API Response:', response);

      if (
        response.data &&
        Array.isArray(response.data) &&
        response.data.length > 0
      ) {
        const item = response.data[0];
        const msgValue = item.Msg || item.msg || '';
        if (/not\s*found/i.test(msgValue)) {
          const msgKey = item.Msg !== undefined ? 'Msg' : 'msg';
          return { ...item, [msgKey]: 'Not Found', _notFound: true };
        }
        return item;
      }
      return null;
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

      if (processingBarcodes.includes(cleanedBarcode)) return;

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
          const notFoundItem = {
            _notFound: true,
            id: `${Date.now()}_${cleanedBarcode}`,
          };
          const existingItem = scannedBarcodes.find(item => !item._notFound);
          if (existingItem) {
            Object.keys(existingItem).forEach(key => {
              if (key !== 'id' && key !== '_notFound') {
                notFoundItem[key] = '';
              }
            });
          }
          const barcodeKey = existingItem
            ? Object.keys(existingItem).find(k =>
                k.toLowerCase().includes('barcode'),
              ) || 'Barcode'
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
    [processingBarcodes, scannedBarcodes, godown, rack],
  );

  // ─── Grid selection handlers ───────────────────────────────────────────────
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
              const apiResponse = await rackUpdateService.removeBarcodes({
                barcode: barcodesString,
              });

              console.log('Rack Update remove API response:', apiResponse);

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
            const apiResponse = await rackUpdateService.removeAllBarcodes({
              barcode: barcodesString,
            });

            console.log('Rack Update clear API response:', apiResponse);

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

  // ─── Save handler ──────────────────────────────────────────────────────────
  const performSave = async navigation => {
    setSaving(true);
    try {
      const response = await rackUpdateService.saveRackUpdate({
        entryno: '',
        formvalues: buildFormValues(),
      });

      if (response.success === true || response.success === 'true') {
        Alert.alert(
          'Success',
          response.message || 'Rack update saved successfully!',
          [
            {
              text: 'OK',
              onPress: () => navigation.popToTop(),
            },
          ],
        );
      } else {
        Alert.alert('Error', response.message || 'Failed to save rack update');
      }
    } catch (error) {
      console.error('Save error:', error);
      Alert.alert('Error', 'Failed to save rack update. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = navigation => {
    const missing = [];
    if (!godown || godown === 0 || godown === '0') missing.push('Godown');
    if (!rack || rack === 0 || rack === '0') missing.push('Rack No.');

    if (missing.length > 0) {
      Alert.alert(
        'Missing Fields',
        `Please fill the following before saving:\n\n• ${missing.join('\n• ')}`,
      );
      return;
    }

    if (!scannedBarcodes || scannedBarcodes.length === 0) {
      Alert.alert('No Barcodes', 'Please scan at least one barcode before saving.');
      return;
    }

    Alert.alert(
      'Confirm Save',
      'Do you want to save?',
      [
        { text: 'No', style: 'cancel' },
        { text: 'Yes', onPress: () => performSave(navigation) },
      ],
      { cancelable: true },
    );
  };

  return {
    // Form state
    godown,
    setGodown,
    rack,
    setRack,

    // Dropdown lists
    godownList: godownSrc.data,
    godownLoading: godownSrc.loading,
    loadGodownList: godownSrc.load,
    rackList,
    rackLoading,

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
