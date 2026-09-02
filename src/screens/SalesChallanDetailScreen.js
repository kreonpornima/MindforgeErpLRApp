import React, { useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { COLORS, SIZES, FONTS } from '../utils/constants';
import CustomTextInput from '../components/CustomTextInput';
import CustomDropdown from '../components/CustomDropdown';
import BarcodeScannerNew from '../components/BarcodeScannerNew';
import ColumnBasedGrid from '../components/ColumnBasedGrid';
import { useFocusEffect } from '@react-navigation/native';
import { useSalesChallanDetailViewModel } from '../ViewModel/SalesChallanDetailViewModel';

const SalesChallanDetailScreen = ({ navigation, route }) => {
  const { selectedItems, formData, challanData } = route.params || {};

  const vm = useSalesChallanDetailViewModel({
    selectedItems,
    formData,
    challanData,
  });

  const scrollViewRef = useRef(null);
  const scannerSectionY = useRef(null);

  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          navigation.goBack();
          return true;
        },
      );
      return () => subscription.remove();
    }, [navigation]),
  );

  const formatColumnName = key => {
    const formatted = key.replace(/([A-Z])/g, ' $1');
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  };

  const renderTotalValue = value => {
    if (typeof value === 'number') {
      if (Number.isInteger(value)) return value.toString();
      return value.toFixed(2);
    }
    return String(value);
  };

  return (
    <SafeAreaView style={styles.topSafeArea} edges={['top']}>
      <SafeAreaView style={styles.container} edges={['bottom']}>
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
            <Text style={styles.headerTitle}>Order Details</Text>
            <View style={styles.headerRight} />
          </View>

          {/* Content */}
          <ScrollView
            ref={scrollViewRef}
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Party */}
            <CustomTextInput
              label="Party"
              value={vm.detailsData.party}
              editable={false}
              placeholder="Party"
            />

            {/* Order Nos */}
            <CustomTextInput
              label="Order Nos"
              value={vm.detailsData.orderNos}
              editable={false}
              placeholder="Order Numbers"
              multiline
            />

            {/* Consignee */}
            <CustomDropdown
              label="Consignee"
              data={vm.consigneeList}
              value={vm.consignee}
              onChange={item => vm.setConsignee(item.value)}
              placeholder="Select Consignee"
              loading={vm.consigneeLoading}
              onOpen={vm.loadConsigneeList}
            />

            {/* Delivery At */}
            <CustomTextInput
              label="Delivery At *"
              value={vm.detailsData.deliveryAt}
              onChange={value => vm.handleFieldChange('deliveryAt', value)}
              editable={false}
              placeholder="Enter delivery location"
            />

            {/* Transport */}
            <CustomTextInput
              label="Transport"
              value={vm.detailsData.transport}
              onChange={value => vm.handleFieldChange('transport', value)}
              editable={false}
              placeholder="Enter transport details"
            />

            {/* No of Bales */}
            <CustomTextInput
              label="No of Bales *"
              value={vm.detailsData.noOfBales}
              onChange={value => vm.handleFieldChange('noOfBales', value)}
              placeholder="Enter number of bales"
              keyboardType="numeric"
            />

            {/* Bale No */}
            <CustomTextInput
              label="Bale No"
              value={vm.detailsData.baleno}
              onChange={value => vm.handleFieldChange('baleno', value)}
              placeholder="Enter Bale No"
              keyboardType="numeric"
            />

            {/* Remark */}
            <CustomTextInput
              label="Remark"
              value={vm.detailsData.remark}
              onChange={value => vm.handleFieldChange('remark', value)}
              placeholder="Enter remarks"
              multiline
            />

            {/* Scan Barcode Section */}
            <View
              style={styles.sectionContainer}
              onLayout={e => {
                scannerSectionY.current = e.nativeEvent.layout.y;
              }}
            >
              <Text style={styles.sectionTitle}>Barcode Scanning</Text>

              {/* Scan Button */}
              <TouchableOpacity
                style={styles.scanButton}
                onPress={() => {
                  const next = !vm.showScanner;
                  vm.setShowScanner(next);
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
                disabled={vm.loading || vm.scanning}
              >
                {vm.loading || vm.scanning ? (
                  <ActivityIndicator size="small" color={COLORS.white} />
                ) : (
                  <>
                    <Icon
                      name={vm.showScanner ? 'barcode-off' : 'barcode-scan'}
                      size={24}
                      color={COLORS.white}
                    />
                    <Text style={styles.scanButtonText}>
                      {vm.showScanner ? 'Hide Scanner' : 'Scan Barcode'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              {vm.showScanner && (
                <BarcodeScannerNew
                  onBarcodeScanned={vm.handleBarcodeScanned}
                  onClose={() => vm.setShowScanner(false)}
                  isVisible={vm.showScanner}
                />
              )}

              {/* Summary */}
              <View style={styles.barcodeSummary}>
                <Text style={styles.summaryText}>
                  Scanned: {vm.scannedBarcodes.length} barcode(s)
                </Text>
                <Text style={styles.summaryText}>
                  Selected: {vm.selectedGridItems.length} item(s)
                </Text>
              </View>

              {Object.keys(vm.columnTotals).length > 0 && (
                <View style={styles.totalsContainer}>
                  {Object.entries(vm.columnTotals).map(([key, value]) => (
                    <View key={key} style={styles.totalItem}>
                      <Text style={styles.totalLabel}>
                        Total {formatColumnName(key)}:
                      </Text>
                      <Text style={styles.totalValue}>
                        {renderTotalValue(value)}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {vm.scannedBarcodes.length > 0 ? (
                <>
                  <ColumnBasedGrid
                    data={vm.scannedBarcodes}
                    selectedItems={vm.selectedGridItems}
                    onSelectItem={vm.handleSelectItem}
                    onTotalsCalculated={vm.handleTotalsCalculated}
                  />

                  {/* Action Buttons */}
                  <View style={styles.actionButtons}>
                    <TouchableOpacity
                      style={[styles.actionButton, styles.selectAllButton]}
                      onPress={vm.handleSelectAll}
                    >
                      <Icon
                        name={
                          vm.selectedGridItems.length ===
                          vm.scannedBarcodes.length
                            ? 'checkbox-marked'
                            : 'checkbox-blank-outline'
                        }
                        size={20}
                        color={COLORS.primary}
                      />
                      <Text style={styles.actionButtonText}>
                        {vm.selectedGridItems.length ===
                        vm.scannedBarcodes.length
                          ? 'Deselect All'
                          : 'Select All'}
                      </Text>
                    </TouchableOpacity>

                    {vm.selectedGridItems.length > 0 && (
                      <TouchableOpacity
                        style={[styles.actionButton, styles.removeButton]}
                        onPress={vm.handleRemoveSelected}
                      >
                        <Icon name="delete" size={20} color={COLORS.white} />
                        <Text style={styles.actionButtonText}>
                          Remove ({vm.selectedGridItems.length})
                        </Text>
                      </TouchableOpacity>
                    )}

                    <TouchableOpacity
                      style={[styles.actionButton, styles.clearButton]}
                      onPress={vm.handleClearAll}
                    >
                      <Icon
                        name="delete-sweep"
                        size={20}
                        color={COLORS.white}
                      />
                      <Text style={styles.actionButtonText}>Clear All</Text>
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

            {/* Save Button */}
            <TouchableOpacity
              style={[
                styles.saveButton,
                vm.saving && styles.saveButtonDisabled,
              ]}
              onPress={() => vm.handleSave(navigation)}
              disabled={vm.saving}
            >
              {vm.saving ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <>
                  <Icon name="content-save" size={24} color={COLORS.white} />
                  <Text style={styles.saveButtonText}>Save Sales Challan</Text>
                </>
              )}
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
  container: {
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
  sectionContainer: {
    marginTop: SIZES.small,
    marginBottom: SIZES.small,
  },
  sectionTitle: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.darkGray,
    marginBottom: SIZES.small,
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
  saveButtonDisabled: {
    backgroundColor: COLORS.gray,
    opacity: 0.7,
  },
  saveButtonText: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SIZES.small,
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
});

export default SalesChallanDetailScreen;
