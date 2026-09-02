import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  BackHandler,
  Alert,
  Modal,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS, SIZES, FONTS } from '../utils/constants';
import CustomDropdown from '../components/CustomDropdown';
import { useStockReportViewModel } from '../ViewModel/StockReportViewModel';

// Every selectable column, in display order. `numeric` columns get summed in
// the footer. `defaultVisible` columns are shown until the user changes the
// selection via the Columns picker.
const COLUMNS = [
  { key: 'Quality Name', label: 'Quality', width: 150, numeric: false, defaultVisible: true },
  { key: 'Design No', label: 'Design', width: 120, numeric: false, defaultVisible: true },
  { key: 'Shade No', label: 'Shade', width: 90, numeric: false, defaultVisible: true },
  { key: 'Grade', label: 'Grade', width: 90, numeric: false, defaultVisible: true },
  { key: 'Balance Qty', label: 'Bal Qty', width: 100, numeric: true, defaultVisible: true },
  { key: 'Barcode No', label: 'Barcode', width: 150, numeric: false, defaultVisible: true },
  { key: 'Lot No', label: 'Lot No', width: 90, numeric: false, defaultVisible: true },
  { key: 'Process', label: 'Process', width: 150, numeric: false, defaultVisible: true },
  { key: 'Rack', label: 'Rack', width: 90, numeric: false, defaultVisible: true },
  { key: 'Brand', label: 'Brand', width: 120, numeric: false, defaultVisible: true },
  { key: 'Register', label: 'Register', width: 120, numeric: false, defaultVisible: true },
];

const DEFAULT_VISIBLE_KEYS = COLUMNS.filter(c => c.defaultVisible).map(c => c.key);

