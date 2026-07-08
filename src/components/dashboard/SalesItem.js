import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

const SalesItem = ({ item, formatCurrency, onPress }) => {
  // Remove netamt
  const keys = Object.keys(item).filter(k => k !== 'netamt');

  let titleText = '';
  let qtyText = '';

  // Detect qty & UOM keys safely
  const qtyKey = keys.find(k => k.toLowerCase().includes('qty'));

  const uomKey = keys.find(k => k.toLowerCase().includes('uom'));

  // Title = first key that is NOT qty or UOM
  const titleKey = keys.find(k => k !== qtyKey && k !== uomKey);

  titleText = item[titleKey] ?? '-';

  if (qtyKey) {
    let qtyValue = item[qtyKey];

    // Remove trailing zeros like 2509.9000 → 2509.9
    qtyValue = parseFloat(qtyValue);

    qtyText = qtyValue.toString();

    if (uomKey) {
      qtyText = `${qtyText} ${item[uomKey]}`;
    }
  }

  return (
    <TouchableOpacity style={styles.container} onPress={onPress}>
      <View style={{ flex: 1 }}>
        {/* FIRST LINE */}
        <View style={styles.rowBetween}>
          <Text style={styles.title}>{titleText}</Text>

          <Text style={styles.amount}>
            ₹
            {Number(item.netamt || 0).toLocaleString('en-IN', {
              minimumFractionDigits: 2,
            })}
          </Text>
        </View>

        {/* SECOND LINE */}
        {qtyText ? <Text style={styles.subText}>{qtyText}</Text> : null}
      </View>
    </TouchableOpacity>
  );
};

export default SalesItem;

const styles = StyleSheet.create({
  container: {
    padding: 16,
    borderBottomWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#f2f2f2',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    maxWidth: '65%',
  },
  subText: {
    fontSize: 14,
    color: '#777',
    marginTop: 4,
  },
  amount: {
    fontWeight: '700',
  },
});
