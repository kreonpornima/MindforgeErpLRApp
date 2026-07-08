import { useState, useEffect, useCallback, useRef } from 'react';
import { Alert } from 'react-native';
import { godownUpdateService } from '../services/godownUpdateService';

export const useGodownUpdateEntryViewModel = () => {
  // ─── Form field state ──────────────────────────────────────────────────────
  const [fromGodown, setFromGodown] = useState(null);
  const [toGodown, setToGodown] = useState(null);
  const [remark, setRemark] = useState('');

  // ─── Dropdown data state ───────────────────────────────────────────────────
  const [fromGodownList, setFromGodownList] = useState([]);
  const [toGodownList, setToGodownList] = useState([]);
  const [dropdownLoading, setDropdownLoading] = useState(false);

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

  // ─── Load dropdowns on mount ───────────────────────────────────────────────
  useEffect(() => {
    loadDropdownData();
  }, []);

  const loadDropdownData = async () => {
    setDropdownLoading(true);
    try {
      const [fromRes, toRes] = await Promise.all([
        godownUpdateService.fetchGodownData('fromgodown'),
        godownUpdateService.fetchGodownData('togodown'),
      ]);
      if (fromRes.success) setFromGodownList(fromRes.data);
      if (toRes.success) setToGodownList(toRes.data);
    } catch (error) {
      console.error('Error loading godown data:', error);
    } finally {
      setDropdownLoading(false);
    }
  };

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
    [
      `fromgodown=${fromGodown || '0'}`,
      `togodown=${toGodown || '0'}`,
      `remark=${remark || ''}`,
    ].join('||');

  const fetchBarcodeData = async barcode => {
    if (!barcode) {
      Alert.alert('Error', 'No barcode provided');
      return null;
    }

    setLoading(true);
    try {
      const response = await godownUpdateService.scanBarcode({
        barcode,
        formvalues: buildFormValues(),
      });

      console.log('Godown Update Barcode API Response:', response);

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
    [processingBarcodes, scannedBarcodes, fromGodown, toGodown, remark],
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
              const apiResponse = await godownUpdateService.removeBarcodes({
                barcode: barcodesString,
              });

              console.log('Godown Update remove API response:', apiResponse);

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
            const apiResponse = await godownUpdateService.removeAllBarcodes({
              barcode: barcodesString,
            });

            console.log('Godown Update clear API response:', apiResponse);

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
      const response = await godownUpdateService.saveGodownUpdate({
        entryno: '',
        formvalues: buildFormValues(),
      });

      if (response.success === true || response.success === 'true') {
        Alert.alert(
          'Success',
          response.message || 'Godown update saved successfully!',
          [
            {
              text: 'OK',
              onPress: () => navigation.popToTop(),
            },
          ],
        );
      } else {
        Alert.alert('Error', response.message || 'Failed to save godown update');
      }
    } catch (error) {
      console.error('Save error:', error);
      Alert.alert('Error', 'Failed to save godown update. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = navigation => {
    const missing = [];
    if (!fromGodown || fromGodown === 0 || fromGodown === '0') missing.push('From Godown');
    if (!toGodown || toGodown === 0 || toGodown === '0') missing.push('To Godown');

    if (missing.length > 0) {
      Alert.alert(
        'Missing Fields',
        `Please fill the following before saving:\n\n• ${missing.join('\n• ')}`,
      );
      return;
    }

    if (fromGodown === toGodown) {
      Alert.alert('Validation', 'From Godown and To Godown cannot be the same');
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
    fromGodown,
    setFromGodown,
    toGodown,
    setToGodown,
    remark,
    setRemark,

    // Dropdown lists
    fromGodownList,
    toGodownList,
    dropdownLoading,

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
