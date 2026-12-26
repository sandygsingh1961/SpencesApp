import { billForm, formsBySection, payMode, paymentFields } from './shared.js';

const HOME_CATEGORIES = [
  { id: 'kitchen', name: 'Kitchen', icon: '🛒' },
  { id: 'bills', name: 'Bills', icon: '💡' },
  { id: 'household', name: 'Household', icon: '🏠' },
  { id: 'staff', name: 'Services', icon: '👷' },
];

// `form` picks the entry in HOME_FORMS. Ids of the original sub menus are kept so earlier edits still apply.
const HOME_SECTIONS = [
  { id: 'vegetable', name: 'Vegetable', icon: '🥦', cat: 'kitchen', form: 'kitchen' },
  { id: 'fruit', name: 'Fruit', icon: '🍎', cat: 'kitchen', form: 'kitchen' },
  { id: 'rice', name: 'Rice', icon: '🍚', cat: 'kitchen', form: 'kitchen' },
  { id: 'dal', name: 'Dal', icon: '🫘', cat: 'kitchen', form: 'kitchen' },
  { id: 'aata', name: 'Aata', icon: '🌾', cat: 'kitchen', form: 'kitchen' },
  { id: 'milk', name: 'Milk & Dairy', icon: '🥛', cat: 'kitchen', form: 'kitchen' },
  { id: 'oil', name: 'Oil & Spices', icon: '🧂', cat: 'kitchen', form: 'kitchen' },
  { id: 'grocery', name: 'Other Grocery', icon: '🧺', cat: 'kitchen', form: 'kitchen' },
  { id: 'electric', name: 'Electric Bill', icon: '💡', cat: 'bills', form: 'electric' },
  { id: 'gas', name: 'Gas Bill', icon: '🔥', cat: 'bills', form: 'gas' },
  { id: 'water', name: 'Water Bill', icon: '💧', cat: 'bills', form: 'water' },
  { id: 'internet', name: 'Internet', icon: '🌐', cat: 'bills', form: 'internet' },
  { id: 'mobile', name: 'Mobile Recharge', icon: '📱', cat: 'bills', form: 'recharge' },
  { id: 'dth', name: 'DTH / OTT', icon: '📺', cat: 'bills', form: 'recharge' },
  { id: 'rent', name: 'Rent', icon: '🏠', cat: 'bills', form: 'rent' },
  { id: 'other-bill', name: 'Other Bill', icon: '🧾', cat: 'bills', form: 'otherBill' },
  { id: 'utensils', name: 'Utensils', icon: '🍴', cat: 'household', form: 'purchase' },
  { id: 'appliances', name: 'Appliances', icon: '🔌', cat: 'household', form: 'purchase' },
  { id: 'furniture', name: 'Furniture', icon: '🛋️', cat: 'household', form: 'purchase' },
  { id: 'cleaning', name: 'Cleaning Supplies', icon: '🧹', cat: 'household', form: 'grocery' },
  { id: 'other-household', name: 'Others', icon: '📦', cat: 'household', form: 'householdOther' },
  { id: 'maid', name: 'Maid', icon: '🧼', cat: 'staff', form: 'maid' },
  { id: 'cook', name: 'Cook', icon: '👨‍🍳', cat: 'staff', form: 'cook' },
  { id: 'laundry', name: 'Laundry', icon: '👕', cat: 'staff', form: 'service' },
  { id: 'newspaper', name: 'Newspaper', icon: '📰', cat: 'staff', form: 'service' },
];

