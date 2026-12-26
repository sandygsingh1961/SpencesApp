import home from './home.js';
import travel from './travel.js';
import village from './village.js';
import maintenance from './maintenance.js';
import medical from './medical.js';
import insurance from './insurance.js';
import education from './education.js';
import vehicle from './vehicle.js';
import { payMode } from './shared.js';
import shopping from './shopping.js';
import wallet from './wallet.js';

// Each menu: sections (optionally grouped in `categories`) and one form per section, plus an optional `chooser`
// (vehicles, children, family, flats) picked before the sections. The chooser's items come from the API (/api/items).
const META = {
  home: { name: 'Home', icon: '🏠' },
  travel: { name: 'Travel', icon: '✈️' },
  village: { name: 'Village', icon: '🌾' },
  maintenance: { name: 'Maintenance', icon: '🛠️' },
  medical: { name: 'Medical', icon: '🏥' },
  insurance: { name: 'Insurance', icon: '🛡️' },
  education: { name: 'Education', icon: '🎓' },
  vehicle: { name: 'Vehicle', icon: '🚗' },
  shopping: { name: 'Online Shopping', icon: '🛒' },
  wallet: { name: 'Wallet', icon: '👛' },
};

// Every date field becomes a date-and-time picker. Fields that record when something happened (purchase, visit, trip,
// payment ...) start at the current date and time. "Valid till / due" dates and optional dates start empty: a
// prefilled "today" there would silently save a wrong expiry.
const withTime = (f) => (f.type !== 'date' ? f : { ...f, type: 'datetime-local', defaultNow: f.key !== 'expiry' && !f.optional });
// Every form that records money spent also asks how it was paid (optional). Forms for money that comes in (`income: true`,
// e.g. an insurance claim or a crop sale) are skipped. With Cash chosen the upload boxes are hidden (see RecordPage).
const withPayMode = (form) =>
  form.income || form.fields.some((f) => f.key === 'mode') || !form.fields.some((f) => f.key === 'amount') ? form : { ...form, fields: [...form.fields, payMode] };
// A form with a payment mode always has the "Upload Details" upload (key `document`, up to 2 pictures; RecordPage shows it
// for non-cash modes). It replaces the form's own bill / ticket upload, and keeps the same key so earlier entries still show.
const withScreenshot = (form) => {
  if (!form.fields.some((f) => f.key === 'mode')) return form;
  const { docLabel, ...rest } = form;
  const others = (form.uploads || []).filter((u) => u.key !== 'document');
  return { ...rest, uploads: [{ key: 'document', label: 'Upload Details', multiple: true }, ...others] };
};
// Field rules are declared here, once, so the app and (when the catalog is regenerated) the API use the same ones:
//   maxLength 15 for text boxes; "Item" / "Shop ..." boxes also need 2+ characters and only letters, digits, space , /
//   (`allowed` = the characters a box accepts). `digits: n` fields (Aadhaar) are set in the form itself.
const withRules = (f) => {
  if (f.type !== 'text' || f.digits) return f;
  const name = /^(Item|Shop)\b/.test(f.label);
  return { ...f, maxLength: f.maxLength ?? 15, ...(name && { minLength: 2, allowed: '\\p{L}\\p{M}\\p{N} ,/' }) };
};
const upgradeForms = (forms = {}) =>
  Object.fromEntries(Object.entries(forms).map(([id, form]) => [id, withScreenshot(withPayMode({ ...form, fields: form.fields.map((f) => withRules(withTime(f))) }))]));

// An "Others" submenu in every group of every menu, so anything without its own submenu has a place: what, where, when, how much.
const OTHERS_FORM = {
  fields: [
    { key: 'provider', label: 'Item', type: 'text', capitalize: 'words' },
    { key: 'number', label: 'Shop / Vendor', type: 'text', capitalize: 'words', optional: true },
    { key: 'buyDate', label: 'Date', type: 'datetime-local', defaultNow: true },
    { key: 'amount', label: 'Amount (₹)', type: 'number' },
    { key: 'note', label: 'Description', type: 'text', optional: true },
  ],
};
const isOther = (s) => /^others?\b/i.test(s.name);
function withOthers(def) {
  if (!def.sections?.length) return def; // Wallet and Online Shopping have one fixed screen / form
  const groups = def.categories ? def.categories.map((c) => c.id) : [undefined];
  const added = groups
    .filter((cat) => !def.sections.some((s) => s.cat === cat && isOther(s)))
    .map((cat) => ({ id: cat ? `others-${cat}` : 'others', name: 'Others', icon: '📌', ...(cat && { cat }) }));
  if (!added.length || def.id === 'shopping') return def;
  return { ...def, sections: [...def.sections, ...added], forms: { ...def.forms, ...Object.fromEntries(added.map((a) => [a.id, OTHERS_FORM])) } };
}

export const MENUS = [home, travel, village, maintenance, medical, insurance, education, vehicle, shopping, wallet].map(withOthers).map((def) => ({
  ...META[def.id],
  ...def,
  forms: upgradeForms(def.forms),
}));

export const DEFAULT_MENUS = MENUS.map(({ id, name, icon }) => ({ id, name, icon }));

// Menus you add yourself use this simple item + amount form.
export const NOTE_FORM = {
  titleKeys: ['text'],
  fields: [
    { key: 'text', label: 'Item', type: 'text', capitalize: 'sentences' },
    { key: 'amount', label: 'Amount (₹)', type: 'number' },
  ],
};
