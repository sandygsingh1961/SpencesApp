import { useEffect, useMemo, useRef, useState } from 'react';
import UploadField from './UploadField.jsx';
import ViewModal from './ViewModal.jsx';
import { validateForm } from '../utils/validate.js';
import { shareEntry } from '../utils/share.js';
import { capWords } from '../utils/capitalize.js';
import ExcelTools from './ExcelTools.jsx';
import { GridSearch, Pager, SortTh } from './GridTools.jsx';
import useGrid from '../hooks/useGrid.js';
import { formatValue, isValidEntry, parseDate, nowLocal, stripUnit } from '../utils/records.js';

// A form config is { fields, docLabel | uploads, titleKeys, sums, submitLabel, validate, expiryLabel }.
// On a form with a payment mode, the bill / ticket / receipt upload becomes "Upload Details" (same saved key,
// so earlier entries keep their picture). It is asked only for a non-cash mode. Photo uploads (damage pictures) stay as they are.
const uploadsOf = (config) => {
  const own = config.uploads || (config.docLabel ? [{ key: 'document', label: config.docLabel }] : []);
  const hasMode = config.fields.some((f) => f.key === 'mode');
  return hasMode ? own.map((u) => (u.key === 'document' ? { ...u, label: 'Upload Details', payment: true } : u)) : own;
};
const blankFiles = (uploads) => Object.fromEntries(uploads.map((u) => [u.key, u.multiple ? [] : null]));
// Fields marked defaultNow start at the current date and time, and a month field (Billing Month) at the current
// month; Reset puts them back to "now".
const startValue = (f) => (f.type === 'month' ? nowLocal().slice(0, 7) : f.defaultNow ? nowLocal() : '');
const blankForm = (config) => Object.fromEntries(config.fields.map((f) => [f.key, startValue(f)]));
// A date-and-time input needs "YYYY-MM-DDTHH:mm"; older entries saved only a date.
const editValue = (f, v) => (f.type === 'datetime-local' && v && !String(v).includes('T') ? `${v}T00:00` : String(v ?? ''));
// Field rules come from the form definition (src/data/index.js): maxLength, minLength, `allowed` characters, `digits`.
const cleanDigits = (v, n) => v.replace(/\D/g, '').slice(0, n);
const cleanAllowed = (v, allowed) => v.replace(new RegExp(`[^${allowed}]`, 'gu'), '');
const toArray = (value) => [].concat(value || []);

// Fields that hold codes (policy no, PNR, booking id ...) keep the all-capitals keyboard; names and places get
// a capital letter on each word. This is only a keyboard hint: the user can still type however they like.
const CODE_KEYS = new Set(['number', 'policyNo', 'receipt', 'bookingId', 'pnr', 'ticketNo', 'flightNo', 'refNo']);
const capitalizeFor = (field) => field.capitalize || (CODE_KEYS.has(field.key) ? 'characters' : 'words');

// Text boxes (not numbers, dates or digit-only boxes) start every word with a capital letter; code boxes are all capitals.
const cleanField = (f, v) => {
  if (f.digits) return cleanDigits(v, f.digits);
  const clean = f.allowed ? cleanAllowed(v, f.allowed) : v;
  if (f.type !== 'text') return clean;
  return capitalizeFor(f) === 'characters' ? clean.toUpperCase() : capWords(clean);
};

function FieldInput({ field, value, onChange }) {
  if (field.type === 'select') {
    return (
      <select className="input" name={field.key} autoComplete="off" value={value} onChange={onChange} onInput={onChange}>
        <option value="">Select</option>
        {field.options.map((o) => <option key={o}>{o}</option>)}
      </select>
    );
  }
  const isNumber = field.type === 'number';
  return (
    <input
      className="input"
      type={field.type}
      min={isNumber ? '0' : undefined}
      step={isNumber ? 'any' : undefined}
      onKeyDown={isNumber ? (e) => ['-', '+', 'e', 'E'].includes(e.key) && e.preventDefault() : undefined}
      inputMode={field.digits ? 'numeric' : isNumber ? 'decimal' : undefined}
      minLength={field.minLength}
      maxLength={field.digits || field.maxLength}
      placeholder={field.placeholder}
      autoCapitalize={field.type === 'text' ? capitalizeFor(field) : undefined}
      value={value}
      onChange={onChange}
    />
  );
}

