/**
 * Sales Challan JSON Schema – fully drives the dynamic Sales Challan screens.
 *
 * Extended typeIds (beyond DynamicFormBuilder)
 * ────────────────────────────────────────────
 *  1  → Text input
 *  2  → Numeric text input
 *  3  → Dropdown (single select, static options)
 *  4  → Dependent dropdown (options from optionMap[parentValue])
 *  5  → Date selection
 *  6  → Label / section header
 *  10 → Single barcode scanner
 *  11 → Multi barcode scanner with grid
 *  12 → Multi-select dropdown (with dependsOn + optionMap)
 *  13 → Read-only text input
 *  14 → Selectable grid (data from tempData / gridDataMap)
 *
 * All data is temp/mock – no API calls needed.
 */

// ─── Temp JSON Data ────────────────────────────────────────────────────────────

const TEMP_PARTIES = [
  { value: 'P001', label: 'Raj Textiles Pvt Ltd' },
  { value: 'P002', label: 'Shree Fabrics' },
  { value: 'P003', label: 'Mahesh Traders' },
];

const TEMP_ORDER_MAP = {
  P001: [
    { value: 'ORD-1001', label: 'ORD-1001 (Qty: 500)' },
    { value: 'ORD-1002', label: 'ORD-1002 (Qty: 300)' },
    { value: 'ORD-1003', label: 'ORD-1003 (Qty: 150)' },
  ],
  P002: [
    { value: 'ORD-2001', label: 'ORD-2001 (Qty: 800)' },
    { value: 'ORD-2002', label: 'ORD-2002 (Qty: 200)' },
  ],
  P003: [
    { value: 'ORD-3001', label: 'ORD-3001 (Qty: 1000)' },
    { value: 'ORD-3002', label: 'ORD-3002 (Qty: 450)' },
    { value: 'ORD-3003', label: 'ORD-3003 (Qty: 600)' },
    { value: 'ORD-3004', label: 'ORD-3004 (Qty: 250)' },
  ],
};

// Grid data returned after "Fetch Orders" for each order number
const TEMP_GRID_DATA = {
  'ORD-1001': [
    { uniqueid: 'U1001A', Orderno: 'ORD-1001', Quality: 'Premium Silk', Design: 'Floral', Hastey: '120', shade: 'Red', Qty: 250, Dispqty: 100, Balqty: 150 },
    { uniqueid: 'U1001B', Orderno: 'ORD-1001', Quality: 'Premium Silk', Design: 'Paisley', Hastey: '80', shade: 'Blue', Qty: 250, Dispqty: 50, Balqty: 200 },
  ],
  'ORD-1002': [
    { uniqueid: 'U1002A', Orderno: 'ORD-1002', Quality: 'Cotton Blend', Design: 'Stripe', Hastey: '60', shade: 'Green', Qty: 300, Dispqty: 120, Balqty: 180 },
  ],
  'ORD-1003': [
    { uniqueid: 'U1003A', Orderno: 'ORD-1003', Quality: 'Linen', Design: 'Plain', Hastey: '40', shade: 'White', Qty: 150, Dispqty: 0, Balqty: 150 },
  ],
  'ORD-2001': [
    { uniqueid: 'U2001A', Orderno: 'ORD-2001', Quality: 'Polyester', Design: 'Check', Hastey: '200', shade: 'Black', Qty: 400, Dispqty: 200, Balqty: 200 },
    { uniqueid: 'U2001B', Orderno: 'ORD-2001', Quality: 'Polyester', Design: 'Dot', Hastey: '150', shade: 'Gray', Qty: 400, Dispqty: 100, Balqty: 300 },
  ],
  'ORD-2002': [
    { uniqueid: 'U2002A', Orderno: 'ORD-2002', Quality: 'Satin', Design: 'Solid', Hastey: '100', shade: 'Pink', Qty: 200, Dispqty: 80, Balqty: 120 },
  ],
  'ORD-3001': [
    { uniqueid: 'U3001A', Orderno: 'ORD-3001', Quality: 'Velvet', Design: 'Emboss', Hastey: '300', shade: 'Maroon', Qty: 500, Dispqty: 250, Balqty: 250 },
    { uniqueid: 'U3001B', Orderno: 'ORD-3001', Quality: 'Velvet', Design: 'Plain', Hastey: '250', shade: 'Navy', Qty: 500, Dispqty: 200, Balqty: 300 },
  ],
  'ORD-3002': [
    { uniqueid: 'U3002A', Orderno: 'ORD-3002', Quality: 'Denim', Design: 'Wash', Hastey: '150', shade: 'Indigo', Qty: 450, Dispqty: 150, Balqty: 300 },
  ],
  'ORD-3003': [
    { uniqueid: 'U3003A', Orderno: 'ORD-3003', Quality: 'Chiffon', Design: 'Print', Hastey: '180', shade: 'Yellow', Qty: 300, Dispqty: 100, Balqty: 200 },
    { uniqueid: 'U3003B', Orderno: 'ORD-3003', Quality: 'Chiffon', Design: 'Solid', Hastey: '120', shade: 'Orange', Qty: 300, Dispqty: 80, Balqty: 220 },
  ],
  'ORD-3004': [
    { uniqueid: 'U3004A', Orderno: 'ORD-3004', Quality: 'Georgette', Design: 'Abstract', Hastey: '100', shade: 'Teal', Qty: 250, Dispqty: 50, Balqty: 200 },
  ],
};

