import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS, SIZES, FONTS } from '../utils/constants';

const COLUMN_WIDTH = 120;
const CHECKBOX_WIDTH = 60;

const GridRow = ({ item, isSelected, onSelect }) => {
  return (
    <TouchableOpacity
      style={[styles.rowContainer, isSelected && styles.selectedRow]}
      onPress={() => onSelect(item)}
      activeOpacity={0.7}
    >
      {/* Checkbox Column */}
      <View style={[styles.cell, { width: CHECKBOX_WIDTH }]}>
        <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
          {isSelected && <View style={styles.checkboxInner} />}
        </View>
      </View>

      {/* Quality */}
      <View style={[styles.cell, { width: COLUMN_WIDTH }]}>
        <Text style={styles.cellText} numberOfLines={2}>
          {item.Quality || '-'}
        </Text>
      </View>

      {/* Design */}
      <View style={[styles.cell, { width: COLUMN_WIDTH }]}>
        <Text style={styles.cellText} numberOfLines={2}>
          {item.Design || '-'}
        </Text>
      </View>

      {/* Qty */}
      <View style={[styles.cell, { width: COLUMN_WIDTH }]}>
        <Text style={[styles.cellText, styles.numericText]}>
          {item.Qty || '0'}
        </Text>
      </View>

      {/* Haste */}
      <View style={[styles.cell, { width: COLUMN_WIDTH }]}>
        <Text style={styles.cellText} numberOfLines={2}>
          {item.Hastey || '-'}
        </Text>
      </View>

      {/* Shade */}
      <View style={[styles.cell, { width: COLUMN_WIDTH }]}>
        <Text style={styles.cellText} numberOfLines={2}>
          {item.shade || '-'}
        </Text>
      </View>

      {/* Disp */}
      <View style={[styles.cell, { width: COLUMN_WIDTH }]}>
        <Text style={[styles.cellText, styles.numericText]}>
          {item.Dispqty || '0'}
        </Text>
      </View>

      {/* Bal */}
      <View style={[styles.cell, { width: COLUMN_WIDTH }]}>
        <Text style={[styles.cellText, styles.numericText]}>
          {item.Balqty || '0'}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  rowContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.lightGray,
    backgroundColor: COLORS.white,
    minHeight: 60,
  },
  selectedRow: {
    backgroundColor: COLORS.lightPrimary,
  },
  cell: {
    minHeight: 60,
    justifyContent: 'center',
    paddingHorizontal: SIZES.small,
    borderRightWidth: 1,
    borderRightColor: COLORS.lightGray,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: COLORS.gray,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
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
  cellText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
    lineHeight: 20,
  },
  numericText: {
    textAlign: 'right',
    fontFamily: FONTS.medium,
    fontSize: SIZES.medium,
  },
});

export default GridRow;