const StockReportScreen = ({ navigation }) => {
  const vm = useStockReportViewModel();

  // Which columns are shown in the report. Ticking in the picker updates this
  // live — the report re-renders immediately, so there's no Apply step to miss.
  const [visibleKeys, setVisibleKeys] = useState(DEFAULT_VISIBLE_KEYS);
  const [pickerVisible, setPickerVisible] = useState(false);

  // Keep COLUMNS' display order; just filter to the selected keys.
  const visibleColumns = useMemo(
    () => COLUMNS.filter(c => visibleKeys.includes(c.key)),
    [visibleKeys],
  );

  const toggleColumn = key =>
    setVisibleKeys(prev =>
      prev.includes(key) ? prev.filter(k => k !== key) : [...prev, key],
    );

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        navigation.goBack();
        return true;
      });
      return () => sub.remove();
    }, [navigation]),
  );

  const formatNum = v => {
    const n = parseFloat(v);
    if (isNaN(n)) return String(v ?? '-');
    return Number.isInteger(n) ? String(n) : n.toFixed(2);
  };

  const totals = visibleColumns.reduce((acc, col) => {
    if (col.numeric) {
      acc[col.key] = vm.records.reduce((sum, r) => {
        const n = parseFloat(r[col.key]);
        return sum + (isNaN(n) ? 0 : n);
      }, 0);
    }
    return acc;
  }, {});

  const renderTable = () => {
    if (vm.loading) {
      return (
        <View style={styles.stateBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.stateText}>Loading report...</Text>
        </View>
      );
    }
    if (!vm.hasSearched) {
      return (
        <View style={styles.stateBox}>
          <Icon name="file-document-outline" size={44} color={COLORS.gray} />
          <Text style={styles.stateText}>
            Set the filters and tap Proceed to load the report.
          </Text>
        </View>
      );
    }
    if (vm.records.length === 0) {
      return (
        <View style={styles.stateBox}>
          <Icon name="database-off" size={44} color={COLORS.gray} />
          <Text style={styles.stateText}>No records found.</Text>
        </View>
      );
    }
    if (visibleColumns.length === 0) {
      return (
        <View style={styles.stateBox}>
          <Icon name="view-column" size={44} color={COLORS.gray} />
          <Text style={styles.stateText}>
            No columns selected. Tap Columns to choose what to show.
          </Text>
        </View>
      );
    }

    return (
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View>
          {/* Header row */}
          <View style={[styles.row, styles.headRow]}>
            {visibleColumns.map(col => (
              <Text
                key={col.key}
                style={[styles.cell, styles.headCell, { width: col.width }]}
                numberOfLines={1}
              >
                {col.label}
              </Text>
            ))}
          </View>

          {/* Data rows */}
          {vm.records.map((rec, idx) => (
            <View
              key={idx}
              style={[styles.row, idx % 2 === 1 && styles.rowAlt]}
            >
              {visibleColumns.map(col => (
                <Text
                  key={col.key}
                  style={[
                    styles.cell,
                    { width: col.width },
                    col.numeric && styles.cellNum,
                  ]}
                  numberOfLines={1}
                >
                  {col.numeric ? formatNum(rec[col.key]) : String(rec[col.key] ?? '-')}
                </Text>
              ))}
            </View>
          ))}

          {/* Totals row */}
          <View style={[styles.row, styles.totalRow]}>
            {visibleColumns.map((col, i) => (
              <Text
                key={col.key}
                style={[
                  styles.cell,
                  styles.totalCell,
                  { width: col.width },
                  col.numeric && styles.cellNum,
                ]}
                numberOfLines={1}
              >
                {i === 0 ? 'Total' : col.numeric ? formatNum(totals[col.key]) : ''}
              </Text>
            ))}
          </View>
        </View>
      </ScrollView>
    );
  };

  return (
    <SafeAreaView style={styles.topSafeArea} edges={['top']}>
      <SafeAreaView style={styles.container} edges={['bottom']}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-left" size={24} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Stock Report</Text>
          <View style={{ width: 40 }} />
        </View>

        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Filters */}
          <Text style={styles.sectionLabel}>FILTERS</Text>
          <CustomDropdown
            label="Quality Name"
            placeholder="All qualities"
            data={vm.qualityList}
            value={vm.quality}
            loading={vm.qualityLoading}
            onOpen={vm.loadQualityList}
            onChange={item => vm.setQuality(item.value)}
          />
          <CustomDropdown
            label="Design"
            placeholder="All designs"
            data={vm.designList}
            value={vm.design}
            onChange={item => vm.setDesign(item.value)}
          />
          <CustomDropdown
            label="Shade"
            placeholder="All shades"
            data={vm.shadeList}
            value={vm.shade}
            onChange={item => vm.setShade(item.value)}
          />
          <CustomDropdown
            label="Grade Group"
            placeholder="All grade groups"
            data={vm.gradeGroupList}
            value={vm.gradegroup}
            loading={vm.gradeGroupLoading}
            onOpen={vm.loadGradeGroupList}
            onChange={item => vm.setGradegroup(item.value)}
          />

          {/* Actions */}
          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[styles.btn, styles.clearBtn]}
              onPress={vm.handleClear}
              activeOpacity={0.8}
            >
              <Icon name="refresh" size={18} color={COLORS.darkGray} />
              <Text style={[styles.btnText, { color: COLORS.darkGray }]}>
                Clear
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btn, styles.clearBtn]}
              onPress={() => setPickerVisible(true)}
              activeOpacity={0.8}
            >
              <Icon name="view-column" size={18} color={COLORS.darkGray} />
              <Text style={[styles.btnText, { color: COLORS.darkGray }]}>
                Columns
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.btn, styles.proceedBtn, vm.loading && styles.btnDisabled]}
              onPress={() => {
                // The full (unfiltered) report scans an expensive view and times
                // out — require at least a Quality.
                if (!vm.quality) {
                  Alert.alert(
                    'Select Quality',
                    'Please select a Quality before loading the report.',
                  );
                  return;
                }
                vm.handleProceed();
              }}
              disabled={vm.loading}
              activeOpacity={0.8}
            >
              {vm.loading ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Icon name="arrow-right-circle" size={18} color={COLORS.white} />
              )}
              <Text style={styles.btnText}>Proceed</Text>
            </TouchableOpacity>
          </View>

          {/* Results */}
          <View style={styles.resultHeaderRow}>
            <Text style={styles.sectionLabel}>REPORT</Text>
            {vm.hasSearched && !vm.loading && (
              <Text style={styles.countText}>{vm.records.length} record(s)</Text>
            )}
          </View>
          {renderTable()}

          <View style={{ height: 40 }} />
        </ScrollView>

        {/* Column picker */}
        <Modal
          visible={pickerVisible}
          transparent
          animationType="slide"
          onRequestClose={() => setPickerVisible(false)}
        >
          <View style={styles.modalBackdrop}>
            <View style={styles.sheet}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetTitle}>Select columns</Text>
                <TouchableOpacity onPress={() => setPickerVisible(false)}>
                  <Icon name="close" size={22} color={COLORS.darkGray} />
                </TouchableOpacity>
              </View>

              <View style={styles.sheetToolbar}>
                <TouchableOpacity
                  onPress={() => setVisibleKeys(COLUMNS.map(c => c.key))}
                >
                  <Text style={styles.sheetAction}>Select all</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => setVisibleKeys([])}>
                  <Text style={styles.sheetAction}>Clear all</Text>
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.sheetList}>
                {COLUMNS.map(col => {
                  const checked = visibleKeys.includes(col.key);
                  return (
                    <TouchableOpacity
                      key={col.key}
                      style={styles.checkRow}
                      onPress={() => toggleColumn(col.key)}
                      activeOpacity={0.7}
                    >
                      <Icon
                        name={
                          checked
                            ? 'checkbox-marked'
                            : 'checkbox-blank-outline'
                        }
                        size={22}
                        color={checked ? COLORS.primary : COLORS.gray}
                      />
                      <Text style={styles.checkLabel}>{col.label}</Text>
                    </TouchableOpacity>
                  );
                })}
                <View style={{ height: 8 }} />
              </ScrollView>

              <TouchableOpacity
                style={[styles.btn, styles.proceedBtn, styles.sheetApply]}
                onPress={() => setPickerVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.btnText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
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
    backgroundColor: COLORS.veryLightGray,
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
    width: 40,
    alignItems: 'flex-start',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: SIZES.medium,
  },
  sectionLabel: {
    fontSize: SIZES.small,
    fontFamily: FONTS.semiBold,
    color: COLORS.gray,
    letterSpacing: 1,
    marginBottom: SIZES.small,
  },
  actionRow: {
    flexDirection: 'row',
    gap: SIZES.small,
    marginTop: SIZES.small,
    marginBottom: SIZES.large,
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SIZES.base,
    height: 48,
    borderRadius: SIZES.base,
  },
  proceedBtn: {
    backgroundColor: COLORS.primary,
  },
  clearBtn: {
    backgroundColor: COLORS.lightGray,
    borderWidth: 1,
    borderColor: COLORS.gray,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  btnText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  resultHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  countText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.medium,
    color: COLORS.primary,
    marginBottom: SIZES.small,
  },
  stateBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SIZES.extraLarge * 1.5,
    gap: SIZES.small,
  },
  stateText: {
    fontSize: SIZES.font,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    textAlign: 'center',
    paddingHorizontal: SIZES.large,
  },
  // Table
  row: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
    backgroundColor: COLORS.white,
  },
  rowAlt: {
    backgroundColor: COLORS.veryLightGray,
  },
  headRow: {
    backgroundColor: COLORS.primary,
    borderTopLeftRadius: SIZES.base,
    borderTopRightRadius: SIZES.base,
  },
  cell: {
    paddingVertical: SIZES.small,
    paddingHorizontal: SIZES.small,
    fontSize: SIZES.font,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
  },
  cellNum: {
    textAlign: 'right',
  },
  headCell: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: SIZES.small,
  },
  totalRow: {
    backgroundColor: '#EEF2FF',
    borderBottomLeftRadius: SIZES.base,
    borderBottomRightRadius: SIZES.base,
  },
  totalCell: {
    fontFamily: FONTS.bold,
    color: COLORS.primaryDark,
  },
  // Column picker
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.white,
    borderTopLeftRadius: SIZES.large,
    borderTopRightRadius: SIZES.large,
    paddingHorizontal: SIZES.medium,
    paddingTop: SIZES.medium,
    paddingBottom: SIZES.large,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SIZES.small,
  },
  sheetTitle: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.darkGray,
  },
  sheetToolbar: {
    flexDirection: 'row',
    gap: SIZES.large,
    paddingBottom: SIZES.small,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
  },
  sheetAction: {
    fontSize: SIZES.font,
    fontFamily: FONTS.medium,
    color: COLORS.primary,
  },
  sheetList: {
    marginTop: SIZES.base,
    maxHeight: Math.round(Dimensions.get('window').height * 0.5),
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SIZES.small,
    paddingVertical: SIZES.small,
  },
  checkLabel: {
    fontSize: SIZES.font,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
  },
  sheetApply: {
    marginTop: SIZES.small,
  },
});

export default StockReportScreen;
