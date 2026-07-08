import { useState, useEffect, useCallback } from 'react';
import { Alert } from 'react-native';
import { inwardService } from '../services/inwardService';

export const useInwardCheckingViewModel = () => {
  // ─── Form field state ────────────────────────────────────────────────────────
  const [party, setParty] = useState(null);
  const [register, setRegister] = useState(null);
  const [checker, setChecker] = useState(null);
  const [godown, setGodown] = useState(null);
  const [challanNo, setChallanNo] = useState('');
  const [wMtrs, setWMtrs] = useState('');
  const [remark, setRemark] = useState('');

  // ─── Dropdown data state ─────────────────────────────────────────────────────
  const [partyList, setPartyList] = useState([]);
  const [registerList, setRegisterList] = useState([]);
  const [checkerList, setCheckerList] = useState([]);
  const [godownList, setGodownList] = useState([]);
  const [dropdownLoading, setDropdownLoading] = useState(false);

  // ─── Barcode / grid state ────────────────────────────────────────────────────
  const [scannedBarcodes, setScannedBarcodes] = useState([]);
  const [selectedGridItems, setSelectedGridItems] = useState([]);
  const [showScanner, setShowScanner] = useState(false);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [processingBarcodes, setProcessingBarcodes] = useState([]);
  const [columnTotals, setColumnTotals] = useState({});

  // ─── Load all dropdowns on mount ─────────────────────────────────────────────
  useEffect(() => {
    loadDropdownData();
  }, []);

  const loadDropdownData = async () => {
    setDropdownLoading(true);
    try {
      const [registerRes, partyRes, checkerRes, godownRes] = await Promise.all([
        inwardService.fetchRegisterData(),
        inwardService.fetchPartyData(),
        inwardService.fetchCheckerData(),
        inwardService.fetchGodownData(),
      ]);

      if (registerRes.success) setRegisterList(registerRes.data);
      if (partyRes.success) setPartyList(partyRes.data);
      if (checkerRes.success) setCheckerList(checkerRes.data);
      if (godownRes.success) setGodownList(godownRes.data);
    } catch (error) {
      console.error('Error loading inward dropdown data:', error);
    } finally {
      setDropdownLoading(false);
    }
  };

  // ─── Barcode helpers ──────────────────────────────────────────────────────────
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
    setLoading(true);
    try {
      const formvalues = [
        `register=${register || '0'}`,
        `party=${party || '0'}`,
        `challanno=${challanNo || ''}`,
        `checker=${checker || '0'}`,
        `godown=${godown || '0'}`,
        `w_mtrs=${wMtrs || '0'}`,
        `remark=''${remark || '-'}''`,
      ].join('||');

      const response = await inwardService.scanBarcode({
        barcode,
        formvalues: formvalues,
      });
      //console.log('response==', response);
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
        console.error('Barcode processing error:', error);
      } finally {
        setProcessingBarcodes(prev => prev.filter(b => b !== cleanedBarcode));
        setScanning(false);
      }
    },
    [
      processingBarcodes,
      scannedBarcodes,
      register,
      party,
      challanNo,
      checker,
      godown,
      wMtrs,
      remark,
    ],
  );

  // ─── Grid selection handlers ──────────────────────────────────────────────────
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
              const apiResponse = await inwardService.removeBarcodes({
                barcode: barcodesString,
              });

              console.log('Inward Checking remove API response:', apiResponse);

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
            const apiResponse = await inwardService.removeAllBarcodes({
              barcode: barcodesString,
            });

            console.log('Inward Checking clear API response:', apiResponse);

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

  // ─── Save handler ─────────────────────────────────────────────────────────────
  const performSave = async navigation => {
    setSaving(true);
    try {
      const formvalues = [
        `register=${register || '0'}`,
        `party=${party || '0'}`,
        `challanno=${challanNo || ''}`,
        `checker=${checker || '0'}`,
        `godown=${godown || '0'}`,
        `w_mtrs=${wMtrs || '0'}`,
        `remark=''${remark || '-'}''`,
      ].join('||');

      const response = await inwardService.saveInwardDetails({
        entryno: '',
        formvalues,
      });

      if (response.success === true || response.success === 'true') {
        Alert.alert('Success', 'Inward details saved successfully!', [
          {
            text: 'OK',
            onPress: () => navigation.popToTop(),
          },
        ]);
      } else {
        Alert.alert(
          'Error',
          response.message || response.error || 'Failed to save inward details',
        );
      }
    } catch (error) {
      console.error('Save inward error:', error);
      Alert.alert('Error', 'Failed to save inward details. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleSave = navigation => {
    const missing = [];
    if (!register || register === 0 || register === '0') missing.push('Register');
    if (!party || party === 0 || party === '0') missing.push('Party');
    if (!checker || checker === 0 || checker === '0') missing.push('Checker');
    if (!godown || godown === 0 || godown === '0') missing.push('Godown');
    if (!String(challanNo || '').trim()) missing.push('Challan No');
    if (!wMtrs || Number(wMtrs) === 0) missing.push('W_Mtrs');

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

  // ─── Return public interface ──────────────────────────────────────────────────
  return {
    // Form state
    party,
    setParty,
    register,
    setRegister,
    checker,
    setChecker,
    godown,
    setGodown,
    challanNo,
    setChallanNo,
    wMtrs,
    setWMtrs,
    remark,
    setRemark,

    // Dropdown lists
    partyList,
    registerList,
    checkerList,
    godownList,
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
