import { useState, useEffect, useCallback, useRef } from 'react';
import { Alert } from 'react-native';
import { API_CONFIG, buildOrderPdfUrl } from '../config/api';
import { salesService } from '../services/salesService';
import { storageService } from '../services/storageService';

export const useSalesChallanDetailViewModel = ({
  selectedItems,
  formData,
  challanData,
}) => {
  // ─── Form state ───────────────────────────────────────────────────────────────
  const [detailsData, setDetailsData] = useState({
    party: '',
    orderNos: '',
    deliveryAt: '',
    transport: '',
    noOfBales: '',
    baleno: '',
    remark: '',
  });

  // ─── Consignee dropdown ───────────────────────────────────────────────────────
  const [consignee, setConsignee] = useState(null);
  const [consigneeList, setConsigneeList] = useState([]);
  const [dropdownLoading, setDropdownLoading] = useState(false);

  // ─── Barcode / grid state ─────────────────────────────────────────────────────
  const [scannedBarcodes, setScannedBarcodes] = useState([]);
  const [selectedGridItems, setSelectedGridItems] = useState([]);
  const [showScanner, setShowScanner] = useState(false);
  const [loading, setLoading] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [processingBarcodes, setProcessingBarcodes] = useState([]);
  const [columnTotals, setColumnTotals] = useState({});

  // ─── Initialise form from challanData / route params ─────────────────────────
  useEffect(() => {
    if (challanData) {
      console.log('API Data received:', challanData);
      setDetailsData(prev => ({
        ...prev,
        party: challanData.party || formData?.partyid || '',
        orderNos:
          challanData.orderno ||
          selectedItems?.map(item => item.Orderno).join(', ') ||
          '',
        deliveryAt: challanData.deliveryat || '',
        transport: challanData.transport || '',
      }));
    } else {
      setDetailsData(prev => ({
        ...prev,
        party: formData?.partyid || '',
        orderNos: selectedItems?.map(item => item.Orderno).join(', ') || '',
      }));
    }
  }, [challanData, formData, selectedItems]);

  // ─── Load consignee dropdown on mount ────────────────────────────────────────
  useEffect(() => {
    loadConsigneeData();
  }, []);

  const loadConsigneeData = async () => {
    setDropdownLoading(true);
    try {
      const res = await salesService.fetchConsigneeData();
      if (res.success) setConsigneeList(res.data);
    } catch (error) {
      console.error('Error loading consignee data:', error);
    } finally {
      setDropdownLoading(false);
    }
  };

  // ─── Form field change ────────────────────────────────────────────────────────
  const handleFieldChange = (field, value) => {
    setDetailsData(prev => ({ ...prev, [field]: value }));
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

  const buildFormvalues = finalUniqueids => {
    const partyId =
      challanData?.partyid?.toString() || formData?.partyid?.toString() || '0';
    const deliveryatId =
      challanData?.deliveryatid?.toString() || detailsData.deliveryAt || '0';
    const transportId =
      challanData?.transportid?.toString() || detailsData.transport || '0';
    const noOfBales =
      detailsData.noOfBales || scannedBarcodes.length.toString() || '0';
    const baleNo = detailsData.baleno || '0';
    const remarks = detailsData.remark || '';

    return [
      `party=${partyId}`,
      `order_uniqueid=${finalUniqueids || '0'}`,
      `deliveryat=${deliveryatId}`,
      `transport=${transportId}`,
      `noofbales=${noOfBales}`,
      `baleno=${baleNo}`,
      `remark=''${remarks || '-'}''`,
      `consignee=${consignee || '0'}`,
    ].join('||');
  };

  // ─── Load already-scanned barcodes on screen open (case 48) ──────────────────
  // Fetches barcodes that were already scanned/saved for this challan so the user
  // can view them in the grid and avoid making duplicate entries.
  const hasLoadedSavedBarcodes = useRef(false);

  useEffect(() => {
    if (hasLoadedSavedBarcodes.current) return;
    hasLoadedSavedBarcodes.current = true;

    const loadSavedBarcodes = async () => {
      try {
        setLoading(true);

        const uniqueids = challanData?.uniqueid || '';
        const finalUniqueids =
          uniqueids ||
          selectedItems?.map(item => item.uniqueid || item.id).join(',') ||
          '';

        const res = await salesService.fetchSavedBarcodes({
          formvalues: buildFormvalues(finalUniqueids),
        });

        if (res.success && Array.isArray(res.data) && res.data.length > 0) {
          const items = res.data.map((item, index) => ({
            ...item,
            id: item.id || `saved_${Date.now()}_${index}`,
          }));
          setScannedBarcodes(items);
        }
      } catch (error) {
        console.error('Error loading saved barcodes:', error);
      } finally {
        setLoading(false);
      }
    };

    loadSavedBarcodes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challanData]);

  // ─── Scan barcode API call ────────────────────────────────────────────────────
  const fetchBarcodeData = async barcode => {
    if (!barcode) {
      Alert.alert('Error', 'No barcode provided');
      return null;
    }

    const uniqueids = challanData?.uniqueid || '';
    if (!uniqueids) {
      Alert.alert('Error', 'Missing uniqueids from order data');
      return null;
    }

    try {
      let finalUniqueids = uniqueids;
      if (!finalUniqueids || finalUniqueids.trim() === '') {
        finalUniqueids =
          selectedGridItems.length > 0
            ? selectedGridItems.map(item => item.uniqueid || item.id).join(',')
            : scannedBarcodes.map(item => item.uniqueid || item.id).join(',');
      }

      const response = await salesService.scanBarcode({
        uniqueids,
        barcode,
        form: buildFormvalues(finalUniqueids),
      });

      console.log('Barcode API Response:', response);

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
    }
  };

  const handleBarcodeScanned = useCallback(
    async barcodeData => {
      if (!barcodeData) return;

      const cleanedBarcode = cleanBarcode(barcodeData);

      if (processingBarcodes.includes(cleanedBarcode)) return;

      const alreadyExists = scannedBarcodes.some(item => {
        const itemBarcode =
          item.Barcode || item.scannedBarcode || item.barcode || '';
        return cleanBarcode(itemBarcode) === cleanedBarcode;
      });

      if (alreadyExists) return;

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [processingBarcodes, scannedBarcodes, challanData, detailsData, consignee],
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

  const handleTotalsCalculated = useCallback(totals => {
    setColumnTotals(prev => {
      if (JSON.stringify(prev) === JSON.stringify(totals)) return prev;
      return totals;
    });
  }, []);

  // ─── Remove selected ─────────────────────────────────────────────────────────
  const removeItemsFromUI = () => {
    const selectedSet = new Set(selectedGridItems);
    const remainingItems = scannedBarcodes.filter(
      item => !selectedSet.has(item),
    );
    console.log('Remaining items count:', remainingItems.length);
    setScannedBarcodes(remainingItems);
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
              const uniqueids = challanData?.uniqueid || '';
              if (!uniqueids) {
                Alert.alert(
                  'Warning',
                  'Missing order data, removing locally only',
                );
                removeItemsFromUI();
                return;
              }

              setLoading(true);
              const apiResponse = await salesService.removeBarcodes({
                barcode: barcodesString,
              });

              console.log('Remove API Response:', apiResponse);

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

  // ─── Clear all ────────────────────────────────────────────────────────────────
  const handleClearAll = () => {
    if (scannedBarcodes.length === 0) return;

    Alert.alert('Confirm Clear', 'Clear all scanned items?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All',
        style: 'destructive',
        onPress: async () => {
          try {
            const uniqueids = challanData?.uniqueid || '';
            const barcodesString = prepareBarcodesForAPI(scannedBarcodes);

            if (barcodesString === '') {
              Alert.alert('Warning', 'No valid barcodes found to remove');
              return;
            }

            if (uniqueids && barcodesString) {
              setLoading(true);

              const apiResponse = await salesService.removeAllBarcodes({
                barcode: barcodesString,
              });

              console.log('Remove All API Response:', apiResponse);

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
            } else {
              Alert.alert(
                'Warning',
                'Missing required data. Clear items locally?',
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

  // ─── Save handler ─────────────────────────────────────────────────────────────
  const handleSave = async navigation => {
    if (!detailsData.deliveryAt || !detailsData.noOfBales) {
      Alert.alert('Validation Error', 'Please fill required fields');
      return;
    }

    if (scannedBarcodes.length === 0) {
      Alert.alert('Validation Error', 'Please scan at least one barcode');
      return;
    }

    setSaving(true);
    try {
      const uniqueids = challanData?.uniqueid || '';
      let finalUniqueids = uniqueids;
      if (!finalUniqueids || finalUniqueids.trim() === '') {
        finalUniqueids =
          selectedGridItems.length > 0
            ? selectedGridItems.map(item => item.uniqueid || item.id).join(',')
            : scannedBarcodes.map(item => item.uniqueid || item.id).join(',');
      }

      const apiParams = {
        entryno: challanData?.entryno || '',
        formvalues: buildFormvalues(finalUniqueids),
      };

      console.log('API Parameters for case 19:', apiParams);

      const userData = await storageService.getUserData();
      const regId =
        (await storageService.getCurrentRegId()) || userData?.userData?.RegID;
      const fullParams = {
        type: 'general.php',
        case: '19',
        RegID: regId,
        user_id: userData?.userId,
        ...apiParams,
      };
      const fullQueryString = new URLSearchParams(fullParams).toString();
      const fullApiUrl = `${API_CONFIG.BASE_URL1}getMFAPI.php?${fullQueryString}`;
      console.log('Full API URL for case 19 (saveOrderDetails):', fullApiUrl);

      const response = await salesService.saveOrderDetails(apiParams);

      if (response.success === true || response.success === 'true') {
        const result = response.data?.[0];
        if (!result) {
          Alert.alert(
            'Error',
            result.msg || response.msg || 'Unexpected response from server',
          );
          return;
        }
        if (result.entryno) {
          Alert.alert(
            'Success',
            `Challan (${result.entryno}) saved successfully.\n\nDo you want to generate PDF?`,
            [
              {
                text: 'No',
                style: 'cancel',
                onPress: () => navigation.popToTop(),
              },
              {
                text: 'Yes',
                onPress: () => {
                  const pdfUrl = buildOrderPdfUrl(result.entryno);
                  navigation.replace('PdfReportScreen', { pdfUrl });
                },
              },
            ],
          );
        } else {
          Alert.alert('Error', result.msg || 'Failed to save order details');
        }
      } else {
        Alert.alert(
          'Error',
          response.message || response.msg || 'Failed to save order details',
        );
      }
    } catch (error) {
      console.error('Save error:', error);
      Alert.alert('Error', 'Failed to save order details. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  // ─── Return public interface ──────────────────────────────────────────────────
  return {
    // Form
    detailsData,
    handleFieldChange,

    // Consignee
    consignee,
    setConsignee,
    consigneeList,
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
