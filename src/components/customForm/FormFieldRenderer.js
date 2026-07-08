import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import {
  InputText,
  InputNumeric,
  MultilineInput,
  SingleDropdown,
  MultiDropdown,
  DateSelection,
  LabelComponent,
  BarcodeButton,
} from './FormComponents';

const FormFieldRenderer = ({
  field,
  value,
  onChange,
  formData,
  onBarcodeScan,
}) => {
  const handleFieldChange = newValue => {
    onChange(field.id, newValue);
  };

  const handleBarcodePress = () => {
    // Simulate barcode scanning
    const scannedData = `BARCODE_${Math.random().toString(36).substr(2, 9)}`;
    onBarcodeScan(field.id, scannedData);
  };

  const renderField = () => {
    switch (field.typeId) {
      case 1: // Input Text
        return (
          <InputText field={field} value={value} onChange={handleFieldChange} />
        );

      case 2: // Input Numeric
        return (
          <InputNumeric
            field={field}
            value={value}
            onChange={handleFieldChange}
          />
        );

      case 3: // Multiline Input
        return (
          <MultilineInput
            field={field}
            value={value}
            onChange={handleFieldChange}
          />
        );

      case 4: // Single Dropdown
        return (
          <SingleDropdown
            field={field}
            value={value}
            onChange={handleFieldChange}
          />
        );

      case 5: // Multi Dropdown
        return (
          <MultiDropdown
            field={field}
            value={value}
            onChange={handleFieldChange}
          />
        );

      case 6: // Date Selection
        return (
          <DateSelection
            field={field}
            value={value}
            onChange={handleFieldChange}
          />
        );

      case 7: // Label
        return <LabelComponent field={field} />;

      case 8: // Barcode Button
        return <BarcodeButton field={field} onPress={handleBarcodePress} />;

      default:
        return (
          <Text style={styles.errorText}>
            Unknown field type: {field.typeId}
          </Text>
        );
    }
  };

  return (
    <View style={styles.fieldContainer}>
      {field.typeId !== 7 && ( // Don't show label for label components
        <Text style={styles.fieldLabel}>
          {field.label}
          {field.required && <Text style={styles.required}> *</Text>}
        </Text>
      )}
      {renderField()}
      {field.helperText && (
        <Text style={styles.helperText}>{field.helperText}</Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  fieldContainer: {
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 8,
    color: '#333',
  },
  required: {
    color: 'red',
  },
  helperText: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
    fontStyle: 'italic',
  },
  errorText: {
    color: 'red',
    fontSize: 14,
  },
});

export default FormFieldRenderer;
