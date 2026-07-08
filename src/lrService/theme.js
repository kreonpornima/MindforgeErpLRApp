export const COLORS = {
  bg: '#0c0f14',
  surface: '#161a22',
  surface2: '#1e2330',
  border: '#2a2f3d',
  text: '#e8eaed',
  text2: '#8b92a5',
  text3: '#5a6178',
  accent: '#4dabf7',
  accentDim: 'rgba(77,171,247,0.12)',
  success: '#51cf66',
  successDim: 'rgba(81,207,102,0.12)',
  warn: '#fcc419',
  warnDim: 'rgba(252,196,25,0.12)',
  danger: '#ff6b6b',
  dangerDim: 'rgba(255,107,107,0.12)',
  white: '#ffffff',
  black: '#000000',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
  xxxl: 36,
};

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
};

export const FONT = {
  regular: { fontWeight: '400' },
  medium: { fontWeight: '500' },
  semibold: { fontWeight: '600' },
  bold: { fontWeight: '700' },
  sizes: {
    xs: 11,
    sm: 12,
    md: 14,
    lg: 16,
    xl: 18,
    xxl: 22,
    title: 28,
  },
};

// LR Template ID on server
export const LR_TEMPLATE_ID = 4;

// Template icon/color mapping (keyed by template ID)
export const TEMPLATE_ICONS = {
  1: { name: 'receipt',        color: '#51cf66', bgColor: 'rgba(81,207,102,0.12)' },  // Purchase Invoice
  2: { name: 'document-text',  color: '#fcc419', bgColor: 'rgba(252,196,25,0.12)' },  // Delivery Challan
  3: { name: 'cart',           color: '#cc5de8', bgColor: 'rgba(204,93,232,0.12)' },   // Purchase Order
  4: { name: 'bus',            color: '#4dabf7', bgColor: 'rgba(77,171,247,0.12)' },   // Lorry Receipt
  default: { name: 'document', color: '#8b92a5', bgColor: 'rgba(139,146,165,0.12)' },
};

// Priority fields per template (keyed by template ID)
export const TEMPLATE_PRIORITY_FIELDS = {
  // Template 1: Purchase Invoice
  1: [
    'invoice_number', 'invoice_date', 'vendor_name', 'vendor_gstin',
    'buyer_name', 'buyer_gstin', 'total_amount', 'taxable_amount',
    'cgst_amount', 'sgst_amount', 'igst_amount', 'net_amount',
    'items_description', 'hsn_code', 'po_reference', 'payment_terms',
  ],
  // Template 2: Delivery Challan
  2: [
    'challan_number', 'challan_date', 'from_name', 'to_name',
    'from_address', 'to_address', 'items_description', 'quantity',
    'vehicle_number', 'transporter_name', 'eway_bill_no', 'invoice_reference',
  ],
  // Template 3: Purchase Order
  3: [
    'po_number', 'po_date', 'vendor_name', 'buyer_name',
    'vendor_address', 'buyer_address', 'items_description',
    'total_quantity', 'total_amount', 'delivery_date',
    'payment_terms', 'delivery_address',
  ],
  // Template 4: Lorry Receipt
  4: [
    'lr_number', 'lr_date', 'invoice_number', 'eway_bill_no',
    'eway_bill_date', 'consignor_name', 'consignee_name',
    'from_city', 'to_city', 'transporter_name', 'vehicle_number',
    'num_bales', 'freight_amount', 'payment_type',
    'weight_actual_kg', 'weight_charged_kg', 'goods_value',
  ],
};

// Backward compat
export const LR_PRIORITY_FIELDS = TEMPLATE_PRIORITY_FIELDS[4];