const TEMP_CONSIGNEES = [
  { value: 'C001', label: 'ABC Warehouse, Mumbai' },
  { value: 'C002', label: 'XYZ Godown, Surat' },
  { value: 'C003', label: 'PQR Logistics, Ahmedabad' },
];

// Mock barcode scan results
export const TEMP_BARCODE_DATA = {
  '1234567890': { Barcode: '1234567890', Quality: 'Premium Silk', Design: 'Floral', Shade: 'Red', Qty: 1, Meters: 25.5 },
  '1234567891': { Barcode: '1234567891', Quality: 'Premium Silk', Design: 'Paisley', Shade: 'Blue', Qty: 1, Meters: 30.0 },
  '2345678901': { Barcode: '2345678901', Quality: 'Cotton Blend', Design: 'Stripe', Shade: 'Green', Qty: 1, Meters: 22.0 },
  '3456789012': { Barcode: '3456789012', Quality: 'Linen', Design: 'Plain', Shade: 'White', Qty: 1, Meters: 18.5 },
  '4567890123': { Barcode: '4567890123', Quality: 'Polyester', Design: 'Check', Shade: 'Black', Qty: 1, Meters: 35.0 },
  '5678901234': { Barcode: '5678901234', Quality: 'Velvet', Design: 'Emboss', Shade: 'Maroon', Qty: 1, Meters: 28.0 },
};

// ─── Screen 1 Schema – Sales Challan (selection flow) ──────────────────────────

export const SALES_CHALLAN_SCHEMA = {
  title: 'Sales Challan (Dynamic)',
  subtitle: 'Demo – all data from tempJson',
  fields: [
    {
      id: 'partyid',
      typeId: 3,
      label: 'Party',
      placeholder: 'Select Party',
      required: true,
      sequence: 1,
      options: TEMP_PARTIES,
    },
    {
      id: 'orderno',
      typeId: 12,          // Multi-select dropdown with dependency
      label: 'Order No',
      placeholder: 'Select Order Numbers',
      required: true,
      dependsOn: 'partyid',
      sequence: 2,
      optionMap: TEMP_ORDER_MAP,
    },
    {
      id: 'orderGrid',
      typeId: 14,           // Selectable grid
      label: 'Order Items',
      sequence: 3,
      dependsOn: 'orderno', // Grid data resolved from selected order numbers
      gridDataMap: TEMP_GRID_DATA,
      fetchButtonLabel: 'Fetch Orders',
    },
  ],
  nextScreen: 'DynamicSalesChallanDetailScreen',
};

// ─── Screen 2 Schema – Sales Challan Detail ────────────────────────────────────

export const SALES_CHALLAN_DETAIL_SCHEMA = {
  title: 'Order Details (Dynamic)',
  subtitle: 'Demo – barcode data from tempJson',
  fields: [
    {
      id: 'party',
      typeId: 13,           // Read-only text
      label: 'Party',
      sequence: 1,
    },
    {
      id: 'orderNos',
      typeId: 13,           // Read-only text
      label: 'Order Nos',
      sequence: 2,
      multiline: true,
    },
    {
      id: 'consignee',
      typeId: 3,
      label: 'Consignee',
      placeholder: 'Select Consignee',
      required: false,
      sequence: 3,
      options: TEMP_CONSIGNEES,
    },
    {
      id: 'deliveryAt',
      typeId: 1,
      label: 'Delivery At',
      placeholder: 'Enter delivery location',
      required: true,
      sequence: 4,
    },
    {
      id: 'transport',
      typeId: 1,
      label: 'Transport',
      placeholder: 'Enter transport details',
      required: false,
      sequence: 5,
    },
    {
      id: 'noOfBales',
      typeId: 2,
      label: 'No of Bales',
      placeholder: 'Enter number of bales',
      required: true,
      sequence: 6,
    },
    {
      id: 'baleno',
      typeId: 2,
      label: 'Bale No',
      placeholder: 'Enter bale number',
      required: false,
      sequence: 7,
    },
    {
      id: 'remark',
      typeId: 1,
      label: 'Remark',
      placeholder: 'Enter remarks',
      required: false,
      sequence: 8,
      multiline: true,
    },
    {
      id: 'sectionBarcode',
      typeId: 6,
      label: 'Barcode Scanning',
      description: 'Scan barcodes to add items',
      sequence: 9,
    },
    {
      id: 'barcodeGrid',
      typeId: 11,           // Multi barcode scanner with grid
      label: 'Scan Barcodes',
      required: true,
      sequence: 10,
    },
  ],
  barcodeDataMap: TEMP_BARCODE_DATA,
};

export default {
  SALES_CHALLAN_SCHEMA,
  SALES_CHALLAN_DETAIL_SCHEMA,
  TEMP_GRID_DATA,
  TEMP_BARCODE_DATA,
};
