import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Picker } from '@react-native-picker/picker';

const ReportSummary = ({
  totalAmount,
  fromDate,
  toDate,
  groupList,
  selectedGroup,
  onChangeGroup,
}) => {
  return (
    <View style={styles.container}>
      <Text style={styles.total}>
        ₹
        {totalAmount.toLocaleString('en-IN', {
          minimumFractionDigits: 2,
        })}
      </Text>

      <Text style={styles.date}>
        {fromDate?.toLocaleDateString('en-GB')} to{' '}
        {toDate?.toLocaleDateString('en-GB')}
      </Text>

      <Picker
        selectedValue={selectedGroup?.Groupid}
        onValueChange={value => {
          const selected = groupList.find(g => g.Groupid === value);
          onChangeGroup(selected);
        }}
        style={{ color: '#fff' }}
      >
        {groupList.map(item => (
          <Picker.Item
            key={item.Groupid}
            label={item.Groupname}
            value={item.Groupid}
          />
        ))}
      </Picker>
    </View>
  );
};

export default ReportSummary;

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#4a76b8',
    padding: 15,
  },
  total: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
  },
  date: {
    color: '#fff',
    marginTop: 5,
  },
});
