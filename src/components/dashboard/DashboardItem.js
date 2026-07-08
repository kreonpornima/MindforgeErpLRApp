import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import MaterialCommunityIcons from 'react-native-vector-icons/MaterialCommunityIcons';

const DashboardItem = ({ item, formatCurrency, onClick }) => {
  //console.log('item==', item);
  return (
    <TouchableOpacity style={styles.container} onPress={onClick}>
      <View style={styles.iconContainer}>
        <MaterialCommunityIcons
          name="account-box-outline"
          size={28}
          color="#f4a261"
        />
      </View>

      <View style={styles.textContainer}>
        <Text
          style={[styles.amount, { color: item.Amount < 0 ? 'red' : '#333' }]}
        >
          {formatCurrency(item.Amount)}
        </Text>
        <Text style={styles.title}>{item.Label}</Text>
      </View>
    </TouchableOpacity>
  );
};

export default DashboardItem;

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#f2f2f2',
    borderBottomWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
  },
  iconContainer: {
    marginRight: 15,
  },
  textContainer: {
    flex: 1,
  },
  amount: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  title: {
    fontSize: 14,
    color: '#777',
    marginTop: 4,
  },
});