// Config-driven form (always open) with Submit / Reset, an optional photo upload, and the saved entries below it.
export default function RecordPage({ title, icon, config, items: saved, onSave, onRemove }) {
  const uploads = uploadsOf(config);
  const items = saved.filter((it) => isValidEntry(config, it));
  const [form, setForm] = useState(() => blankForm(config));
  const [files, setFiles] = useState(() => blankFiles(uploads));
  const [editId, setEditId] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState(null);
  const formRef = useRef(null);

  // The payment screenshot (label, Camera and Gallery) shows only when a non-cash payment mode is chosen.
  const paidOnline = Boolean(form.mode) && form.mode !== 'Cash';
  // With Cash chosen no upload at all is shown (payment screenshot, damage photos ...) and nothing is saved from them.
  const visibleUploads = uploads.filter((u) => (u.payment ? paidOnline : form.mode !== 'Cash'));

  // After the app was left (another site, the camera, a restored tab) the browser can show a dropdown value that the
  // page state does not have. Read the dropdowns back whenever the app is shown again, so the upload boxes always
  // match what the person sees.
  useEffect(() => {
    const sync = () => {
      const el = formRef.current?.elements;
      if (!el) return;
      setForm((f) => {
        let next = f;
        config.fields.forEach((fd) => {
          const node = fd.type === 'select' ? el[fd.key] : null;
          if (node && node.value !== f[fd.key]) next = { ...next, [fd.key]: node.value };
        });
        return next;
      });
    };
    const onVisible = () => { if (!document.hidden) sync(); };
    window.addEventListener('pageshow', sync);
    window.addEventListener('focus', sync);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.removeEventListener('pageshow', sync);
      window.removeEventListener('focus', sync);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [config]);

  // Pictures of an upload that is hidden are dropped, so choosing Cash can never leave one behind.
  useEffect(() => {
    if (uploads.some((u) => !visibleUploads.includes(u) && (u.multiple ? files[u.key]?.length : files[u.key]))) {
      setFiles((f) => ({ ...f, ...Object.fromEntries(uploads.filter((u) => !visibleUploads.includes(u)).map((u) => [u.key, u.multiple ? [] : null])) }));
    }
  }, [form.mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const complete = config.fields.every((f) => f.optional || form[f.key].trim() !== '');
  const fieldOf = Object.fromEntries(config.fields.map((f) => [f.key, f]));

  const reset = () => {
    setForm(blankForm(config));
    setFiles(blankFiles(uploads));
    setEditId(null);
    setError('');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!complete || busy) return;
    const values = Object.fromEntries(
      config.fields.map((f) => [f.key, f.type === 'number' && form[f.key] !== '' ? Number(form[f.key]) : form[f.key].trim()])
    );
    const message = validateForm(config, form);
    if (message) return setError(message);
    setBusy(true);
    try {
      // an upload that is not asked for (e.g. payment screenshot with Cash) is not saved
      const shown = visibleUploads;
      await onSave(editId, { ...values, ...blankFiles(uploads), ...Object.fromEntries(shown.map((u) => [u.key, files[u.key]])) });
      reset();
    } catch (err) {
      setError(err.message); // e.g. the API rejected the entry
    }
    setBusy(false);
  };

  const remove = async (id) => {
    try {
      await onRemove(id);
    } catch (err) {
      setError(err.message);
    }
  };

  const startEdit = (entry) => {
    setEditId(entry.id);
    setForm(Object.fromEntries(config.fields.map((f) => [f.key, editValue(f, entry[f.key])])));
    setFiles(Object.fromEntries(uploads.map((u) => [u.key, u.multiple ? toArray(entry[u.key]) : entry[u.key] ?? null])));
    setError('');
  };

  const titleKeys = config.titleKeys || ['provider', 'number'];
  const present = (entry, key) => entry[key] !== undefined && entry[key] !== '';
  // The purchase date: the first date field that is not a due / valid-till date (falls back to the day it was saved).
  // Bills have no purchase date: they show the billing month, or else the due / valid-till date.
  const dateField =
    config.fields.find((f) => ['date', 'datetime-local'].includes(f.type) && f.key !== 'expiry' && !f.optional) ||
    config.fields.find((f) => f.type === 'month') ||
    config.fields.find((f) => f.key === 'expiry' && !f.optional);

  // Grid columns follow the form: the main field, the date, the quantity (if any), the payment mode and the amount, each
  // headed with that field's own label. A form can list its own `columns` (field keys) instead, e.g. From / To for trips.
  const qtyKey = ['quantity', 'passengers'].find((k) => fieldOf[k]);
  const baseKeys = config.columns || [titleKeys[0] || config.fields[0].key, dateField ? dateField.key : '_saved', qtyKey, 'payment', 'mode', 'amount'];
  // The vendor (a "Shop ..." / "... Vendor" field) is shown in every grid, right after the main column.
  const vendorKey = config.fields.find((f) => f.type === 'text' && /^Shop\b|Vendor/.test(f.label))?.key;
  const withVendor = vendorKey && !baseKeys.includes(vendorKey) ? [baseKeys[0], vendorKey, ...baseKeys.slice(1)] : baseKeys;
  const columnKeys = withVendor.filter((k) => k === '_saved' || fieldOf[k]);
  const baseColumns = columnKeys.map((key) => ({ key, field: fieldOf[key], label: key === '_saved' ? 'Date' : stripUnit(fieldOf[key].label) }));
  const cell = (it, { key, field }) => {
    if (key === '_saved') return new Date(it.date).toLocaleDateString();
    if (!present(it, key)) return '—';
    if (['date', 'datetime-local'].includes(field.type)) return parseDate(it[key]).toLocaleDateString(); // date only, no time
    if (key === 'quantity' && present(it, 'unit')) return `${it.quantity} ${it.unit}`;
    return formatValue(field, it[key]);
  };
  // What each column sorts by (a real number or date, not the text) and what the search looks at (the text shown).
  const sortValue = (it, { key, field }) => {
    if (key === '_saved') return new Date(it.date).getTime();
    if (!present(it, key)) return null;
    if (field.type === 'number') return Number(it[key]);
    if (['date', 'datetime-local'].includes(field.type)) return parseDate(it[key]).getTime();
    if (field.type === 'month') return parseDate(`${it[key]}-01`).getTime();
    return String(it[key]);
  };
  const columns = useMemo(() => baseColumns.map((c) => ({ ...c, value: (it) => sortValue(it, c), text: (it) => cell(it, c) })), [config]); // eslint-disable-line react-hooks/exhaustive-deps
  const grid = useGrid(items, columns);
  const shareText = (it) => [title, ...columns.map((c) => `${c.label}: ${cell(it, c)}`)].join('\n');

  // The grid as table rows for Excel: the same columns and rows, amounts as numbers, and a total row.
  const excelRows = () => {
    const numeric = (it, c) => (c.field?.type === 'number' && present(it, c.key) && !(c.key === 'quantity' && present(it, 'unit')) ? Number(it[c.key]) : cell(it, c));
    const rows = [columns.map((c) => c.label), ...grid.all.map((it) => columns.map((c) => numeric(it, c)))]; // what the search and sort show, every page
    const amountAt = columns.findIndex((c) => c.key === 'amount');
    if (amountAt >= 0) rows.push(columns.map((c, i) => (i === 0 ? 'Total' : i === amountAt ? grid.all.reduce((t, it) => t + (Number(it.amount) || 0), 0) : '')));
    return rows;
  };

  const sums = config.sums || (fieldOf.amount ? ['amount'] : []);
  const totals = sums.map((key) => {
    const sum = items.reduce((t, it) => t + (Number(it[key]) || 0), 0);
    return `${key === 'amount' ? config.totalLabel || 'Total' : stripUnit(fieldOf[key].label)}: ${formatValue(fieldOf[key], sum)}`;
  });

  return (
    <>
      <div className="page-head"><h3>{title}</h3></div>
      <form className="form-card" ref={formRef} autoComplete="off" onSubmit={submit} noValidate>
        <div className="field-grid">
          {config.fields.map((f) => (
            <label className={`field${f.type === 'datetime-local' ? ' wide' : ''}`} key={f.key}>
              <span>{f.label}</span>
              <FieldInput field={f} value={form[f.key]} onChange={(e) => setForm({ ...form, [f.key]: cleanField(f, e.target.value) })} />
            </label>
          ))}
        </div>
        {visibleUploads.map((u) => (
          <UploadField
            key={u.key}
            label={u.label}
            multiple={u.multiple}
            value={files[u.key]}
            onChange={(value) => setFiles({ ...files, [u.key]: value })}
            onError={setError}
          />
        ))}
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button className="btn" disabled={!complete || busy}>
            {busy ? 'Saving…' : editId ? 'Update' : config.submitLabel || 'Submit'}
          </button>
          <button type="button" className="btn ghost" onClick={reset}>Reset</button>
        </div>
      </form>

      {totals.length > 0 && items.length > 0 && (
        <p className="total">{totals.map((t, i) => <span key={i}>{i > 0 && ' · '}<b>{t}</b></span>)}</p>
      )}

      {items.length === 0 ? (
        <p className="muted empty">No entries yet.</p>
      ) : (
        <>
        <GridSearch grid={grid} />
        <ExcelTools title={title} rows={excelRows()} />
        <div className="ledger-wrap">
          <table className="ledger records">
            <thead>
              <tr>
                {columns.map((c) => <SortTh key={c.key} grid={grid} col={c} className={c.field?.type === 'number' && !c.field.plain ? 'num' : undefined} />)}
                <th />
              </tr>
            </thead>
            <tbody>
              {grid.rows.map((it) => {
                const images = uploads.flatMap((u) => toArray(it[u.key]));
                const image = images[0];
                return (
                  <tr key={it.id}>
                    {columns.map((c, i) => (
                      <td key={c.key} className={c.field?.type === 'number' && !c.field.plain ? 'num' : undefined}>
                        {i === 0 || c.key === 'amount' ? <b>{cell(it, c)}</b> : cell(it, c)}
                      </td>
                    ))}
                    <td className="acts">
                      {image && it.mode !== 'Cash' && <button className="x view" aria-label="View" title="View screenshot" onClick={() => setViewing({ images, title: `${title}: ${cell(it, columns[0])}`, text: shareText(it) })}>👁️ View</button>}
                      <button className="x" aria-label="Share on WhatsApp or Instagram" title="Share" onClick={() => shareEntry(shareText(it), title, images)}>📤</button>
                      <button className="x" aria-label="Edit" onClick={() => startEdit(it)}>✏️</button>
                      <button className="x" aria-label="Delete" onClick={() => window.confirm('Delete this entry?') && remove(it.id)}>🗑️</button>
                    </td>
                  </tr>
                );
              })}
              {grid.total === 0 && <tr><td colSpan={columns.length + 1} className="muted no-match">No entries match “{grid.query}”.</td></tr>}
            </tbody>
          </table>
        </div>
        <Pager grid={grid} />
        </>
      )}
      {viewing && <ViewModal {...viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
