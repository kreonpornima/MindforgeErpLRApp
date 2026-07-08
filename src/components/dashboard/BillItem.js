import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

const formatEntDate = dateObj => {
  if (!dateObj?.date) return '';
  const parts = dateObj.date.split(' ')[0].split('-'); // ['2026', '02', '20']
  return `${parts[2]}-${parts[1]}-${parts[0]}`; // '20-02-2026'
};

const BillItem = ({ item, formatCurrency, onPress }) => {
  return (
    <TouchableOpacity style={styles.container} onPress={onPress}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{item.partyname}</Text>
        <Text style={styles.subText}>
          {item.entno}  ({formatEntDate(item.entdt)})  {item.reftype}
        </Text>
      </View>

      <Text style={styles.amount}>
        {formatCurrency(item.netamt)}
      </Text>
    </TouchableOpacity>
  );
};

export default BillItem;

const styles = StyleSheet.create({
  container: {
    padding: 16,
    backgroundColor: '#f2f2f2',
    borderBottomWidth: 1,
    borderColor: '#ddd',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
  },
  subText: {
    fontSize: 13,
    color: '#777',
    marginTop: 4,
  },
  amount: {
    fontSize: 15,
    fontWeight: '700',
    color: '#333',
    marginLeft: 8,
  },
});
