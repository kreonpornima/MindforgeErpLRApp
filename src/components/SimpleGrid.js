import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { COLORS, SIZES, FONTS } from '../utils/constants';

const SimpleGrid = ({ data, selectedItems, onSelectItem }) => {
  const isItemSelected = item => {
    return selectedItems.some(selected => selected.uniqueid === item.uniqueid);
  };

  const renderItem = ({ item, index }) => {
    const isSelected = isItemSelected(item);

    return (
      <TouchableOpacity
        style={[styles.row, isSelected && styles.selectedRow]}
        onPress={() => onSelectItem(item)}
        activeOpacity={0.7}
      >
        {/* Checkbox on left */}
        {/* <View style={styles.checkboxWrapper}>
          <View
            style={[styles.checkbox, isSelected && styles.checkboxSelected]}
          >
            {isSelected && <View style={styles.checkboxInner} />}
          </View>
        </View> */}

        {/* Item info in middle */}
        <View style={styles.infoContainer}>
          <View style={styles.topRow}>
            <Text style={styles.orderText}>Order: {item.Orderno || 'N/A'}</Text>
            <Text style={styles.qtyText}>Qty: {item.Qty || '0'}</Text>
          </View>

          <View style={styles.middleRow}>
            <Text style={styles.detailText}>
              <Text style={styles.label}>Quality: </Text>
              {item.Quality || '-'}
            </Text>
            <Text style={styles.detailText}>
              <Text style={styles.label}>Design: </Text>
              {item.Design || '-'}
            </Text>
          </View>

          <View style={styles.bottomRow}>
            <Text style={styles.smallDetail}>
              <Text style={styles.label}>Haste: </Text>
              {item.Hastey || '-'}
            </Text>
            <Text style={styles.smallDetail}>
              <Text style={styles.label}>Shade: </Text>
              {item.shade || '-'}
            </Text>
            <Text style={styles.smallDetail}>
              <Text style={styles.label}>Disp: </Text>
              {item.Dispqty || '0'}
            </Text>
            <Text style={styles.smallDetail}>
              <Text style={styles.label}>Bal: </Text>
              {item.Balqty || '0'}
            </Text>
          </View>
        </View>

        {/* Selection indicator on right */}
        <View style={styles.selectionIndicator}>
          {isSelected ? (
            <Icon name="check-circle" size={24} color={COLORS.primary} />
          ) : (
            <Icon name="circle-outline" size={24} color={COLORS.gray} />
          )}
        </View>
      </TouchableOpacity>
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
      <FlatList
        data={data}
        renderItem={renderItem}
        keyExtractor={(item, index) => `${item.Orderno}_${index}`}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={true}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
    borderRadius: SIZES.base,
    //marginVertical: SIZES.medium,
    width: '100%',
    maxHeight: '100%',
    overflow: 'hidden',
  },
  listContent: {
    padding: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: SIZES.base,
    padding: SIZES.base,
    marginBottom: SIZES.base,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
    //minHeight: 100,
  },
  selectedRow: {
    backgroundColor: COLORS.lightPrimary,
    borderColor: COLORS.primary,
    borderWidth: 2,
  },
  checkboxWrapper: {
    marginRight: SIZES.medium,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: COLORS.gray,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxSelected: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  checkboxInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.white,
  },
  infoContainer: {
    flex: 1,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SIZES.base,
  },
  orderText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.bold,
    color: COLORS.darkGray,
  },
  qtyText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.bold,
    color: COLORS.primary,
  },
  middleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SIZES.base,
  },
  detailText: {
    fontSize: SIZES.small,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
    flex: 1,
  },
  label: {
    fontFamily: FONTS.medium,
    color: COLORS.gray,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  smallDetail: {
    fontSize: SIZES.small,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
    marginRight: SIZES.small,
  },
  selectionIndicator: {
    marginLeft: SIZES.small,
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
});

export default SimpleGrid;
