import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from 'react-native';
import FormFieldRenderer from '../components/customForm/FormFieldRenderer';
import { useFormDependencies } from '../hooks/useFormDependencies';

const DynamicForm = () => {
  // Enhanced form configuration with searchable options
  const [formFields, setFormFields] = useState([
    {
      id: 'productName',
      typeId: 1,
      label: 'Product Name',
      placeholder: 'Enter product name',
      required: true,
      searchable: false,
    },
    {
      id: 'quantity',
      typeId: 2,
      label: 'Quantity',
      placeholder: 'Enter quantity',
      required: true,
      searchable: false,
    },
    {
      id: 'description',
      typeId: 3,
      label: 'Product Description',
      placeholder: 'Enter detailed description',
      searchable: false,
    },
    {
      id: 'quality',
      typeId: 4,
      label: 'Quality',
      required: true,
      searchable: true,
      options: [
        {
          value: 'high',
          label: 'High Quality',
          description: 'Premium materials',
        },
        {
          value: 'medium',
          label: 'Medium Quality',
          description: 'Standard materials',
        },
        { value: 'low', label: 'Low Quality', description: 'Basic materials' },
      ],
    },
    {
      id: 'design',
      typeId: 4,
      label: 'Design',
      required: true,
      dependsOn: 'quality',
      searchable: true,
      options: [],
    },
    {
      id: 'shade',
      typeId: 4,
      label: 'Shade',
      required: true,
      dependsOn: 'design',
      searchable: true,
      options: [],
    },
    {
      id: 'features',
      typeId: 5,
      label: 'Product Features',
      searchable: true,
      options: [
        {
          value: 'waterproof',
          label: 'Waterproof',
          description: 'Water resistant',
        },
        {
          value: 'shockproof',
          label: 'Shockproof',
          description: 'Impact resistant',
        },
        {
          value: 'eco-friendly',
          label: 'Eco Friendly',
          description: 'Environment friendly',
        },
        {
          value: 'premium',
          label: 'Premium Finish',
          description: 'High-quality finish',
        },
        { value: 'durable', label: 'Durable', description: 'Long lasting' },
        {
          value: 'lightweight',
          label: 'Lightweight',
          description: 'Easy to carry',
        },
      ],
    },
    {
      id: 'manufactureDate',
      typeId: 6,
      label: 'Manufacture Date',
      required: true,
      searchable: false,
    },
    {
      id: 'sectionLabel',
      typeId: 7,
      label: 'Additional Information',
      description: 'Please provide any additional details below',
      searchable: false,
    },
    {
      id: 'barcode',
      typeId: 8,
      label: 'Scan Product Barcode',
      searchable: false,
    },
    {
      id: 'notes',
      typeId: 3,
      label: 'Additional Notes',
      placeholder: 'Enter any additional notes here...',
      searchable: false,
    },
  ]);

  const [formData, setFormData] = useState({});

  // Apply dependencies
  const filteredFields = useFormDependencies(formData, formFields);

  const handleFieldChange = (fieldId, value) => {
    setFormData(prev => ({
      ...prev,
      [fieldId]: value,
    }));

    setFormFields(prev =>
      prev.map(field => (field.id === fieldId ? { ...field, value } : field)),
    );
  };

  const handleBarcodeScan = (fieldId, barcodeData) => {
    Alert.alert('Barcode Scanned', `Barcode: ${barcodeData}`);
    handleFieldChange(fieldId, barcodeData);
  };

  const handleSubmit = () => {
    const requiredFields = filteredFields.filter(field => field.required);
    const missingFields = requiredFields.filter(field => !formData[field.id]);

    if (missingFields.length > 0) {
      Alert.alert(
        'Validation Error',
        `Please fill in all required fields: ${missingFields
          .map(f => f.label)
          .join(', ')}`,
      );
      return;
    }

    Alert.alert(
      'Form Submitted',
      `Form data: ${JSON.stringify(formData, null, 2)}`,
    );
    console.log('Form Data:', formData);
  };

  const handleReset = () => {
    setFormData({});
    setFormFields(prev => prev.map(field => ({ ...field, value: '' })));
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Product Information Form</Text>
        <Text style={styles.subtitle}>
          Complete all fields with accurate information
        </Text>

        {filteredFields.map(field => (
          <FormFieldRenderer
            key={field.id}
            field={field}
            value={formData[field.id] || field.value || ''}
            onChange={handleFieldChange}
            formData={formData}
            onBarcodeScan={handleBarcodeScan}
          />
        ))}

        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={[styles.button, styles.resetButton]}
            onPress={handleReset}
          >
            <Text style={styles.resetButtonText}>Reset Form</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, styles.submitButton]}
            onPress={handleSubmit}
          >
            <Text style={styles.submitButtonText}>Submit Form</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollView: {
    flex: 1,
    padding: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 8,
    color: '#333',
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    color: '#666',
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 40,
    gap: 12,
  },
  button: {
    flex: 1,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 3,
  },
  submitButton: {
    backgroundColor: '#007AFF',
  },
  resetButton: {
    backgroundColor: '#6c757d',
  },
  submitButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
  resetButtonText: {
    color: 'white',
    fontSize: 16,
    fontWeight: '600',
  },
});

export default DynamicForm;
