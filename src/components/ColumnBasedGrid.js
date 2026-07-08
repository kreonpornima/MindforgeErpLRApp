import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Platform,
} from 'react-native';
import { COLORS, SIZES, FONTS } from '../utils/constants';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';

const ColumnBasedGrid = ({
  data,
  selectedItems,
  onSelectItem,
  onTotalsCalculated,
}) => {
  // If no data, show empty state
  if (!data || data.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Icon name="database-off" size={40} color={COLORS.gray} />
        <Text style={styles.emptyText}>No data available</Text>
      </View>
    );
  }

  // Format column label (convert camelCase to Title Case)
  const formatColumnLabel = key => {
    // Handle special cases
    const specialCases = {
      barcode: 'Barcode',
      qty: 'Qty',
      quantity: 'Quantity',
      lotno: 'Lot No',
      godown: 'Godown',
      timestamp: 'Time',
      scantimestamp: 'Scanned At',
    };

    if (specialCases[key.toLowerCase()]) {
      return specialCases[key.toLowerCase()];
    }

    // Convert camelCase to Title Case with spaces
    const result = key.replace(/([A-Z])/g, ' $1');
    return result.charAt(0).toUpperCase() + result.slice(1);
  };

  // Get all unique keys from the data (except internal keys)
  const getColumnKeys = () => {
    const allKeys = new Set();

    // Collect all keys from all data items
    data.forEach(item => {
      Object.keys(item).forEach(key => {
        // Skip internal or unwanted keys
        if (
          !['id', '_id', 'uniqueid', 'internalId', 'scantimestamp', '_notfound'].includes(
            key.toLowerCase(),
          )
        ) {
          allKeys.add(key);
        }
      });
    });

    // Add timestamp at the end if it exists
    if (data.some(item => item.timestamp || item.scanTimestamp)) {
      allKeys.add('timestamp');
    }

    return Array.from(allKeys);
  };

  const columnKeys = getColumnKeys();

  // Check if a column should show total
  const isNumericColumn = key => {
    const columnLabel = formatColumnLabel(key).toLowerCase();

    // Check for quantity-related column names
    const numericColumns = [
      'qty',
      'quantity',
      'amount',
      'total',
      'price',
      'cost',
      'weight',
      'kg',
      'grams',
      'pieces',
      'pcs',
      'units',
      'count',
      'number',
      'nos',
    ];

    return numericColumns.some(numericCol => columnLabel.includes(numericCol));
  };

  // Calculate total for a numeric column
  const calculateColumnTotal = key => {
    let total = 0;

    data.forEach(item => {
      const value = item[key];

      // Try to parse the value as a number
      if (value !== null && value !== undefined && value !== '') {
        const numValue = parseFloat(value);
        if (!isNaN(numValue)) {
          total += numValue;
        }
      }
    });

    return total;
  };

  // Calculate all numeric column totals
  const calculateAllTotals = () => {
    const totals = {};

    columnKeys.forEach(key => {
      if (isNumericColumn(key)) {
        totals[key] = calculateColumnTotal(key);
      }
    });

    return totals;
  };

  // Keep a stable ref to the callback so it never triggers the effect
  const onTotalsCalculatedRef = useRef(onTotalsCalculated);
  useEffect(() => {
    onTotalsCalculatedRef.current = onTotalsCalculated;
  });

  // Effect to notify parent when totals are calculated — only re-runs when data changes
  useEffect(() => {
    if (data && data.length > 0 && onTotalsCalculatedRef.current) {
      const totals = calculateAllTotals();
      onTotalsCalculatedRef.current(totals);
    }
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps

  // Check if a cell value should be shown in red
  const shouldShowRed = (key, value) => {
    // Check if the column label contains 'No' or 'no'
    const columnLabel = formatColumnLabel(key).toLowerCase();
    const isNoColumn = columnLabel === 'no';

    // Check if the value is specifically 'No' or 0 or false
    if (isNoColumn) {
      if (typeof value === 'string') {
        return value.toLowerCase() === 'no';
      } else if (typeof value === 'boolean') {
        return value === false;
      } else if (typeof value === 'number') {
        return value === 0;
      }
    }

    // Also check if the cell value itself is 'No' (regardless of column name)
    if (typeof value === 'string' && value.toLowerCase() === 'no') {
      return true;
    }

    return false;
  };

  // Define column configuration dynamically
  const getColumns = () => {
    const CHECKBOX_WIDTH = 50;
    const BASE_COLUMN_WIDTH = 120;

    const columns = [
      {
        key: 'checkbox',
        label: '',
        width: CHECKBOX_WIDTH,
        render: (item, isSelected) => (
          <View
            style={[styles.checkbox, isSelected && styles.checkboxSelected]}
          >
            {isSelected && <View style={styles.checkboxInner} />}
          </View>
        ),
        fixed: true,
      },
    ];

    // Add dynamic columns
    columnKeys.forEach(key => {
      // Calculate column width based on content
      let width = BASE_COLUMN_WIDTH;

      // Adjust width for longer field names
      if (key.length > 10) width = 150;
      if (key.length > 15) width = 180;

      // Special handling for specific fields
      if (
        key.toLowerCase().includes('qty') ||
        key.toLowerCase().includes('quantity')
      ) {
        width = 80; // Smaller for quantities
      }

      if (key.toLowerCase().includes('barcode')) {
        width = 100; // Wider for barcodes
      }

      if (
        key.toLowerCase().includes('date') ||
        key.toLowerCase().includes('time')
      ) {
        width = 160; // Wider for dates/timestamps
      }

      // Check if this column should show total
      const isNumeric = isNumericColumn(key);

      columns.push({
        key,
        label: formatColumnLabel(key),
        width,
        render: item => renderCellValue(item[key], key),
        // Check if this column should have red text for 'No' values
        isNoColumn: formatColumnLabel(key).toLowerCase() === 'no',
        // Add numeric flag and total calculation
        isNumeric: isNumeric,
        total: isNumeric ? calculateColumnTotal(key) : null,
      });
    });

    return columns;
  };

  // Render cell value with proper formatting
  const renderCellValue = (value, key = '') => {
    if (value === null || value === undefined || value === '') {
      return '-';
    }

    // Format numbers
    if (typeof value === 'number') {
      // If it's an integer, show without decimals
      if (Number.isInteger(value)) {
        return value.toString();
      }
      // If it's a float, show with 2 decimal places
      return value.toFixed(2);
    }

    // Format booleans
    if (typeof value === 'boolean') {
      return value ? 'Yes' : 'No';
    }

    // Try to parse as number if it looks numeric
    if (
      typeof value === 'string' &&
      !isNaN(parseFloat(value)) &&
      value.trim() !== ''
    ) {
      const num = parseFloat(value);
      // If integer, show without decimals
      if (Number.isInteger(num)) {
        return num.toString();
      }
      // Show with 2 decimal places
      return num.toFixed(2);
    }

    // Handle arrays
    if (Array.isArray(value)) {
      return value.join(', ');
    }

    // Handle objects (show as JSON string)
    if (typeof value === 'object') {
      return JSON.stringify(value);
    }

    // String - return as is
    return String(value);
  };

  // Get text style based on content
  const getTextStyle = (value, key = '') => {
    // Default style
    const baseStyle = styles.cellText;

    // Check if we should show this in red
    if (shouldShowRed(key, value)) {
      return [baseStyle, styles.redText];
    }

    return baseStyle;
  };

  const columns = getColumns();
  const totalWidth = columns.reduce((sum, col) => sum + col.width, 0);

  // Check if item is selected
  const isItemSelected = item => {
    // Try to find by Barcode first (most likely unique)
    if (
      item.Barcode &&
      selectedItems.some(selected => selected.Barcode === item.Barcode)
    ) {
      return true;
    }

    // Try to find by uniqueid
    if (
      item.uniqueid &&
      selectedItems.some(selected => selected.uniqueid === item.uniqueid)
    ) {
      return true;
    }

    // Try to find by id
    if (item.id && selectedItems.some(selected => selected.id === item.id)) {
      return true;
    }

    // Fallback: compare JSON strings (less efficient but works)
    return selectedItems.some(
      selected => JSON.stringify(selected) === JSON.stringify(item),
    );
  };

  // Sort data by timestamp to show latest first
  const getSortedData = () => {
    // Create a copy of the data
    const dataCopy = [...data];

    // Check if data has timestamp field
    const hasTimestamp = dataCopy.some(item => item.id || item.id);

    if (hasTimestamp) {
      // Sort by timestamp in descending order (latest first)
      return dataCopy.sort((a, b) => {
        const timeA = a.id || a.id || 0;
        const timeB = b.id || b.id || 0;
        return timeB - timeA; // Descending order
      });
    }

    // If no timestamp, just reverse the array (assuming last added is last in array)
    return dataCopy.reverse();
  };

  const sortedData = getSortedData();

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={true}>
        <View style={{ width: totalWidth }}>
          {/* Header */}
          <View style={styles.header}>
            {columns.map((col, index) => (
              <View
                key={`header-${col.key}-${index}`}
                style={[styles.headerCell, { width: col.width }]}
              >
                <Text
                  style={[
                    styles.headerText,
                    col.isNoColumn && styles.noColumnHeaderText,
                  ]}
                  numberOfLines={2}
                >
                  {col.label}
                </Text>
              </View>
            ))}
          </View>

          {/* Data Rows - Show sorted data (latest first) */}
          <ScrollView
            style={styles.dataContainer}
            showsVerticalScrollIndicator={true}
          >
            {sortedData.map((item, rowIndex) => {
              const isSelected = isItemSelected(item);
              const isNotFound = item._notFound === true;
              return (
                <TouchableOpacity
                  key={`row-${rowIndex}-${
                    item.Barcode || item.uniqueid || rowIndex
                  }`}
                  style={[
                    styles.row,
                    isSelected && styles.selectedRow,
                    isNotFound && styles.notFoundRow,
                  ]}
                  onPress={() => onSelectItem(item)}
                  activeOpacity={0.7}
                >
                  {columns.map(col => {
                    const cellValue =
                      col.key === 'timestamp'
                        ? item.timestamp || item.scanTimestamp
                          ? new Date(
                              item.timestamp || item.scanTimestamp,
                            ).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '-'
                        : typeof col.render === 'function'
                        ? col.render(item)
                        : renderCellValue(item[col.key], col.key);

                    return (
                      <View
                        key={`cell-${col.key}-${rowIndex}`}
                        style={[styles.cell, { width: col.width }]}
                      >
                        {col.key === 'checkbox' ? (
                          col.render(item, isSelected)
                        ) : (
                          <Text
                            style={
                              isNotFound
                                ? [styles.cellText, styles.notFoundText]
                                : getTextStyle(item[col.key], col.key)
                            }
                            numberOfLines={2}
                          >
                            {cellValue}
                          </Text>
                        )}
                      </View>
                    );
                  })}
                </TouchableOpacity>
              );
            })}

            {/* Total Row - Only show if there are numeric columns with totals */}
            {columns.some(col => col.isNumeric && col.total !== null) && (
              <View style={styles.totalRow}>
                {columns.map(col => {
                  if (col.key === 'checkbox') {
                    return (
                      <View
                        key={`total-cell-${col.key}`}
                        style={[styles.totalCell, { width: col.width }]}
                      >
                        <Text style={styles.totalLabelText}>Qty:</Text>
                      </View>
                    );
                  }

                  if (col.isNumeric && col.total !== null) {
                    return (
                      <View
                        key={`total-cell-${col.key}`}
                        style={[styles.totalCell, { width: col.width }]}
                      >
                        <Text style={styles.totalValueText}>
                          {renderCellValue(col.total)}
                        </Text>
                      </View>
                    );
                  }

                  return (
                    <View
                      key={`total-cell-${col.key}`}
                      style={[styles.totalCell, { width: col.width }]}
                    />
                  );
                })}
              </View>
            )}
          </ScrollView>
        </View>
      </ScrollView>

      <View style={styles.footer}>
        <Text style={styles.footerText}>
          {data.length} items | {selectedItems.length} selected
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
    overflow: 'hidden',
    minHeight: Platform.OS == 'android' ? 150 : 100,
  },
  header: {
    flexDirection: 'row',
    backgroundColor: COLORS.primary,
    minHeight: 45,
    alignItems: 'center',
  },
  headerCell: {
    height: 50,
    paddingHorizontal: SIZES.small,
    justifyContent: 'center',
    alignItems: 'center',
    borderRightWidth: 1,
    borderRightColor: 'rgba(255, 255, 255, 0.3)',
  },
  headerText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.bold,
    color: COLORS.white,
    textAlign: 'center',
  },
  // Special style for 'No' column header
  noColumnHeaderText: {
    color: COLORS.red, // Red color for 'No' column header
  },
  dataContainer: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
    minHeight: 35,
  },
  selectedRow: {
    backgroundColor: COLORS.lightPrimary,
  },
  notFoundRow: {
    backgroundColor: '#FFF0F0',
  },
  notFoundText: {
    color: '#D32F2F',
    fontFamily: FONTS.bold,
  },
  // Total row styles
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 40,
    backgroundColor: COLORS.lightGray,
    borderTopWidth: 2,
    borderTopColor: COLORS.primary,
  },
  totalCell: {
    height: 40,
    justifyContent: 'center',
    paddingHorizontal: SIZES.small,
    borderRightWidth: 1,
    borderRightColor: COLORS.lightGray,
  },
  totalLabelText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.bold,
    color: COLORS.primary,
    textAlign: 'center',
  },
  totalValueText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.bold,
    color: COLORS.primary,
    textAlign: 'center',
  },
  cell: {
    height: 35,
    justifyContent: 'center',
    paddingHorizontal: SIZES.small,
    borderRightWidth: 1,
    borderRightColor: COLORS.lightGray,
  },
  cellText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
  },
  // Red text style for 'No' values
  redText: {
    color: COLORS.red,
    fontWeight: 'bold',
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 3,
    borderWidth: 2,
    borderColor: COLORS.gray,
    alignSelf: 'center',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primary,
  },
  checkboxInner: {
    width: 12,
    height: 12,
    borderRadius: 2,
    backgroundColor: COLORS.white,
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
    borderTopWidth: 1,
    borderTopColor: COLORS.gray,
    alignItems: 'center',
  },
  footerText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
  },
});

export default ColumnBasedGrid;
