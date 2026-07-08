import React, { useCallback, useMemo, useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from '@react-navigation/native';
import { Dropdown } from 'react-native-element-dropdown';
import { COLORS, SIZES, FONTS } from '../../utils/constants';
import BarcodeScannerNew from '../../components/BarcodeScannerNew';
import ColumnBasedGrid from '../../components/ColumnBasedGrid';
import { SALES_CHALLAN_DETAIL_SCHEMA, TEMP_BARCODE_DATA } from './salesChallanSchema';

/**
 * Dynamic Sales Challan Detail Screen – driven by SALES_CHALLAN_DETAIL_SCHEMA.
 *
 * Supports typeIds: 1 (text), 2 (numeric), 3 (dropdown), 6 (label),
 * 11 (multi-barcode grid), 13 (read-only text).
 *
 * Barcode scans resolve to mock data from schema.barcodeDataMap.
 */
const DynamicSalesChallanDetailScreen = ({ navigation, route }) => {
  const { selectedItems, formData: parentFormData, partyLabel, orderNos } =
    route.params || {};

  const schema = route?.params?.detailSchema || SALES_CHALLAN_DETAIL_SCHEMA;
  const barcodeDataMap = schema.barcodeDataMap || TEMP_BARCODE_DATA;

  const orderedFields = useMemo(
    () =>
      [...(schema.fields || [])].sort(
        (a, b) => (a.sequence || 0) - (b.sequence || 0),
      ),
    [schema],
  );

  // ─── Form state ────────────────────────────────────────────────────────────
  const [detailFormData, setDetailFormData] = useState({
    party: partyLabel || parentFormData?.partyid || '',
    orderNos: orderNos || '',
    consignee: '',
    deliveryAt: '',
    transport: '',
    noOfBales: '',
    baleno: '',
    remark: '',
  });

  // ─── Barcode state ─────────────────────────────────────────────────────────
  const [scannedBarcodes, setScannedBarcodes] = useState([]);
  const [selectedGridItems, setSelectedGridItems] = useState([]);
  const [showScanner, setShowScanner] = useState(false);
  const [columnTotals, setColumnTotals] = useState({});

  const scrollViewRef = useRef(null);
  const scannerSectionY = useRef(null);

  // ─── Back handler ──────────────────────────────────────────────────────────
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        navigation.goBack();
        return true;
      });
      return () => sub.remove();
    }, [navigation]),
  );

  // ─── Field change ──────────────────────────────────────────────────────────
  const handleFieldChange = (fieldId, value) => {
    setDetailFormData(prev => ({ ...prev, [fieldId]: value }));
  };

  // ─── Barcode handlers ──────────────────────────────────────────────────────
  const handleBarcodeScanned = useCallback(
    barcodeData => {
      if (!barcodeData) return;
      const code = barcodeData.trim();

      // Check duplicate
      if (scannedBarcodes.some(it => it.Barcode === code)) return;

      // Look up in mock data
      const mockItem = barcodeDataMap[code];
      if (mockItem) {
        const newItem = { ...mockItem, id: `${Date.now()}_${code}` };
        setScannedBarcodes(prev => [newItem, ...prev]);
      } else {
        // Not found – add with "Not Found" marker
        const notFoundItem = {
          Barcode: code + ' - Not Found',
          Quality: '',
          Design: '',
          Shade: '',
          Qty: 0,
          Meters: 0,
          _notFound: true,
          id: `${Date.now()}_${code}`,
        };
        setScannedBarcodes(prev => [notFoundItem, ...prev]);
      }
    },
    [scannedBarcodes, barcodeDataMap],
  );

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

  const handleRemoveSelected = () => {
    if (selectedGridItems.length === 0) return;
    Alert.alert(
      'Confirm Removal',
      `Remove ${selectedGridItems.length} selected item(s)?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => {
            const selectedSet = new Set(selectedGridItems.map(s => s.id));
            setScannedBarcodes(prev => prev.filter(it => !selectedSet.has(it.id)));
            setSelectedGridItems([]);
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
        onPress: () => {
          setScannedBarcodes([]);
          setSelectedGridItems([]);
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

  // ─── Validation & Save ─────────────────────────────────────────────────────
  const handleSave = () => {
    const errors = [];

    orderedFields.forEach(f => {
      if (!f.required) return;
      const v = detailFormData[f.id];

      if (f.typeId === 11) {
        if (scannedBarcodes.length === 0) errors.push('Scan at least one barcode');
        return;
      }

      const isEmpty =
        v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

      if (isEmpty) errors.push(f.label);
    });

    if (errors.length > 0) {
      Alert.alert(
        'Validation Error',
        `Please fix the following:\n\n${errors.map(e => `\u2022 ${e}`).join('\n')}`,
      );
      return;
    }

    // Demo save – just show the collected data
    const savePayload = {
      ...detailFormData,
      scannedBarcodes: scannedBarcodes.map(b => b.Barcode),
      barcodeCount: scannedBarcodes.length,
    };

    Alert.alert(
      'Sales Challan Saved (Demo)',
      JSON.stringify(savePayload, null, 2),
      [
        {
          text: 'OK',
          onPress: () => navigation.popToTop(),
        },
      ],
    );
    console.log('Dynamic Sales Challan Detail =>', savePayload);
  };

  // ─── Helpers ───────────────────────────────────────────────────────────────
  const formatColumnName = key => {
    const formatted = key.replace(/([A-Z])/g, ' $1');
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  };

  const renderTotalValue = value => {
    if (typeof value === 'number') {
      return Number.isInteger(value) ? value.toString() : value.toFixed(2);
    }
    return String(value);
  };

  // ─── Per-type field renderers ──────────────────────────────────────────────

  const renderTextField = field => {
    const extraProps = {};
    if (field.multiline) {
      extraProps.multiline = true;
      extraProps.numberOfLines = 3;
      extraProps.textAlignVertical = 'top';
    }

    return (
      <View style={styles.fieldContainer}>
        <Text style={styles.fieldLabel}>
          {field.label}
          {field.required && <Text style={styles.required}> *</Text>}
        </Text>
        <TextInput
          style={[styles.input, field.multiline && styles.multilineInput]}
          value={detailFormData[field.id] || ''}
          placeholder={field.placeholder || `Enter ${field.label}`}
          placeholderTextColor={COLORS.gray}
          onChangeText={val => handleFieldChange(field.id, val)}
          {...extraProps}
        />
      </View>
    );
  };

  const renderNumericField = field => (
    <View style={styles.fieldContainer}>
      <Text style={styles.fieldLabel}>
        {field.label}
        {field.required && <Text style={styles.required}> *</Text>}
      </Text>
      <TextInput
        style={styles.input}
        value={detailFormData[field.id] || ''}
        placeholder={field.placeholder || `Enter ${field.label}`}
        placeholderTextColor={COLORS.gray}
        keyboardType="numeric"
        onChangeText={val =>
          handleFieldChange(field.id, val.replace(/[^0-9.]/g, ''))
        }
      />
    </View>
  );

  const renderReadOnlyField = field => (
    <View style={styles.fieldContainer}>
      <Text style={styles.fieldLabel}>{field.label}</Text>
      <View style={[styles.input, styles.readOnlyInput]}>
        <Text
          style={styles.readOnlyText}
          numberOfLines={field.multiline ? undefined : 1}
        >
          {detailFormData[field.id] || '-'}
        </Text>
      </View>
    </View>
  );

  const renderDropdownField = field => (
    <View style={styles.fieldContainer}>
      <Text style={styles.fieldLabel}>
        {field.label}
        {field.required && <Text style={styles.required}> *</Text>}
      </Text>
      <Dropdown
        style={styles.dropdown}
        placeholderStyle={styles.placeholderStyle}
        selectedTextStyle={styles.selectedTextStyle}
        inputSearchStyle={styles.inputSearchStyle}
        iconStyle={styles.iconStyle}
        data={field.options || []}
        search={(field.options || []).length > 5}
        maxHeight={300}
        labelField="label"
        valueField="value"
        placeholder={field.placeholder || `Select ${field.label}`}
        searchPlaceholder="Search..."
        value={detailFormData[field.id]}
        onChange={item => handleFieldChange(field.id, item.value)}
      />
    </View>
  );

  const renderLabelBlock = field => (
    <View style={styles.fieldContainer}>
      <View style={styles.labelBlock}>
        <Text style={styles.labelBlockTitle}>{field.label}</Text>
        {field.description ? (
          <Text style={styles.labelBlockDesc}>{field.description}</Text>
        ) : null}
      </View>
    </View>
  );

  const renderBarcodeGrid = field => (
    <View
      style={styles.fieldContainer}
      onLayout={e => {
        scannerSectionY.current = e.nativeEvent.layout.y;
      }}
    >
      {/* Scan Button */}
      <TouchableOpacity
        style={styles.scanButton}
        onPress={() => {
          const next = !showScanner;
          setShowScanner(next);
          if (next) {
            setTimeout(() => {
              if (scannerSectionY.current != null) {
                scrollViewRef.current?.scrollTo({
                  y: scannerSectionY.current + 10,
                  animated: true,
                });
              }
            }, 300);
          }
        }}
      >
        <Icon
          name={showScanner ? 'barcode-off' : 'barcode-scan'}
          size={24}
          color={COLORS.white}
        />
        <Text style={styles.scanButtonText}>
          {showScanner ? 'Hide Scanner' : 'Scan Barcode'}
        </Text>
      </TouchableOpacity>

      {showScanner && (
        <BarcodeScannerNew
          onBarcodeScanned={handleBarcodeScanned}
          onClose={() => setShowScanner(false)}
          isVisible={showScanner}
        />
      )}

      {/* Summary */}
      <View style={styles.barcodeSummary}>
        <Text style={styles.summaryText}>
          Scanned: {scannedBarcodes.length} barcode(s)
        </Text>
        <Text style={styles.summaryText}>
          Selected: {selectedGridItems.length} item(s)
        </Text>
      </View>

      {/* Column Totals */}
      {Object.keys(columnTotals).length > 0 && (
        <View style={styles.totalsContainer}>
          {Object.entries(columnTotals).map(([key, value]) => (
            <View key={key} style={styles.totalItem}>
              <Text style={styles.totalLabel}>
                Total {formatColumnName(key)}:
              </Text>
              <Text style={styles.totalValue}>{renderTotalValue(value)}</Text>
            </View>
          ))}
        </View>
      )}

      {/* Grid or Empty */}
      {scannedBarcodes.length > 0 ? (
        <>
          <ColumnBasedGrid
            data={scannedBarcodes}
            selectedItems={selectedGridItems}
            onSelectItem={handleSelectItem}
            onTotalsCalculated={handleTotalsCalculated}
          />

          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[styles.actionButton, styles.selectAllBtn]}
              onPress={handleSelectAll}
            >
              <Icon
                name={
                  selectedGridItems.length === scannedBarcodes.length
                    ? 'checkbox-marked'
                    : 'checkbox-blank-outline'
                }
                size={20}
                color={COLORS.primary}
              />
              <Text style={styles.actionButtonText}>
                {selectedGridItems.length === scannedBarcodes.length
                  ? 'Deselect All'
                  : 'Select All'}
              </Text>
            </TouchableOpacity>

            {selectedGridItems.length > 0 && (
              <TouchableOpacity
                style={[styles.actionButton, styles.removeButton]}
                onPress={handleRemoveSelected}
              >
                <Icon name="delete" size={20} color={COLORS.white} />
                <Text style={[styles.actionButtonText, { color: COLORS.white }]}>
                  Remove ({selectedGridItems.length})
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.actionButton, styles.clearButton]}
              onPress={handleClearAll}
            >
              <Icon name="delete-sweep" size={20} color={COLORS.white} />
              <Text style={[styles.actionButtonText, { color: COLORS.white }]}>
                Clear All
              </Text>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <View style={styles.emptyContainer}>
          <Icon name="barcode-off" size={60} color={COLORS.gray} />
          <Text style={styles.emptyTitle}>No Barcodes Scanned</Text>
          <Text style={styles.emptySubtitle}>
            Click "Scan Barcode" to start scanning
          </Text>
        </View>
      )}
    </View>
  );

  // ─── Dispatch to the right renderer ────────────────────────────────────────
  const renderField = field => {
    switch (field.typeId) {
      case 1:
        return renderTextField(field);
      case 2:
        return renderNumericField(field);
      case 3:
        return renderDropdownField(field);
      case 6:
        return renderLabelBlock(field);
      case 11:
        return renderBarcodeGrid(field);
      case 13:
        return renderReadOnlyField(field);
      default:
        return (
          <Text style={styles.errorText}>
            Unsupported typeId: {field.typeId}
          </Text>
        );
    }
  };

  // ─── Main render ───────────────────────────────────────────────────────────
  return (
    <SafeAreaView style={styles.topSafeArea} edges={['top']}>
      <SafeAreaView style={styles.mainContainer} edges={['bottom']}>
        <KeyboardAvoidingView
          style={styles.keyboardView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
            >
              <Icon name="arrow-left" size={24} color={COLORS.white} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>
              {schema.title || 'Order Details'}
            </Text>
            <View style={styles.headerRight} />
          </View>

          {/* Content */}
          <ScrollView
            ref={scrollViewRef}
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {schema.subtitle ? (
              <Text style={styles.subtitle}>{schema.subtitle}</Text>
            ) : null}

            {orderedFields.map(field => (
              <View key={field.id}>{renderField(field)}</View>
            ))}

            {/* Save Button */}
            <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
              <Icon name="content-save" size={24} color={COLORS.white} />
              <Text style={styles.saveButtonText}>Save Sales Challan</Text>
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  topSafeArea: {
    flex: 1,
    backgroundColor: COLORS.primary,
  },
  mainContainer: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  keyboardView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.medium,
    paddingVertical: SIZES.medium,
    backgroundColor: COLORS.primary,
  },
  backButton: {
    padding: SIZES.small,
  },
  headerTitle: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  headerRight: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: SIZES.medium,
    paddingBottom: 300,
  },
  subtitle: {
    fontSize: SIZES.small,
    color: COLORS.gray,
    fontFamily: FONTS.regular,
    marginBottom: SIZES.medium,
    textAlign: 'center',
  },
  fieldContainer: {
    marginBottom: SIZES.medium,
  },
  fieldLabel: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
    marginBottom: SIZES.small,
  },
  required: {
    color: COLORS.danger,
  },
  input: {
    borderWidth: 1,
    borderColor: COLORS.gray,
    borderRadius: SIZES.base,
    paddingHorizontal: SIZES.medium,
    paddingVertical: 12,
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
    backgroundColor: COLORS.white,
  },
  multilineInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  readOnlyInput: {
    backgroundColor: COLORS.lightGray,
    justifyContent: 'center',
  },
  readOnlyText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
  },
  dropdown: {
    height: 50,
    borderColor: COLORS.gray,
    borderWidth: 1,
    borderRadius: SIZES.base,
    paddingHorizontal: SIZES.medium,
    backgroundColor: COLORS.white,
  },
  placeholderStyle: {
    fontSize: SIZES.medium,
    color: COLORS.gray,
    fontFamily: FONTS.regular,
  },
  selectedTextStyle: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
  },
  inputSearchStyle: {
    height: 40,
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
  },
  iconStyle: {
    width: 20,
    height: 20,
  },
  labelBlock: {
    padding: SIZES.medium,
    backgroundColor: COLORS.veryLightGray,
    borderRadius: SIZES.base,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.primary,
  },
  labelBlockTitle: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.darkGray,
  },
  labelBlockDesc: {
    fontSize: SIZES.small,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    marginTop: 4,
  },
  scanButton: {
    backgroundColor: COLORS.secondary,
    borderRadius: SIZES.base,
    height: 40,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SIZES.small,
    marginBottom: 4,
  },
  scanButtonText: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  barcodeSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SIZES.medium,
    paddingTop: SIZES.medium,
    borderTopWidth: 1,
    borderTopColor: COLORS.lightGray,
  },
  summaryText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
  },
  totalsContainer: {
    marginTop: SIZES.small,
    padding: SIZES.base,
    backgroundColor: COLORS.veryLightGray,
    borderRadius: SIZES.base,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
  },
  totalItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  totalLabel: {
    fontSize: SIZES.small,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
  },
  totalValue: {
    fontSize: SIZES.small,
    fontFamily: FONTS.bold,
    color: COLORS.primary,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SIZES.small,
    marginTop: SIZES.medium,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SIZES.small,
    borderRadius: SIZES.base,
    gap: SIZES.small,
  },
  selectAllBtn: {
    backgroundColor: COLORS.lightGray,
    borderWidth: 1,
    borderColor: COLORS.gray,
  },
  removeButton: {
    backgroundColor: COLORS.danger,
  },
  clearButton: {
    backgroundColor: COLORS.warning,
  },
  actionButtonText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: SIZES.large,
    borderWidth: 2,
    borderColor: COLORS.lightGray,
    borderStyle: 'dashed',
    borderRadius: SIZES.base,
    backgroundColor: COLORS.veryLightGray,
    marginTop: SIZES.medium,
  },
  emptyTitle: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.darkGray,
    marginTop: SIZES.medium,
  },
  emptySubtitle: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    marginTop: SIZES.small,
    textAlign: 'center',
  },
  saveButton: {
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.base,
    height: 50,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SIZES.small,
    marginTop: SIZES.large,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
    marginBottom: 20,
  },
  saveButtonText: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: SIZES.small,
    fontFamily: FONTS.regular,
  },
});

export default DynamicSalesChallanDetailScreen;
