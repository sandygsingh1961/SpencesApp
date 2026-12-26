import { payMode, paymentFields, select } from './shared.js';

const VILLAGE_CATEGORIES = [
  { id: 'spend', name: 'All Expenses', icon: '💰' },
  { id: 'trips', name: 'Trips & Money', icon: '🚌' },
  { id: 'farm', name: 'Farm', icon: '🌾' },
  { id: 'house', name: 'House & Docs', icon: '🏠' },
  { id: 'social', name: 'Social', icon: '🎉' },
];

const VILLAGE_SECTIONS = [
  { id: 'kitchen', name: 'Kitchen', icon: '🍳', cat: 'spend' },
  { id: 'expenses', name: 'Expenses', icon: '💰', cat: 'spend' },
  { id: 'trip', name: 'Village Visit', icon: '🚌', cat: 'trips' },
  { id: 'money', name: 'Money Sent Home', icon: '💸', cat: 'trips' },
  { id: 'farming', name: 'Farming', icon: '🌱', cat: 'farm' },
  { id: 'crops', name: 'Crop Sales', icon: '🌾', cat: 'farm' },
  { id: 'cattle', name: 'Cattle & Dairy', icon: '🐄', cat: 'farm' },
  { id: 'labour', name: 'Labour', icon: '👷', cat: 'farm' },
  { id: 'land', name: 'House & Land', icon: '🏡', cat: 'house' },
  { id: 'docs', name: 'Panchayat & Docs', icon: '📋', cat: 'house' },
  { id: 'events', name: 'Events & Festivals', icon: '🎉', cat: 'social' },
  { id: 'gifts', name: 'Gifts & Contributions', icon: '🎁', cat: 'social' },
];

