import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Dropdown } from 'react-native-element-dropdown';
import DatePicker from 'react-native-date-picker';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { COLORS, SIZES, FONTS } from '../../utils/constants';
import BarcodeScannerNew from '../../components/BarcodeScannerNew';
import ColumnBasedGrid from '../../components/ColumnBasedGrid';

/**
 * Renders ONE form field based on its `typeId`.
 *
 * Props
 * ─────
 *  field         – the schema object for this field
 *  value         – current value held in formData
 *  formData      – the complete form state (used by dependent dropdowns)
 *  onChange(id, value) – called whenever the field value changes
 */
const DynamicFieldRenderer = ({ field, value, formData, onChange }) => {
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showScanner, setShowScanner] = useState(false);
  const [selectedGridItems, setSelectedGridItems] = useState([]);

  /* ------------------------------------------------------------------ */
  /*  helpers                                                            */
  /* ------------------------------------------------------------------ */

  const handleChange = next => onChange(field.id, next);

  // Resolve options for a dependent dropdown based on parent value.
  const dependentOptions = useMemo(() => {
    if (field.typeId !== 4) return [];
    const parentVal = formData[field.dependsOn];
    if (!parentVal) return [];
    return (field.optionMap && field.optionMap[parentVal]) || [];
  }, [field, formData]);

  /* ------------------------------------------------------------------ */
  /*  per-type renderers                                                 */
  /* ------------------------------------------------------------------ */

  const renderTextInput = (extraProps = {}) => (
    <TextInput
      style={styles.input}
      value={value || ''}
      placeholder={field.placeholder || `Enter ${field.label}`}
      placeholderTextColor={COLORS.gray}
      onChangeText={handleChange}
      maxLength={field.maxLength}
      {...extraProps}
    />
  );

  const renderDropdown = (data, placeholder) => (
    <Dropdown
      style={styles.dropdown}
      placeholderStyle={styles.placeholderStyle}
      selectedTextStyle={styles.selectedTextStyle}
      inputSearchStyle={styles.inputSearchStyle}
      iconStyle={styles.iconStyle}
      data={data || []}
      search={(data || []).length > 5}
      maxHeight={300}
      labelField="label"
      valueField="value"
      placeholder={placeholder || `Select ${field.label}`}
      searchPlaceholder="Search..."
      value={value}
      onChange={item => handleChange(item.value)}
    />
  );

  const renderDatePicker = () => {
    const display = value
      ? new Date(value).toLocaleDateString()
      : field.placeholder || `Select ${field.label}`;
    return (
      <>
        <TouchableOpacity
          style={styles.dateButton}
          onPress={() => setShowDatePicker(true)}
        >
          <Icon name="calendar" size={20} color={COLORS.primary} />
          <Text
            style={[
              styles.dateButtonText,
              !value && { color: COLORS.gray },
            ]}
          >
            {display}
          </Text>
        </TouchableOpacity>

        <DatePicker
          modal
          open={showDatePicker}
          mode="date"
          date={value ? new Date(value) : new Date()}
          onConfirm={d => {
            setShowDatePicker(false);
            handleChange(d.toISOString());
          }}
          onCancel={() => setShowDatePicker(false)}
          title={field.label || 'Select Date'}
          confirmText="Confirm"
          cancelText="Cancel"
          theme="light"
        />
      </>
    );
  };

  const renderLabelBlock = () => (
    <View style={styles.labelBlock}>
      <Text style={styles.labelBlockTitle}>{field.label}</Text>
      {field.description ? (
        <Text style={styles.labelBlockDesc}>{field.description}</Text>
      ) : null}
    </View>
  );

  /* ----------------------------- single barcode ---------------------- */

  const renderSingleBarcode = () => (
    <View>
      <TouchableOpacity
        style={styles.scanButton}
        onPress={() => setShowScanner(prev => !prev)}
      >
        <Icon
          name={showScanner ? 'barcode-off' : 'barcode-scan'}
          size={20}
          color={COLORS.white}
        />
        <Text style={styles.scanButtonText}>
          {showScanner ? 'Hide Scanner' : 'Scan Barcode'}
        </Text>
      </TouchableOpacity>

      {showScanner && (
        <BarcodeScannerNew
          isVisible={showScanner}
          onBarcodeScanned={code => {
            handleChange(code);
            setShowScanner(false);
          }}
          onClose={() => setShowScanner(false)}
        />
      )}

      {value ? (
        <View style={styles.singleBarcodeBox}>
          <Icon name="barcode" size={20} color={COLORS.primary} />
          <Text style={styles.singleBarcodeText}>{value}</Text>
          <TouchableOpacity onPress={() => handleChange('')}>
            <Icon name="close-circle" size={20} color={COLORS.danger} />
          </TouchableOpacity>
        </View>
      ) : (
        <Text style={styles.helperText}>No barcode scanned yet</Text>
      )}
    </View>
  );

  /* ----------------------------- grid barcode ------------------------ */

  const gridData = Array.isArray(value) ? value : [];

  const handleGridScanned = code => {
    if (!code) return;
    // Avoid duplicates
    if (gridData.some(it => it.Barcode === code)) return;
    const next = [
      ...gridData,
      { Barcode: code, Qty: 1, ScannedAt: new Date().toISOString() },
    ];
    handleChange(next);
  };

  const handleGridSelect = item => {
    const exists = selectedGridItems.find(s => s.Barcode === item.Barcode);
    if (exists) {
      setSelectedGridItems(
        selectedGridItems.filter(s => s.Barcode !== item.Barcode),
      );
    } else {
      setSelectedGridItems([...selectedGridItems, item]);
    }
  };

  const handleGridSelectAll = () => {
    if (selectedGridItems.length === gridData.length) {
      setSelectedGridItems([]);
    } else {
      setSelectedGridItems([...gridData]);
    }
  };

  const handleGridRemoveSelected = () => {
    const remaining = gridData.filter(
      it => !selectedGridItems.some(s => s.Barcode === it.Barcode),
    );
    handleChange(remaining);
    setSelectedGridItems([]);
  };

  const handleGridClear = () => {
    handleChange([]);
    setSelectedGridItems([]);
  };

  const renderGridBarcode = () => (
    <View>
      <TouchableOpacity
        style={styles.scanButton}
        onPress={() => setShowScanner(prev => !prev)}
      >
        <Icon
          name={showScanner ? 'barcode-off' : 'barcode-scan'}
          size={20}
          color={COLORS.white}
        />
        <Text style={styles.scanButtonText}>
          {showScanner ? 'Hide Scanner' : 'Scan Barcodes'}
        </Text>
      </TouchableOpacity>

      {showScanner && (
        <BarcodeScannerNew
          isVisible={showScanner}
          onBarcodeScanned={handleGridScanned}
          onClose={() => setShowScanner(false)}
        />
      )}

      <View style={styles.barcodeSummary}>
        <Text style={styles.summaryText}>
          Scanned: {gridData.length} barcode(s)
        </Text>
        <Text style={styles.summaryText}>
          Selected: {selectedGridItems.length} item(s)
        </Text>
      </View>

      {gridData.length > 0 ? (
        <>
          <ColumnBasedGrid
            data={gridData}
            selectedItems={selectedGridItems}
            onSelectItem={handleGridSelect}
            onTotalsCalculated={() => {}}
          />

          <View style={styles.actionButtons}>
            <TouchableOpacity
              style={[styles.actionButton, styles.selectAllButton]}
              onPress={handleGridSelectAll}
            >
              <Icon
                name={
                  selectedGridItems.length === gridData.length
                    ? 'checkbox-marked'
                    : 'checkbox-blank-outline'
                }
                size={18}
                color={COLORS.primary}
              />
              <Text style={styles.actionButtonText}>
                {selectedGridItems.length === gridData.length
                  ? 'Deselect All'
                  : 'Select All'}
              </Text>
            </TouchableOpacity>

            {selectedGridItems.length > 0 && (
              <TouchableOpacity
                style={[styles.actionButton, styles.removeButton]}
                onPress={handleGridRemoveSelected}
              >
                <Icon name="delete" size={18} color={COLORS.white} />
                <Text style={[styles.actionButtonText, { color: COLORS.white }]}>
                  Remove ({selectedGridItems.length})
                </Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[styles.actionButton, styles.clearButton]}
              onPress={handleGridClear}
            >
              <Icon name="delete-sweep" size={18} color={COLORS.white} />
              <Text style={[styles.actionButtonText, { color: COLORS.white }]}>
                Clear
              </Text>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <View style={styles.emptyContainer}>
          <Icon name="barcode-off" size={40} color={COLORS.gray} />
          <Text style={styles.emptyTitle}>No Barcodes Scanned</Text>
          <Text style={styles.emptySubtitle}>
            Click "Scan Barcodes" to start scanning
          </Text>
        </View>
      )}
    </View>
  );

  /* ------------------------------------------------------------------ */
  /*  pick the renderer based on typeId                                  */
  /* ------------------------------------------------------------------ */

  const renderControl = () => {
    switch (field.typeId) {
      case 1:
        return renderTextInput();
      case 2:
        return renderTextInput({
          keyboardType: 'numeric',
          onChangeText: t => handleChange(t.replace(/[^0-9.]/g, '')),
        });
      case 3:
        return renderDropdown(field.options, field.placeholder);
      case 4:
        return renderDropdown(
          dependentOptions,
          formData[field.dependsOn]
            ? field.placeholder || `Select ${field.label}`
            : `Select ${field.dependsOn} first`,
        );
      case 5:
        return renderDatePicker();
      case 6:
        return renderLabelBlock();
      case 7:
        return renderTextInput({
          keyboardType: 'email-address',
          autoCapitalize: 'none',
          autoCorrect: false,
        });
      case 8:
        return renderTextInput({
          secureTextEntry: true,
          autoCapitalize: 'none',
          autoCorrect: false,
        });
      case 9:
        return renderTextInput({
          keyboardType: 'phone-pad',
          maxLength: field.maxLength || 10,
          onChangeText: t => handleChange(t.replace(/[^0-9]/g, '')),
        });
      case 10:
        return renderSingleBarcode();
      case 11:
        return renderGridBarcode();
      default:
        return (
          <Text style={styles.errorText}>
            Unknown field typeId: {field.typeId}
          </Text>
        );
    }
  };

  /* ------------------------------------------------------------------ */
  /*  layout                                                             */
  /* ------------------------------------------------------------------ */

  // Type 6 renders its own label inside the block.
  const showLabel = field.typeId !== 6;

  return (
    <View style={styles.fieldContainer}>
      {showLabel && (
        <Text style={styles.fieldLabel}>
          {field.label}
          {field.required && <Text style={styles.required}> *</Text>}
        </Text>
      )}
      {renderControl()}
      {field.helperText ? (
        <Text style={styles.helperText}>{field.helperText}</Text>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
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
  dateButton: {
    borderWidth: 1,
    borderColor: COLORS.gray,
    borderRadius: SIZES.base,
    paddingHorizontal: SIZES.medium,
    paddingVertical: 14,
    backgroundColor: COLORS.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SIZES.small,
  },
  dateButtonText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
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
    height: 44,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SIZES.small,
    marginBottom: SIZES.small,
  },
  scanButtonText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  singleBarcodeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SIZES.small,
    marginTop: SIZES.small,
    padding: SIZES.medium,
    borderRadius: SIZES.base,
    backgroundColor: COLORS.veryLightGray,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
  },
  singleBarcodeText: {
    flex: 1,
    fontSize: SIZES.medium,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
  },
  barcodeSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: SIZES.small,
    paddingTop: SIZES.small,
    borderTopWidth: 1,
    borderTopColor: COLORS.lightGray,
  },
  summaryText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: SIZES.small,
    marginTop: SIZES.small,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SIZES.small,
    borderRadius: SIZES.base,
    gap: 4,
  },
  selectAllButton: {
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
    marginTop: SIZES.small,
  },
  emptyTitle: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.bold,
    color: COLORS.darkGray,
    marginTop: SIZES.small,
  },
  emptySubtitle: {
    fontSize: SIZES.small,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    marginTop: 4,
    textAlign: 'center',
  },
  helperText: {
    fontSize: SIZES.small,
    color: COLORS.gray,
    fontFamily: FONTS.regular,
    marginTop: 4,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: SIZES.small,
    fontFamily: FONTS.regular,
  },
});

export default DynamicFieldRenderer;
