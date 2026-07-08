import { useState, useEffect } from 'react';

// Enhanced static data with searchable options
const DEPENDENCY_DATA = {
  quality: [
    { value: 'high', label: 'High Quality', description: 'Premium materials' },
    {
      value: 'medium',
      label: 'Medium Quality',
      description: 'Standard materials',
    },
    { value: 'low', label: 'Low Quality', description: 'Basic materials' },
  ],
  design: {
    high: [
      {
        value: 'premium',
        label: 'Premium Design',
        description: 'Luxury finish',
      },
      {
        value: 'luxury',
        label: 'Luxury Design',
        description: 'Executive style',
      },
    ],
    medium: [
      {
        value: 'standard',
        label: 'Standard Design',
        description: 'Regular style',
      },
      { value: 'basic', label: 'Basic Design', description: 'Simple design' },
    ],
    low: [
      {
        value: 'economy',
        label: 'Economy Design',
        description: 'Cost-effective',
      },
      {
        value: 'budget',
        label: 'Budget Design',
        description: 'Minimal design',
      },
    ],
  },
  shade: {
    premium: [
      {
        value: 'gold',
        label: 'Gold Shade',
        description: 'Elegant gold finish',
      },
      {
        value: 'silver',
        label: 'Silver Shade',
        description: 'Modern silver finish',
      },
      {
        value: 'platinum',
        label: 'Platinum Shade',
        description: 'Premium platinum',
      },
    ],
    luxury: [
      {
        value: 'royal-blue',
        label: 'Royal Blue',
        description: 'Deep blue color',
      },
      {
        value: 'emerald',
        label: 'Emerald Green',
        description: 'Rich green shade',
      },
    ],
    standard: [
      { value: 'blue', label: 'Blue', description: 'Classic blue' },
      { value: 'red', label: 'Red', description: 'Vibrant red' },
      { value: 'green', label: 'Green', description: 'Fresh green' },
    ],
    basic: [
      { value: 'black', label: 'Black', description: 'Matte black' },
      { value: 'white', label: 'White', description: 'Pure white' },
      { value: 'gray', label: 'Gray', description: 'Neutral gray' },
    ],
    economy: [
      {
        value: 'light-gray',
        label: 'Light Gray',
        description: 'Light gray tone',
      },
      { value: 'beige', label: 'Beige', description: 'Warm beige' },
    ],
    budget: [
      { value: 'dark-gray', label: 'Dark Gray', description: 'Dark gray tone' },
      { value: 'brown', label: 'Brown', description: 'Earth brown' },
    ],
  },
};

export const useFormDependencies = (formData, fields) => {
  const [filteredFields, setFilteredFields] = useState(fields);

  useEffect(() => {
    const updatedFields = fields.map(field => {
      if (!field.dependsOn) return { ...field, searchable: true };

      let filteredOptions = [];
      let searchable = true;

      // Handle dependency based on field type
      switch (field.id) {
        case 'design':
          const selectedQuality = formData.quality;
          if (selectedQuality && DEPENDENCY_DATA.design[selectedQuality]) {
            filteredOptions = DEPENDENCY_DATA.design[selectedQuality];
          }
          // Make design searchable only if there are enough options
          searchable = filteredOptions.length > 5;
          break;

        case 'shade':
          const selectedDesign = formData.design;
          if (selectedDesign && DEPENDENCY_DATA.shade[selectedDesign]) {
            filteredOptions = DEPENDENCY_DATA.shade[selectedDesign];
          }
          searchable = filteredOptions.length > 5;
          break;

        default:
          break;
      }

      return {
        ...field,
        options: filteredOptions,
        searchable,
        // Clear value if options changed and current value is not in new options
        ...(filteredOptions.length > 0 &&
          field.value &&
          !filteredOptions.some(opt => opt.value === field.value) && {
            value: '',
          }),
      };
    });

    setFilteredFields(updatedFields);
  }, [formData, fields]);

  return filteredFields;
};