// Spends that only happen while you are at the village (or on its behalf from the city).
const VILLAGE_FORMS = {
  // One form for all kitchen buying at the village (vegetable, rice, dal, milk ...): pick the type, then what and where.
  kitchen: {
    docLabel: 'Upload Details',
    uploadWhen: (v) => Boolean(v.mode) && v.mode !== 'Cash',
    fields: [
      select('category', 'Kitchen Type', ['Vegetable', 'Fruit', 'Rice', 'Dal', 'Aata', 'Milk & Dairy', 'Oil & Spices', 'Other']),
      { key: 'provider', label: 'Item', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Shop / Vendor', type: 'text', capitalize: 'words' },
      { key: 'buyDate', label: 'Purchase Date', type: 'datetime-local', defaultNow: true },
      { key: 'quantity', label: 'Quantity', type: 'number', plain: true },
      { key: 'unit', label: 'Unit', type: 'select', options: ['kg', 'g', 'Litre', 'ml', 'Dozen', 'Pieces', 'Packet'] },
      { key: 'amount', label: 'Amount (₹)', type: 'number' },
      payMode,
    ],
    columns: ['category', 'provider', 'number', 'buyDate', 'quantity', 'mode', 'amount'],
  },
  // One form for any village spending (kitchen, farm, medical, travel, ...): pick the type, then what, where, how much.
  expenses: {
    docLabel: 'Upload Details',
    uploadWhen: (v) => Boolean(v.mode) && v.mode !== 'Cash',
    fields: [
      select('category', 'Expense Type', ['Kitchen', 'Farming', 'Cattle & Dairy', 'Labour', 'House & Repairs', 'Medical', 'Travel', 'Events & Festivals', 'Gifts', 'Bills', 'Other']),
      { key: 'provider', label: 'Item', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Shop / Vendor', type: 'text', capitalize: 'words', optional: true },
      { key: 'buyDate', label: 'Expense Date', type: 'datetime-local', defaultNow: true },
      { key: 'quantity', label: 'Quantity', type: 'number', plain: true, optional: true },
      { key: 'amount', label: 'Amount (₹)', type: 'number' },
      { key: 'note', label: 'Description', type: 'text', optional: true },
      payMode,
    ],
    columns: ['category', 'provider', 'number', 'buyDate', 'quantity', 'mode', 'amount'],
  },
  trip: {
    fields: [
      { key: 'provider', label: 'From (City)', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'To (Village)', type: 'text', capitalize: 'words' },
      { key: 'tripDate', label: 'Travel Date', type: 'date' },
      { key: 'returnDate', label: 'Return Date', type: 'date', optional: true },
      select('transport', 'Travelled By', ['Bus', 'Train', 'Own Car', 'Bike', 'Taxi / Cab', 'Plane']),
      { key: 'passengers', label: 'Passengers', type: 'number', plain: true },
      { key: 'amount', label: 'Travel Cost (₹)', type: 'number' },
      payMode,
    ],
  },
  money: {
    totalLabel: 'Total sent',
    fields: [
      { key: 'provider', label: 'Sent To', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Purpose', type: 'text', capitalize: 'sentences' },
      { key: 'sendDate', label: 'Date', type: 'date' },
      { key: 'amount', label: 'Amount Sent (₹)', type: 'number' },
      { ...payMode, optional: false },
      { key: 'refNo', label: 'Reference / UTR No', type: 'text', optional: true },
    ],
  },
  farming: {
    docLabel: 'Upload Bill',
    fields: [
      { key: 'provider', label: 'Work / Item', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Field / Plot', type: 'text', capitalize: 'words' },
      { key: 'workDate', label: 'Date', type: 'date' },
      select('category', 'Expense Type', ['Seeds', 'Fertilizer', 'Pesticide', 'Labour', 'Tractor / Equipment', 'Irrigation / Water', 'Pump Electricity', 'Other']),
      { key: 'quantity', label: 'Quantity', type: 'number', plain: true, optional: true },
      { key: 'amount', label: 'Amount (₹)', type: 'number' },
      payMode,
    ],
  },
  crops: {
    income: true, // money received: it must not be taken out of the Wallet
    totalLabel: 'Total income',
    fields: [
      { key: 'provider', label: 'Crop', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Buyer / Mandi', type: 'text', capitalize: 'words' },
      { key: 'saleDate', label: 'Sale Date', type: 'date' },
      { key: 'quantity', label: 'Quantity (quintal)', type: 'number', plain: true },
      { key: 'rate', label: 'Rate per Quintal (₹)', type: 'number' },
      { key: 'amount', label: 'Amount Received (₹)', type: 'number' },
      payMode,
    ],
  },
  cattle: {
    docLabel: 'Upload Bill',
    fields: [
      { key: 'provider', label: 'Animal / Herd', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Vendor / Vet', type: 'text', capitalize: 'words', optional: true },
      { key: 'workDate', label: 'Date', type: 'date' },
      select('category', 'Type', ['Fodder', 'Medicine', 'Vet Visit', 'Purchase', 'Sale', 'Other']),
      { key: 'amount', label: 'Amount (₹)', type: 'number' },
      payMode,
    ],
  },
  labour: {
    fields: [
      { key: 'provider', label: 'Worker Name', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Contact No', type: 'tel', optional: true },
      { key: 'work', label: 'Work Done', type: 'text', capitalize: 'sentences' },
      { key: 'days', label: 'Days', type: 'number', plain: true },
      { key: 'wage', label: 'Wage per Day (₹)', type: 'number' },
      { key: 'amount', label: 'Total Paid (₹)', type: 'number' },
      ...paymentFields,
    ],
  },
  land: {
    fields: [
      { key: 'provider', label: 'Description', type: 'text', capitalize: 'sentences' },
      { key: 'number', label: 'Khata / Survey / Consumer No', type: 'text', optional: true },
      select('category', 'Type', ['House Repair', 'Construction', 'Property Tax', 'Land Revenue', 'Electricity Bill', 'Water / Borewell', 'Other']),
      { key: 'amount', label: 'Amount (₹)', type: 'number' },
      { key: 'expiry', label: 'Due Date', type: 'date', optional: true },
      ...paymentFields,
    ],
  },
  docs: {
    docLabel: 'Upload Document',
    fields: [
      { key: 'provider', label: 'Document / Dues', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Reference No', type: 'text', optional: true },
      select('category', 'Type', ['Ration Card', 'Aadhaar / Voter ID', 'Caste / Income Certificate', 'Panchayat Tax', 'Land Record (7/12)', 'Other']),
      { key: 'issueDate', label: 'Date', type: 'date' },
      { key: 'expiry', label: 'Valid Till', type: 'date', optional: true },
      { key: 'amount', label: 'Fee Paid (₹)', type: 'number', optional: true },
      payMode,
    ],
  },
  events: {
    docLabel: 'Upload Bill / Photo',
    fields: [
      { key: 'provider', label: 'Event', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Family / Host', type: 'text', capitalize: 'words', optional: true },
      select('category', 'Type', ['Marriage', 'Festival', 'Puja / Havan', 'Birthday / Naming', 'Funeral / Terahvi', 'Other']),
      { key: 'eventDate', label: 'Event Date', type: 'date' },
      { key: 'amount', label: 'Amount Spent (₹)', type: 'number' },
      payMode,
    ],
  },
  gifts: {
    docLabel: 'Upload Photo',
    fields: [
      { key: 'provider', label: 'Given To', type: 'text', capitalize: 'words' },
      { key: 'number', label: 'Occasion', type: 'text', capitalize: 'words' },
      { key: 'giftDate', label: 'Date', type: 'date' },
      select('giftType', 'Gift Type', ['Cash', 'Gift / Clothes', 'Sweets', 'Other']),
      { key: 'amount', label: 'Amount (₹)', type: 'number' },
      payMode,
    ],
  },
};

// A village trip shows where from, where to, the date, the people, the mode and the cost.
VILLAGE_FORMS.trip.columns = ['provider', 'number', 'tripDate', 'passengers', 'mode', 'amount'];

export default {
  id: 'village',
  categories: VILLAGE_CATEGORIES,
  sections: VILLAGE_SECTIONS,
  forms: VILLAGE_FORMS,
};
