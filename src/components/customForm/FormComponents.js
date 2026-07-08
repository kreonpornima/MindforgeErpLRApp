import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
} from 'react-native';
import { Dropdown } from 'react-native-element-dropdown';
import DatePicker from 'react-native-date-picker';

// Input Text Component
export const InputText = ({ field, value, onChange, style }) => (
  <TextInput
    style={[styles.input, style]}
    value={value}
    onChangeText={onChange}
    placeholder={field.placeholder || `Enter ${field.label}`}
  />
);

// Numeric Input Component
export const InputNumeric = ({ field, value, onChange, style }) => (
  <TextInput
    style={[styles.input, style]}
    value={value}
    onChangeText={text => {
      if (text === '' || /^\d+$/.test(text)) {
        onChange(text);
      }
    }}
    placeholder={field.placeholder || `Enter ${field.label}`}
    keyboardType="numeric"
  />
);

// Multiline Input Component
export const MultilineInput = ({ field, value, onChange, style }) => (
  <TextInput
    style={[styles.input, styles.multilineInput, style]}
    value={value}
    onChangeText={onChange}
    placeholder={field.placeholder || `Enter ${field.label}`}
    multiline
    numberOfLines={4}
    textAlignVertical="top"
  />
);

// Single Selection Dropdown Component
export const SingleDropdown = ({ field, value, onChange, style }) => {
  const [isFocus, setIsFocus] = useState(false);

  return (
    <View style={[styles.dropdownContainer, style]}>
      <Dropdown
        style={[
          styles.dropdown,
          isFocus && styles.dropdownFocus,
          field.error && styles.dropdownError,
        ]}
        placeholderStyle={styles.placeholderStyle}
        selectedTextStyle={styles.selectedTextStyle}
        inputSearchStyle={styles.inputSearchStyle}
        iconStyle={styles.iconStyle}
        data={field.options || []}
        search={field.searchable || false}
        maxHeight={300}
        labelField="label"
        valueField="value"
        placeholder={!isFocus ? `Select ${field.label}` : '...'}
        searchPlaceholder="Search..."
        value={value}
        onFocus={() => setIsFocus(true)}
        onBlur={() => setIsFocus(false)}
        onChange={item => {
          onChange(item.value);
          setIsFocus(false);
        }}
        renderItem={item => (
          <View style={styles.dropdownItem}>
            <Text style={styles.dropdownItemText}>{item.label}</Text>
          </View>
        )}
      />
    </View>
  );
};

// Multi Selection Dropdown Component
export const MultiDropdown = ({ field, value = [], onChange, style }) => {
  const [isFocus, setIsFocus] = useState(false);

  return (
    <View style={[styles.dropdownContainer, style]}>
      <Dropdown
        style={[
          styles.dropdown,
          isFocus && styles.dropdownFocus,
          field.error && styles.dropdownError,
        ]}
        placeholderStyle={styles.placeholderStyle}
        selectedTextStyle={styles.selectedTextStyle}
        inputSearchStyle={styles.inputSearchStyle}
        iconStyle={styles.iconStyle}
        data={field.options || []}
        search={field.searchable || false}
        maxHeight={250}
        labelField="label"
        valueField="value"
        placeholder={!isFocus ? `Select ${field.label}` : '...'}
        searchPlaceholder="Search..."
        value={value}
        onFocus={() => setIsFocus(true)}
        onBlur={() => setIsFocus(false)}
        onChange={item => {
          // For multi-select, toggle selection
          const newValue = value.includes(item.value)
            ? value.filter(v => v !== item.value)
            : [...value, item.value];
          onChange(newValue);
        }}
        multiSelect={true}
        selectedStyle={styles.multiSelectSelected}
        renderItem={(item, selected) => (
          <View
            style={[
              styles.dropdownItem,
              selected && styles.dropdownItemSelected,
            ]}
          >
            <Text
              style={[
                styles.dropdownItemText,
                selected && styles.dropdownItemTextSelected,
              ]}
            >
              {item.label}
            </Text>
          </View>
        )}
      />
    </View>
  );
};

// Date Selection Component
export const DateSelection = ({ field, value, onChange, style }) => {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(value ? new Date(value) : new Date());

  const handleConfirm = selectedDate => {
    setOpen(false);
    setDate(selectedDate);
    onChange(selectedDate.toISOString().split('T')[0]);
  };

  const handleCancel = () => {
    setOpen(false);
  };

  return (
    <View style={style}>
      <TouchableOpacity style={styles.dateButton} onPress={() => setOpen(true)}>
        <Text style={styles.dateButtonText}>
          {value || `Select ${field.label}`}
        </Text>
      </TouchableOpacity>

      <DatePicker
        modal
        open={open}
        date={date}
        mode="date"
        onConfirm={handleConfirm}
        onCancel={handleCancel}
        theme="light"
        title={field.label || 'Select Date'}
        confirmText="Confirm"
        cancelText="Cancel"
      />
    </View>
  );
};

// Label Component
export const LabelComponent = ({ field, style }) => (
  <View style={[styles.labelContainer, style]}>
    <Text style={styles.labelText}>{field.label}</Text>
    {field.description && (
      <Text style={styles.labelDescription}>{field.description}</Text>
    )}
  </View>
);

// Barcode Button Component
export const BarcodeButton = ({ field, onPress, style }) => (
  <TouchableOpacity style={[styles.barcodeButton, style]} onPress={onPress}>
    <Text style={styles.barcodeButtonText}>
      {field.label || 'Scan Barcode'}
    </Text>
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    backgroundColor: 'white',
  },
  multilineInput: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  dropdownContainer: {
    marginBottom: 4,
  },
  dropdown: {
    height: 50,
    borderColor: '#ddd',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    backgroundColor: 'white',
  },
  dropdownFocus: {
    borderColor: '#007AFF',
    borderWidth: 2,
  },
  dropdownError: {
    borderColor: '#ff3b30',
  },
  placeholderStyle: {
    fontSize: 16,
    color: '#999',
  },
  selectedTextStyle: {
    fontSize: 16,
    color: '#333',
  },
  inputSearchStyle: {
    height: 40,
    fontSize: 16,
    borderRadius: 8,
  },
  iconStyle: {
    width: 20,
    height: 20,
  },
  dropdownItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  dropdownItemSelected: {
    backgroundColor: '#007AFF',
  },
  dropdownItemText: {
    fontSize: 16,
    color: '#333',
  },
  dropdownItemTextSelected: {
    color: 'white',
  },
  multiSelectSelected: {
    backgroundColor: '#007AFF',
    borderRadius: 12,
    margin: 2,
  },
  dateButton: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    backgroundColor: 'white',
  },
  dateButtonText: {
    fontSize: 16,
    color: '#333',
  },
  labelContainer: {
    padding: 12,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: '#007AFF',
  },
  labelText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  labelDescription: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  barcodeButton: {
    backgroundColor: '#007AFF',
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
  },
  barcodeButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});
