import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { COLORS, SIZES, FONTS } from '../utils/constants';
import GridRow from './GridRow';

const COLUMN_WIDTH = 120;
const CHECKBOX_WIDTH = 60;
const TOTAL_WIDTH = CHECKBOX_WIDTH + COLUMN_WIDTH * 7; // 7 columns * 120px each

const OrderGrid = ({ data, selectedItems, onSelectItem, onSelectAll }) => {
  const allSelected = data.length > 0 && selectedItems.length === data.length;

  const handleSelectAll = () => {
    if (allSelected) {
      onSelectAll([]);
    } else {
      onSelectAll(data.map(item => ({ ...item, id: item.Orderno })));
    }
  };

  // Render Header
  const renderHeader = () => {
    const columns = [
      { label: '', width: CHECKBOX_WIDTH },
      { label: 'Quality', width: COLUMN_WIDTH },
      { label: 'Design', width: COLUMN_WIDTH },
      { label: 'Qty', width: COLUMN_WIDTH },
      { label: 'Haste', width: COLUMN_WIDTH },
      { label: 'Shade', width: COLUMN_WIDTH },
      { label: 'Disp', width: COLUMN_WIDTH },
      { label: 'Bal', width: COLUMN_WIDTH },
    ];

    return (
      <View style={[styles.headerRow, { width: TOTAL_WIDTH }]}>
        {columns.map((col, index) => (
          <View key={index} style={[styles.headerCell, { width: col.width }]}>
            <Text style={styles.headerText}>{col.label}</Text>
          </View>
        ))}
      </View>
    );
  };

  // Render Data Rows
  const renderRows = () => {
    return (
      <View style={[styles.rowsContainer, { width: TOTAL_WIDTH }]}>
        {data.map((item, index) => {
          const isSelected = selectedItems.some(
            selected => selected.Orderno === item.Orderno,
          );
          return (
            <GridRow
              key={`${item.Orderno}_${index}`}
              item={item}
              isSelected={isSelected}
              onSelect={() => onSelectItem(item)}
            />
          );
        })}
      </View>
    );
  };

  if (!data || data.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>No orders found</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Main Horizontal Scroll Container */}
      <ScrollView
        horizontal={true}
        showsHorizontalScrollIndicator={true}
        style={styles.mainHorizontalScroll}
      >
        <View style={{ width: TOTAL_WIDTH }}>
          {/* Header - Fixed */}
          <View style={styles.headerWrapper}>{renderHeader()}</View>

          {/* Data Rows - Scrollable Vertically */}
          <ScrollView
            style={styles.dataScrollContainer}
            showsVerticalScrollIndicator={true}
            nestedScrollEnabled={true}
          >
            {renderRows()}
          </ScrollView>
        </View>
      </ScrollView>

      {/* Summary footer */}
      <View style={styles.footer}>
        <Text style={styles.footerText}>
          Total Items: {data.length} | Selected: {selectedItems.length}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderColor: COLORS.gray,
    borderRadius: SIZES.base,
    backgroundColor: COLORS.white,
    marginVertical: SIZES.medium,
    maxHeight: 350,
    overflow: 'hidden',
  },
  mainHorizontalScroll: {
    flex: 1,
  },
  headerWrapper: {
    backgroundColor: COLORS.primary,
    borderTopLeftRadius: SIZES.base - 1,
    borderTopRightRadius: SIZES.base - 1,
  },
  headerRow: {
    flexDirection: 'row',
    minHeight: 45,
    alignItems: 'center',
  },
  headerCell: {
    height: '100%',
    paddingHorizontal: SIZES.small,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255, 255, 255, 0.3)',
  },
  headerText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.bold,
    color: COLORS.white,
    textAlign: 'center',
  },
  dataScrollContainer: {
    maxHeight: 280,
  },
  rowsContainer: {
    // Width is set inline
  },
  emptyContainer: {
    padding: SIZES.large,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    borderRadius: SIZES.base,
    backgroundColor: COLORS.lightGray,
    marginVertical: SIZES.medium,
  },
  emptyText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
  },
  footer: {
    padding: SIZES.small,
    backgroundColor: COLORS.lightGray,
    borderBottomLeftRadius: SIZES.base - 1,
    borderBottomRightRadius: SIZES.base - 1,
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: COLORS.gray,
  },
  footerText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
  },
});

export default OrderGrid;
