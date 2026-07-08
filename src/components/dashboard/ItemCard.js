import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, FONTS } from '../../utils/constants';

const ItemCard = ({ item, formatCurrency }) => {
  return (
    <View style={styles.card}>
      <View style={styles.rowBetween}>
        <Text style={styles.title}>{item.name}</Text>
        <Text style={styles.amount}>{formatCurrency(item.taxableValue)}</Text>
      </View>

      <View style={styles.gstRow}>
        <View>
          <Text style={styles.subText}>
            {item.qty} x ₹{item.rate}
          </Text>
          <Text style={styles.subText}>SGST</Text>
          <Text style={styles.subText}>CGST</Text>
          <Text style={styles.subText}>IGST</Text>
        </View>

        <View style={{ alignItems: 'flex-end' }}>
          <Text style={styles.subText}>GST Rate : {item.gstRate}%</Text>

          <Text style={styles.subText}>{formatCurrency(item.sgst)}</Text>
          <Text style={styles.subText}>{formatCurrency(item.cgst)}</Text>
          <Text style={styles.subText}>{formatCurrency(item.igst)}</Text>
        </View>
      </View>
    </View>
  );
};

export default ItemCard;

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    marginHorizontal: 10,
    marginTop: 10,
    padding: 15,
    borderRadius: 8,
    elevation: 2,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  title: {
    fontWeight: '600',
    fontSize: 16,
  },
  amount: {
    fontWeight: '700',
    fontSize: 16,
  },
  subText: {
    color: COLORS.darkGray,
    marginTop: 4,
    fontSize: 12,
  },
  gstRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
});
