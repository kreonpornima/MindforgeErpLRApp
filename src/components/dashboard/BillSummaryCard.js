import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const BillSummaryCard = ({ summary, formatCurrency }) => {
  return (
    <View style={styles.card}>
      <Text style={styles.header}>SUMMARY</Text>
      <View style={styles.divider} />

      <View style={styles.rowBetween}>
        <Text>Taxable Value</Text>
        <Text>{formatCurrency(summary.taxableValue)}</Text>
      </View>

      <View style={styles.rowBetween}>
        <Text>Total Tax</Text>
        <Text>{formatCurrency(summary.totalTax)}</Text>
      </View>

      <View style={styles.rowBetween}>
        <Text style={styles.billTotal}>Bill Total</Text>
        <Text style={styles.billTotal}>
          {formatCurrency(summary.billTotal)}
        </Text>
      </View>
    </View>
  );
};

export default BillSummaryCard;

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#fff',
    margin: 10,
    padding: 15,
    borderRadius: 8,
    elevation: 2,
  },
  header: {
    fontWeight: '700',
    fontSize: 16,
    marginBottom: 8,
  },

  divider: {
    height: 0.5,
    backgroundColor: '#ccc',
    marginBottom: 8,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 5,
  },
  billTotal: {
    fontWeight: '700',
    fontSize: 16,
    color: '#4a76b8',
  },
});
