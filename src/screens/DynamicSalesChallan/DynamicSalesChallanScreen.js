import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  BackHandler,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from '@react-navigation/native';
import { Dropdown } from 'react-native-element-dropdown';
import { COLORS, SIZES, FONTS } from '../../utils/constants';
import MultiSelectDropdown from '../../components/MultiSelectDropdown';
import SimpleGrid from '../../components/SimpleGrid';
import { SALES_CHALLAN_SCHEMA } from './salesChallanSchema';

/**
 * Dynamic Sales Challan Screen – driven entirely by SALES_CHALLAN_SCHEMA.
 *
 * Supports typeIds: 3 (dropdown), 12 (multi-select dependent), 14 (grid).
 * All data comes from tempJson embedded in the schema – no API calls.
 */
const DynamicSalesChallanScreen = ({ navigation, route }) => {
  const schema = route?.params?.schema || SALES_CHALLAN_SCHEMA;
  const { bottom: bottomInset } = useSafeAreaInsets();

  const orderedFields = useMemo(
    () =>
      [...(schema.fields || [])].sort(
        (a, b) => (a.sequence || 0) - (b.sequence || 0),
      ),
    [schema],
  );

  const [formData, setFormData] = useState({});
  const [orderData, setOrderData] = useState([]);
  const [selectedItems, setSelectedItems] = useState([]);
  const [loadingGrid, setLoadingGrid] = useState(false);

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

  // ─── Field change with dependency clearing ─────────────────────────────────
  const handleFieldChange = (fieldId, value) => {
    setFormData(prev => {
      const next = { ...prev, [fieldId]: value };

      // Clear dependent fields when parent changes
      orderedFields.forEach(f => {
        if (f.dependsOn === fieldId) {
          if (f.typeId === 12) {
            next[f.id] = [];
          } else if (f.typeId === 14) {
            // Grid will be cleared below
          } else {
            next[f.id] = undefined;
          }
        }
      });

      return next;
    });

    // Reset grid when parent dropdowns change
    const gridField = orderedFields.find(f => f.typeId === 14);
    if (gridField) {
      const isGridParent =
        fieldId === gridField.dependsOn ||
        orderedFields.some(f => f.id === gridField.dependsOn && f.dependsOn === fieldId);
      if (isGridParent || fieldId === gridField.dependsOn) {
        setOrderData([]);
        setSelectedItems([]);
      }
    }
  };

  // ─── Fetch grid data from tempJson ─────────────────────────────────────────
  const handleFetchOrders = () => {
    const gridField = orderedFields.find(f => f.typeId === 14);
    if (!gridField) return;

    const selectedOrders = formData[gridField.dependsOn] || [];
    if (selectedOrders.length === 0) {
      Alert.alert('Validation Error', 'Please select at least one order number');
      return;
    }

    setLoadingGrid(true);

    // Simulate loading delay for demo
    setTimeout(() => {
      const data = [];
      selectedOrders.forEach(orderNo => {
        const items = gridField.gridDataMap[orderNo] || [];
        data.push(...items);
      });

      setOrderData(data);
      setSelectedItems([]);
      setLoadingGrid(false);
    }, 500);
  };

  // ─── Grid selection handlers ───────────────────────────────────────────────
  const handleSelectItem = item => {
    setSelectedItems(prev => {
      const isSelected = prev.some(s => s.uniqueid === item.uniqueid);
      if (isSelected) {
        return prev.filter(s => s.uniqueid !== item.uniqueid);
      }
      return [...prev, item];
    });
  };

  const handleSelectAll = () => {
    if (selectedItems.length === orderData.length) {
      setSelectedItems([]);
    } else {
      setSelectedItems([...orderData]);
    }
  };

  // ─── Confirm & navigate ────────────────────────────────────────────────────
  const handleConfirmSelection = () => {
    if (selectedItems.length === 0) {
      Alert.alert('Info', 'Please select at least one order');
      return;
    }

    const nextScreen = schema.nextScreen || 'DynamicSalesChallanDetailScreen';

    // Build challan-like data from selected items
    const partyField = orderedFields.find(f => f.id === 'partyid');
    const partyLabel =
      partyField?.options?.find(o => o.value === formData.partyid)?.label || formData.partyid || '';
    const orderNos = [...new Set(selectedItems.map(it => it.Orderno))].join(', ');

    navigation.navigate(nextScreen, {
      selectedItems,
      formData,
      partyLabel,
      orderNos,
    });
  };

  // ─── Render a single field by typeId ───────────────────────────────────────
  const renderField = field => {
    switch (field.typeId) {
      case 3:
        return renderDropdown(field);
      case 12:
        return renderMultiSelectDropdown(field);
      case 14:
        return renderGrid(field);
      default:
        return (
          <Text style={styles.errorText}>
            Unsupported typeId: {field.typeId}
          </Text>
        );
    }
  };

  const renderDropdown = field => {
    const data = field.options || [];
    return (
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
          data={data}
          search={data.length > 5}
          maxHeight={300}
          labelField="label"
          valueField="value"
          placeholder={field.placeholder || `Select ${field.label}`}
          searchPlaceholder="Search..."
          value={formData[field.id]}
          onChange={item => handleFieldChange(field.id, item.value)}
        />
      </View>
    );
  };

  const renderMultiSelectDropdown = field => {
    const parentVal = formData[field.dependsOn];
    const data = parentVal && field.optionMap ? field.optionMap[parentVal] || [] : [];
    const disabled = !parentVal;

    return (
      <View style={styles.fieldContainer}>
        <MultiSelectDropdown
          label={
            field.label + (field.required ? ' *' : '')
          }
          data={data}
          value={formData[field.id] || []}
          onChange={selectedValues => handleFieldChange(field.id, selectedValues)}
          placeholder={field.placeholder || `Select ${field.label}`}
          disabled={disabled}
          searchable={true}
          maxHeight={400}
        />
      </View>
    );
  };

  const renderGrid = field => {
    return (
      <View style={styles.fieldContainer}>
        {/* Fetch Button */}
        <TouchableOpacity
          style={[styles.fetchButton, loadingGrid && styles.buttonDisabled]}
          onPress={handleFetchOrders}
          disabled={loadingGrid}
        >
          {loadingGrid ? (
            <ActivityIndicator size="small" color={COLORS.white} />
          ) : (
            <Text style={styles.fetchButtonText}>
              {field.fetchButtonLabel || 'Fetch Orders'}
            </Text>
          )}
        </TouchableOpacity>

        {/* Grid */}
        {orderData.length > 0 && (
          <>
            <View style={styles.gridHeader}>
              <Text style={styles.gridTitle}>{field.label || 'Order Items'}</Text>
              <Text style={styles.gridSubtitle}>
                {selectedItems.length} of {orderData.length} selected
              </Text>
            </View>

            <SimpleGrid
              data={orderData}
              selectedItems={selectedItems}
              onSelectItem={handleSelectItem}
              onSelectAll={handleSelectAll}
            />
          </>
        )}

        {loadingGrid && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Loading orders...</Text>
          </View>
        )}
      </View>
    );
  };

  // ─── Main render ───────────────────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.topSafeArea} edges={['top']}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-left" size={24} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {schema.title || 'Sales Challan'}
          </Text>
          <View style={styles.headerRight} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {schema.subtitle ? (
            <Text style={styles.subtitle}>{schema.subtitle}</Text>
          ) : null}

          {orderedFields.map(field => (
            <View key={field.id}>{renderField(field)}</View>
          ))}
        </ScrollView>

        {/* Fixed Bottom Action Buttons */}
        {orderData.length > 0 && (
          <View
            style={[
              styles.fixedActionContainer,
              { paddingBottom: bottomInset + SIZES.medium },
            ]}
          >
            <View
              style={[styles.floatingBackground, { height: 80 + bottomInset }]}
            />
            <View style={styles.actionButtonsContainer}>
              <TouchableOpacity
                style={styles.selectAllButton}
                onPress={handleSelectAll}
              >
                <Icon
                  name={
                    selectedItems.length === orderData.length
                      ? 'checkbox-marked'
                      : 'checkbox-blank-outline'
                  }
                  size={20}
                  color={COLORS.primary}
                />
                <Text style={styles.selectAllText}>
                  {selectedItems.length === orderData.length
                    ? 'Deselect All'
                    : 'Select All'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.confirmButton,
                  selectedItems.length === 0 && styles.buttonDisabled,
                ]}
                onPress={handleConfirmSelection}
                disabled={selectedItems.length === 0}
              >
                <Icon name="check-circle" size={20} color={COLORS.white} />
                <Text style={styles.confirmButtonText}>
                  Confirm ({selectedItems.length})
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  topSafeArea: {
    flex: 1,
    backgroundColor: COLORS.primary,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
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
    paddingBottom: 120,
  },
  subtitle: {
    fontSize: SIZES.small,
    color: COLORS.gray,
    fontFamily: FONTS.regular,
    marginBottom: SIZES.medium,
    textAlign: 'center',
  },
  fieldContainer: {
    marginBottom: SIZES.small,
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
  fetchButton: {
    backgroundColor: COLORS.primary,
    borderRadius: SIZES.base,
    height: 50,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: SIZES.medium,
    marginBottom: SIZES.large,
    flexDirection: 'row',
    gap: SIZES.small,
  },
  fetchButtonText: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  gridHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SIZES.medium,
  },
  gridTitle: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.darkGray,
  },
  gridSubtitle: {
    fontSize: SIZES.small,
    fontFamily: FONTS.medium,
    color: COLORS.primary,
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: SIZES.large,
    marginVertical: SIZES.medium,
  },
  loadingText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    marginTop: SIZES.small,
  },
  fixedActionContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: SIZES.medium,
    paddingTop: SIZES.medium,
    backgroundColor: 'transparent',
  },
  floatingBackground: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 80,
    backgroundColor: COLORS.white,
    borderTopLeftRadius: SIZES.large,
    borderTopRightRadius: SIZES.large,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 10,
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SIZES.medium,
    zIndex: 1,
  },
  selectAllButton: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: SIZES.base,
    height: 50,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    gap: SIZES.small,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 3,
  },
  selectAllText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
  },
  confirmButton: {
    flex: 2,
    backgroundColor: COLORS.secondary,
    borderRadius: SIZES.base,
    height: 50,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SIZES.small,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 5,
  },
  confirmButtonText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: SIZES.small,
    fontFamily: FONTS.regular,
  },
});

export default DynamicSalesChallanScreen;