const HOME_FORMS = {
  // Kitchen buying: instead of a bill, the payment screenshot, asked only when it was paid by UPI, card, net banking or cheque.
  kitchen: {
    docLabel: 'Upload Details',
    uploadWhen: (v) => Boolean(v.mode) && v.mode !== 'Cash',
    fields: [
      { key: 'provider', label: 'Item', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Shop / Vendor', type: 'text', capitalize: 'words' },
      { key: 'buyDate', label: 'Purchase Date', type: 'datetime-local', defaultNow: true },
      { key: 'quantity', label: 'Quantity', type: 'number', plain: true },
      { key: 'unit', label: 'Unit', type: 'select', options: ['kg', 'g', 'Litre', 'ml', 'Dozen', 'Pieces', 'Packet'] },
      { key: 'amount', label: 'Amount (₹)', type: 'number' },
      payMode,
    ],
  },
  // Everyday buying: what, where, how much, and what it cost.
  grocery: {
    docLabel: 'Upload Bill',
    fields: [
      { key: 'provider', label: 'Item', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Shop / Vendor', type: 'text', capitalize: 'words' },
      { key: 'buyDate', label: 'Purchase Date', type: 'datetime-local', defaultNow: true },
      { key: 'quantity', label: 'Quantity', type: 'number', plain: true },
      { key: 'unit', label: 'Unit', type: 'select', options: ['kg', 'g', 'Litre', 'ml', 'Dozen', 'Pieces', 'Packet'] },
      { key: 'amount', label: 'Amount (₹)', type: 'number' },
      payMode,
    ],
  },
  electric: billForm('Electricity Board', 'Consumer No', [
      { key: 'units', label: 'Units Consumed', type: 'number', plain: true, optional: true },
    ]),
  gas: billForm('Gas Agency', 'Consumer No'),
  water: billForm('Water Board', 'Connection No'),
  internet: billForm('Provider', 'Customer ID', [{ key: 'plan', label: 'Plan', type: 'text', optional: true }]),
  rent: billForm('Landlord', 'Property / Flat'),
  // Any bill that has no menu of its own (insurance premium, school fee, club, newspaper ...)
  otherBill: billForm('Bill Name', 'Reference No', [{ key: 'note', label: 'Description', type: 'text', optional: true }]),
  // Prepaid plans: the validity date drives the valid / expiring / expired status.
  recharge: {
    fields: [
      { key: 'provider', label: 'Operator / Provider', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Mobile / Customer No', type: 'tel' },
      { key: 'plan', label: 'Plan / Pack', type: 'text', capitalize: 'sentences', optional: true },
      { key: 'rechargeDate', label: 'Recharge Date', type: 'date' },
      { key: 'expiry', label: 'Valid Till', type: 'date' },
      { key: 'amount', label: 'Amount (₹)', type: 'number' },
      payMode,
    ],
  },
  // One-off buys: the warranty date, when given, shows a valid / expired status.
  purchase: {
    expiryLabel: 'Warranty till',
    docLabel: 'Upload Bill',
    fields: [
      { key: 'provider', label: 'Item', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Shop / Brand', type: 'text', capitalize: 'words' },
      { key: 'buyDate', label: 'Purchase Date', type: 'datetime-local', defaultNow: true },
      { key: 'quantity', label: 'Quantity', type: 'number', plain: true },
      { key: 'amount', label: 'Amount (₹)', type: 'number' },
      { key: 'expiry', label: 'Warranty Till', type: 'date', optional: true },
      payMode,
    ],
  },
  // Anything for the house that has no menu of its own: same as a one-off buy plus an optional note and a category.
  householdOther: {
    expiryLabel: 'Warranty till',
    docLabel: 'Upload Bill',
    fields: [
      { key: 'provider', label: 'Item', type: 'text', capitalize: 'words' },
      { key: 'category', label: 'Type', type: 'select', options: ['Repair', 'Decor', 'Tools', 'Garden', 'Pooja', 'Electrical', 'Plumbing', 'Other'], optional: true },
      { key: 'number', label: 'Shop / Brand', type: 'text', capitalize: 'words' },
      { key: 'buyDate', label: 'Purchase Date', type: 'datetime-local', defaultNow: true },
      { key: 'quantity', label: 'Quantity', type: 'number', plain: true },
      { key: 'amount', label: 'Amount (₹)', type: 'number' },
      { key: 'note', label: 'Description', type: 'text', optional: true },
      { key: 'expiry', label: 'Warranty Till', type: 'date', optional: true },
      payMode,
    ],
  },
  // Monthly help: who, for which month, how many days, what was paid.
  service: {
    fields: [
      { key: 'provider', label: 'Name', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Contact No', type: 'tel' },
      { key: 'period', label: 'Month', type: 'month' },
      { key: 'days', label: 'Days / Visits', type: 'number', plain: true, optional: true },
      { key: 'amount', label: 'Salary / Charges (₹)', type: 'number' },
      ...paymentFields,
    ],
  },
};

// Bills: the payment screenshot replaces the bill upload, and is asked only when a non-cash mode is chosen.
const SCREENSHOT = { docLabel: 'Upload Details', uploadWhen: (v) => Boolean(v.mode) && v.mode !== 'Cash' };
for (const id of ['electric', 'gas', 'water', 'internet', 'rent', 'otherBill', 'recharge']) Object.assign(HOME_FORMS[id], SCREENSHOT);

// Maid and Cook: the same monthly form plus the Aadhaar number (optional, 12 digits, so earlier entries stay visible).
const withAadhaar = (form) => ({
  ...form,
  fields: [
    form.fields[0],
    form.fields[1],
    { key: 'aadhaar', label: 'Aadhaar No', type: 'text', digits: 12, placeholder: '12 digit number', optional: true },
    ...form.fields.slice(2),
  ],
});
HOME_FORMS.maid = withAadhaar(HOME_FORMS.service);
HOME_FORMS.cook = withAadhaar(HOME_FORMS.service);

export default {
  id: 'home',
  categories: HOME_CATEGORIES,
  sections: HOME_SECTIONS,
  forms: formsBySection(HOME_SECTIONS, HOME_FORMS),
};
