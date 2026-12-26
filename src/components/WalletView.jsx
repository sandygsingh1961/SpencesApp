import { capWords } from '../utils/capitalize.js';
import { useMemo, useRef, useState } from 'react';
import Chips from './Chips.jsx';
import { numberProblem } from '../utils/validate.js';
import ExcelTools from './ExcelTools.jsx';
import { GridSearch, Pager, SortTh } from './GridTools.jsx';
import useGrid from '../hooks/useGrid.js';
import useRecords from '../hooks/useRecords.js';
import { ACCOUNTS, buildLedger } from '../api/wallet.js';

const ACCOUNT_MODES = ['UPI', 'NetBanking', 'Cheque', 'Card', 'Other']; // how an Account entry was made (Cash has none)
const money = (n) => `${n < 0 ? '−' : ''}₹${Math.abs(n).toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
const KINDS = [{ id: 'all', name: 'All', icon: '📒' }, { id: 'credit', name: 'Credit', icon: '▲' }, { id: 'debit', name: 'Debit', icon: '▼' }];
const FILTERS = [{ id: 'all', name: 'All', icon: '📒' }, { id: 'bank', name: 'Account', icon: '🏦' }, { id: 'cash', name: 'Cash', icon: '💵' }];

// Account balance and cash balance, a form to add money, and the ledger: balance before, the amount, balance now,
// and where each amount was spent.
export default function WalletView({ menu }) {
  const { items, loading, error, reload, save, remove } = useRecords('wallet:ledger');
  const [filter, setFilter] = useState('all');
  const [kindFilter, setKindFilter] = useState('all');
  const [form, setForm] = useState({ kind: 'credit', account: 'bank', mode: '', amount: '', note: '' });
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const { rows, balance } = useMemo(() => buildLedger(items), [items]);
  // Total credited and debited for each account, shown on its balance card.
  const totals = useMemo(() => {
    const t = { bank: { credit: 0, debit: 0 }, cash: { credit: 0, debit: 0 } };
    items.forEach((e) => { if (t[e.account]) t[e.account][e.kind] += Number(e.amount) || 0; });
    return t;
  }, [items]);
  const byChips = useMemo(() => rows.filter((r) => (filter === 'all' || r.account === filter) && (kindFilter === 'all' || r.kind === kindFilter)), [rows, filter, kindFilter]);
  const whenOf = (r) => new Date(r.date).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const whereOf = (r) => `${r.kind === 'credit' ? 'Credit' : r.source || ''} ${r.note && r.note !== r.source ? r.note : ''} ${r.mode || ''}`.trim();
  const columns = useMemo(() => [
    { key: 'date', label: 'Date & time', value: (r) => new Date(r.date).getTime(), text: whenOf },
    { key: 'where', label: 'Where', value: (r) => whereOf(r), text: whereOf },
    { key: 'from', label: 'From', value: (r) => ACCOUNTS[r.account], text: (r) => ACCOUNTS[r.account] },
    { key: 'before', label: 'Previous', value: (r) => r.before, text: (r) => money(r.before) },
    { key: 'change', label: 'Amount', value: (r) => r.change, text: (r) => `${r.kind} ${money(Math.abs(r.change))}` },
    { key: 'after', label: 'Balance now', value: (r) => r.after, text: (r) => money(r.after) },
  ], []);
  const grid = useGrid(byChips, columns);
  const shown = grid.all; // the chips, the search and the sort applied; every page

  // The Credit / Debit buttons on a balance card pick the entry type and the account, then jump to the form.
  const formRef = useRef(null);
  const start = (kind, account) => {
    setForm((f) => ({ ...f, kind, account, mode: '' }));
    setMessage('');
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    formRef.current?.querySelector('input[type=number]')?.focus({ preventScroll: true });
  };

  const add = async (e) => {
    e.preventDefault();
    const amount = Number(form.amount);
    const problem = numberProblem({ label: 'Amount' }, form.amount);
    if (problem) return setMessage(problem);
    setBusy(true);
    try {
      const note = form.note.trim();
      await save(null, form.kind === 'credit'
        ? { kind: 'credit', account: form.account, amount, ...(form.mode && { mode: form.mode }), note: note || 'Money added' }
        : { kind: 'debit', account: form.account, amount, ...(form.mode && { mode: form.mode }), source: 'Manual debit', note: note || 'Money spent' });
      setForm({ ...form, amount: '', note: '' });
      setMessage('');
    } catch (err) {
      setMessage(err.message);
    }
    setBusy(false);
  };

  if (loading) return <div className="loading"><i />Loading…</div>;
  if (error) {
    return (
      <div className="center">
        <p className="error">{error.message}</p>
        <button className="btn" onClick={reload}>Try again</button>
      </div>
    );
  }

  return (
    <>
      <div className="page-head"><h3>{menu.icon} {menu.name}</h3></div>

      <div className="balances">
        {[['bank', '🏦'], ['cash', '💵']].map(([id, icon]) => (
          <div className={`balance-card${balance[id] < 0 ? ' neg' : ''}`} key={id}>
            <small>{icon} {ACCOUNTS[id]} balance</small>
            <b>{money(balance[id])}</b>
            <small className="cd"><span className="in">▲ Credit {money(totals[id].credit)}</span> · <span className="out">▼ Debit {money(totals[id].debit)}</span></small>
            <div className="card-actions">
              <button type="button" className="credit" onClick={() => start('credit', id)}>＋ Credit</button>
              <button type="button" className="debit" onClick={() => start('debit', id)}>－ Debit</button>
            </div>
          </div>
        ))}
      </div>

      <form className={`form-card wallet-form ${form.kind}`} ref={formRef} onSubmit={add} noValidate>
        <h4 className="form-title">{form.kind === 'credit' ? '▲ Credit' : '▼ Debit'} · {ACCOUNTS[form.account]}</h4>
        <div className="field-grid">
          <div className="field wide">
            <span>Entry</span>
            <div className="seg">
              {[['credit', '▲ Credit (money in)'], ['debit', '▼ Debit (money out)']].map(([id, name]) => (
                <button type="button" key={id} className={`${id}${form.kind === id ? ' on' : ''}`} onClick={() => setForm({ ...form, kind: id })}>{name}</button>
              ))}
            </div>
          </div>
          <label className="field">
            <span>{form.kind === 'credit' ? 'Add money to' : 'Take money from'}</span>
            <select className="input" value={form.account} onChange={(e) => setForm({ ...form, account: e.target.value, mode: '' })}>
              {Object.entries(ACCOUNTS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          {form.account === 'bank' && (
            <label className="field">
              <span>Mode (optional)</span>
              <select className="input" value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}>
                <option value="">Select</option>
                {ACCOUNT_MODES.map((m) => <option key={m}>{m}</option>)}
              </select>
            </label>
          )}
          <label className="field">
            <span>Amount (₹)</span>
            <input className="input" type="number" inputMode="decimal" min="0" step="any" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </label>
          <label className="field wide">
            <span>Note (optional)</span>
            <input className="input" maxLength={60} placeholder={form.kind === 'credit' ? 'e.g. Salary, ATM withdrawal' : 'e.g. Rent, ATM cash taken'} value={form.note} onChange={(e) => setForm({ ...form, note: capWords(e.target.value) })} />
          </label>
        </div>
        {message && <p className="error">{message}</p>}
        <div className="actions"><button className="btn" disabled={busy}>{busy ? 'Saving…' : form.kind === 'credit' ? 'Add credit' : 'Add debit'}</button></div>
      </form>

      <Chips items={FILTERS} value={filter} onChange={setFilter} />
      <Chips items={KINDS} value={kindFilter} onChange={setKindFilter} />

      {shown.length === 0 ? (
        <p className="muted empty">No transactions yet. Add a credit, then every purchase paid by Cash or UPI is deducted here.</p>
      ) : (
        <>
        <GridSearch grid={grid} />
        <ExcelTools
          title="Wallet"
          rows={[
            ['Date', 'Type', 'Where', 'Account', 'Mode', 'Note', 'Previous', 'Amount', 'Balance now'],
            ...shown.map((r) => [new Date(r.date).toLocaleString(), r.kind === 'credit' ? 'Credit' : 'Debit', r.kind === 'credit' ? 'Credit' : r.source || '', ACCOUNTS[r.account], r.mode || '', r.note || '', r.before, r.change, r.after]),
          ]}
        />
        <div className="ledger-wrap">
          <table className="ledger">
            <thead>
              <tr>{columns.map((c) => <SortTh key={c.key} grid={grid} col={c} />)}<th /></tr>
            </thead>
            <tbody>
              {grid.rows.map((r) => (
                <tr key={r.id}>
                  <td>{new Date(r.date).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</td>
                  <td>
                    <b>{r.kind === 'credit' ? 'Credit' : r.source}</b>
                    {r.note && r.note !== r.source && <small>{r.note}</small>}
                    {r.mode && <small>{r.mode}</small>}
                  </td>
                  <td>{ACCOUNTS[r.account]}</td>
                  <td>{money(r.before)}</td>
                  <td className={r.change < 0 ? 'out' : 'in'}>{r.change < 0 ? '−' : '+'}{money(Math.abs(r.change))}</td>
                  <td className={r.after < 0 ? 'out' : ''}><b>{money(r.after)}</b></td>
                  <td>
                    {(r.kind === 'credit' || !r.refId) && ( // credits and manual debits; purchase debits go when the purchase is deleted
                      <button className="x" aria-label="Delete" onClick={() => window.confirm('Delete this entry?') && remove(r.id)}>🗑️</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pager grid={grid} />
        </>
      )}
    </>
  );
}
