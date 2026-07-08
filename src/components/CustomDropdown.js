import React from 'react';
import { Dropdown } from 'react-native-element-dropdown';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, SIZES, FONTS } from '../utils/constants';

const CustomDropdown = ({
  label,
  data,
  value,
  onChange,
  placeholder,
  loading = false,
  disabled = false,
  ...props
}) => {
  return (
    <View style={styles.container}>
      {label && <Text style={styles.label}>{label}</Text>}
      <Dropdown
        style={[styles.dropdown, disabled && styles.disabled]}
        placeholderStyle={styles.placeholderStyle}
        selectedTextStyle={styles.selectedTextStyle}
        inputSearchStyle={styles.inputSearchStyle}
        iconStyle={styles.iconStyle}
        data={data || []}
        search
        maxHeight={300}
        labelField="label"
        valueField="value"
        placeholder={placeholder || `Select ${label}`}
        searchPlaceholder="Search..."
        value={value}
        onChange={onChange}
        disable={disabled || loading}
        {...props}
      />
      {loading && <Text style={styles.loadingText}>Loading...</Text>}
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
  dropdown: {
    height: 50,
    borderColor: COLORS.gray,
    borderWidth: 1,
    borderRadius: SIZES.base,
    paddingHorizontal: SIZES.medium,
    backgroundColor: COLORS.white,
  },
  disabled: {
    backgroundColor: COLORS.lightGray,
    opacity: 0.6,
  },
  placeholderStyle: {
    fontSize: SIZES.medium,
    color: COLORS.gray,
    fontFamily: FONTS.regular,
  },
  selectedTextStyle: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.darkGray,
  },
  inputSearchStyle: {
    height: 40,
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
  },
  iconStyle: {
    width: 20,
    height: 20,
  },
  loadingText: {
    fontSize: SIZES.small,
    color: COLORS.primary,
    fontFamily: FONTS.regular,
    marginTop: SIZES.small,
  },
});

export default CustomDropdown;
