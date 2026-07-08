import React, { useState } from 'react';
import {
  TouchableOpacity,
  Text,
  View,
  Platform,
  StyleSheet,
} from 'react-native';
import DatePicker from 'react-native-date-picker';
import { COLORS, SIZES, FONTS } from '../utils/constants';

const CustomDatePicker = ({
  label,
  value,
  onChange,
  placeholder,
  ...props
}) => {
  const [open, setOpen] = useState(false);

  const formatDate = date => {
    if (!date) return placeholder || 'Select Date';
    return date.toDateString();
  };

  return (
    <View style={styles.container}>
      {label && <Text style={styles.label}>{label}</Text>}
      <TouchableOpacity style={styles.dateButton} onPress={() => setOpen(true)}>
        <Text style={[styles.dateText, !value && styles.placeholderText]}>
          {formatDate(value)}
        </Text>
      </TouchableOpacity>

      <DatePicker
        modal
        open={open}
        date={value || new Date()}
        onConfirm={date => {
          setOpen(false);
          onChange(date);
        }}
        onCancel={() => {
          setOpen(false);
        }}
        {...props}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: SIZES.medium,
  },
  label: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.medium,
    color: COLORS.darkGray,
    marginBottom: SIZES.small,
  },
  dateButton: {
    height: 50,
    borderColor: COLORS.gray,
    borderWidth: 1,
    borderRadius: SIZES.base,
    paddingHorizontal: SIZES.medium,
    justifyContent: 'center',
    backgroundColor: COLORS.white,
  },
  dateText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
  },
  placeholderText: {
    color: COLORS.gray,
  },
});

export default CustomDatePicker;
