/**
 * Sample JSON schema that fully drives the Dynamic Form screen.
 *
 * Each entry inside `fields` describes ONE input. The renderer reads
 * `typeId` to decide which control to render and `sequence` to decide
 * the order.
 *
 * Supported typeIds
 * ─────────────────
 *  1  → Text input
 *  2  → Numeric text input
 *  3  → Dropdown (single select)
 *  4  → Dependent dropdown – options resolved from `optionMap[parentValue]`
 *  5  → Date selection
 *  6  → Label / section header
 *  7  → Email text input
 *  8  → Password text input
 *  9  → Mobile / phone text input
 *  10 → Barcode scanner – stores ONE scanned value
 *  11 → Barcode scanner – stores MULTIPLE values inside a grid
 *
 * To change the form, simply edit / replace this object – nothing else
 * has to change.  In a real app this JSON would come from an API.
 */

export const FORM_SCHEMA = {
  title: 'Dynamic Form',
  subtitle: 'Form layout is fully driven by JSON',
  fields: [
    {
      id: 'fullName',
      typeId: 1,
      label: 'Full Name',
      placeholder: 'Enter full name',
      required: true,
      sequence: 1,
    },
    {
      id: 'age',
      typeId: 2,
      label: 'Age',
      placeholder: 'Enter age',
      required: false,
      sequence: 2,
    },
    {
      id: 'email',
      typeId: 7,
      label: 'Email',
      placeholder: 'name@example.com',
      required: true,
      sequence: 3,
    },
    {
      id: 'mobile',
      typeId: 9,
      label: 'Mobile Number',
      placeholder: '10 digit mobile number',
      required: true,
      maxLength: 10,
      sequence: 4,
    },
    {
      id: 'password',
      typeId: 8,
      label: 'Password',
      placeholder: 'Enter a password',
      required: false,
      sequence: 5,
    },
    {
      id: 'sectionInfo',
      typeId: 6,
      label: 'Product Information',
      description: 'Select quality, design and shade in sequence',
      sequence: 6,
    },
    {
      id: 'quality',
      typeId: 3,
      label: 'Quality',
      placeholder: 'Select Quality',
      required: true,
      sequence: 7,
      options: [
        { value: 'high', label: 'High Quality' },
        { value: 'medium', label: 'Medium Quality' },
        { value: 'low', label: 'Low Quality' },
      ],
    },
    {
      id: 'design',
      typeId: 4,
      label: 'Design',
      placeholder: 'Select Design',
      required: true,
      dependsOn: 'quality',
      sequence: 8,
      optionMap: {
        high: [
          { value: 'd1', label: 'Premium Design 1' },
          { value: 'd2', label: 'Premium Design 2' },
          { value: 'd3', label: 'Premium Design 3' },
        ],
        medium: [
          { value: 'd4', label: 'Standard Design 1' },
          { value: 'd5', label: 'Standard Design 2' },
        ],
        low: [{ value: 'd6', label: 'Basic Design 1' }],
      },
    },
    {
      id: 'shade',
      typeId: 4,
      label: 'Shade',
      placeholder: 'Select Shade',
      required: false,
      dependsOn: 'design',
      sequence: 9,
      optionMap: {
        d1: [
          { value: 's1', label: 'Red' },
          { value: 's2', label: 'Blue' },
        ],
        d2: [
          { value: 's3', label: 'Green' },
          { value: 's4', label: 'Black' },
        ],
        d3: [{ value: 's5', label: 'White' }],
        d4: [
          { value: 's6', label: 'Yellow' },
          { value: 's7', label: 'Orange' },
        ],
        d5: [{ value: 's8', label: 'Pink' }],
        d6: [{ value: 's9', label: 'Gray' }],
      },
    },
    {
      id: 'orderDate',
      typeId: 5,
      label: 'Order Date',
      required: true,
      sequence: 10,
    },
    {
      id: 'singleBarcode',
      typeId: 10,
      label: 'Scan Barcode (Single)',
      required: false,
      sequence: 11,
    },
    {
      id: 'multiBarcode',
      typeId: 11,
      label: 'Scan Multiple Barcodes',
      required: false,
      sequence: 12,
    },
  ],
};

export default FORM_SCHEMA;
