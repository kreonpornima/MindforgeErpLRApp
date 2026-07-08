import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

const ReportListItem = ({ item, onPress }) => {
  const keys = Object.keys(item);

  const leftKeys = keys.filter(k => k !== 'netamt');
  const firstKey = leftKeys[0];
  const secondLineKeys = leftKeys.slice(1);

  return (
    <TouchableOpacity style={styles.container} onPress={onPress}>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{item[firstKey] ?? '-'}</Text>

        {secondLineKeys.length > 0 && (
          <Text style={styles.subText}>
            {secondLineKeys
              .map(k => item[k])
              .filter(Boolean)
              .join('  ')}
          </Text>
        )}
      </View>

      <Text style={styles.amount}>
        ₹
        {Number(item.netamt || 0).toLocaleString('en-IN', {
          minimumFractionDigits: 2,
        })}
      </Text>
    </TouchableOpacity>
  );
};

export default ReportListItem;

const styles = StyleSheet.create({
  container: {
    padding: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderColor: '#ddd',
    backgroundColor: '#f2f2f2',
  },
  title: {
    fontSize: 15,
    fontWeight: '500',
  },
  subText: {
    fontSize: 13,
    color: '#777',
    marginTop: 4,
  },
  amount: {
    fontWeight: '600',
  },
});
