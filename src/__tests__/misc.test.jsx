import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import EditModal from '../components/EditModal.jsx';
import UploadField from '../components/UploadField.jsx';
import { ALLOWED_IMAGE_TYPES } from '../utils/image.js';
import { buildXlsx } from '../utils/xlsx.js';
import { buildTheme, partOfDay } from '../theme.js';
import { entryStatus, formatValue, isValidEntry, nowLocal } from '../utils/records.js';
import { ApiError, request } from '../api/http.js';

describe('EditModal: rename dialog', () => {
  const open = (props = {}) => {
    const onSave = vi.fn().mockResolvedValue();
    render(<EditModal title="Rename" initial={{ id: 'a', name: 'Car' }} existing={[{ id: 'a', name: 'Car' }, { id: 'b', name: 'Bike' }]} onSave={onSave} onClose={vi.fn()} {...props} />);
    return onSave;
  };
  const submit = () => fireEvent.submit(document.querySelector('form'));
  const type = (v) => fireEvent.change(screen.getByPlaceholderText('Name'), { target: { value: v } });

  it('limits the name to 30 characters', () => { open(); expect(screen.getByPlaceholderText('Name').maxLength).toBe(30); });
  it('refuses an empty name', () => { const s = open(); type('   '); submit(); expect(screen.getByText('Enter a name')).toBeTruthy(); expect(s).not.toHaveBeenCalled(); });
  it('refuses a name another item already has, in any letter case', () => { const s = open(); type('bike'); submit(); expect(screen.getByText('This name already exists')).toBeTruthy(); expect(s).not.toHaveBeenCalled(); });
  it('lets an item keep its own name and saves a trimmed new one', async () => {
    const s = open(); type('  Scooter '); submit();
    await waitFor(() => expect(s).toHaveBeenCalledWith({ name: 'Scooter' }));
  });
  it('shows the server message when saving fails', async () => {
    open({ onSave: vi.fn().mockRejectedValue(new Error('Name is required.')) }); type('X'); submit();
    expect(await screen.findByText('Name is required.')).toBeTruthy();
  });
});

describe('UploadField', () => {
  const file = (type, name = 'a') => new File(['x'], name, { type });
  const upload = (input, files) => fireEvent.change(input, { target: { files } });

  it('only JPEG and PNG are allowed', () => expect(ALLOWED_IMAGE_TYPES).toEqual(['image/jpeg', 'image/png']));

  it('has a Camera (back camera) button and a Gallery button', () => {
    render(<UploadField label="Upload Details" value={null} onChange={vi.fn()} onError={vi.fn()} />);
    const inputs = document.querySelectorAll('input[type=file]');
    expect(inputs).toHaveLength(2);
    expect(inputs[0].getAttribute('capture')).toBe('environment');
    expect(inputs[1].getAttribute('capture')).toBeNull();
    expect(screen.getByText(/Camera/)).toBeTruthy();
    expect(screen.getByText(/Gallery/)).toBeTruthy();
  });

  it.each([['image/gif'], ['application/pdf'], ['image/webp'], ['text/html']])('refuses a %s file with a message', (type) => {
    const onError = vi.fn(); const onChange = vi.fn();
    render(<UploadField label="x" value={null} onChange={onChange} onError={onError} />);
    upload(document.querySelectorAll('input[type=file]')[1], [file(type)]);
    expect(onError).toHaveBeenCalledWith('Only JPEG, JPG or PNG images are allowed');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('allows at most 2 pictures in a multiple field', async () => {
    const onError = vi.fn();
    render(<UploadField label="x" multiple value={['data:image/jpeg;base64,xx']} onChange={vi.fn()} onError={onError} />);
    upload(document.querySelectorAll('input[type=file]')[1], [file('image/png'), file('image/png')]);
    expect(onError).toHaveBeenCalledWith('You can add up to 2 images per entry');
  });

  it('removes a picture with the x button', () => {
    const onChange = vi.fn();
    render(<UploadField label="x" multiple value={['data:image/jpeg;base64,aa', 'data:image/jpeg;base64,bb']} onChange={onChange} onError={vi.fn()} />);
    fireEvent.click(screen.getAllByLabelText('Remove image')[0]);
    expect(onChange).toHaveBeenCalledWith(['data:image/jpeg;base64,bb']);
  });
});

describe('records helpers', () => {
  const config = { fields: [{ key: 'a', label: 'A', type: 'text' }, { key: 'b', label: 'B', type: 'number', optional: true }] };
  it('an entry missing a required field is not valid; a missing optional one is', () => {
    expect(isValidEntry(config, { a: 'x' })).toBe(true);
    expect(isValidEntry(config, { b: 1 })).toBe(false);
  });
  it('formats money, plain numbers, dates, date-times and months', () => {
    expect(formatValue({ type: 'number' }, 1234.5)).toBe('₹1,234.5');
    expect(formatValue({ type: 'number', plain: true, suffix: ' km' }, 12000)).toBe('12,000 km');
    expect(formatValue({ type: 'datetime-local' }, '2026-12-22')).toBe(new Date(2026, 11, 22).toLocaleDateString());
    expect(formatValue({ type: 'datetime-local' }, '2026-12-22T09:05')).toMatch(/2026/);
    expect(formatValue({ type: 'month' }, '2026-12')).toMatch(/2026/);
  });
  it('nowLocal is in the format a date-time box needs', () => expect(nowLocal()).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/));
  it('bills show Paid / Overdue / Due soon, other forms show valid / expired', () => {
    const bill = { fields: [{ key: 'payment' }] };
    const iso = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    expect(entryStatus(bill, { payment: 'Paid' })).toMatchObject({ text: 'Paid', className: 'ok' });
    expect(entryStatus(bill, { payment: 'Pending', expiry: iso(-3) }).className).toBe('bad');
    expect(entryStatus(bill, { payment: 'Pending', expiry: iso(3) }).className).toBe('warn');
    expect(entryStatus(bill, { payment: 'Pending' }).text).toBe('Payment pending');
    expect(entryStatus({ fields: [] }, { expiry: iso(-1) }).className).toBe('bad');
    expect(entryStatus({ fields: [] }, { expiry: iso(10) }).className).toBe('warn');
    expect(entryStatus({ fields: [] }, { expiry: iso(90) }).className).toBe('ok');
    expect(entryStatus({ fields: [] }, {})).toBeNull();
  });
});

describe('Excel file', () => {
  it('is a valid zip with the sheet, numbers as numbers and text escaped', async () => {
    const blob = buildXlsx('Home Vegetable', [['Item', 'Amount'], ['A & <B>', 80.5], ['Total', 80.5]]);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(String.fromCharCode(bytes[0], bytes[1])).toBe('PK');
    const text = new TextDecoder().decode(bytes);
    for (const part of ['xl/workbook.xml', 'xl/worksheets/sheet1.xml', '[Content_Types].xml']) expect(text).toContain(part);
    expect(text).toContain('<v>80.5</v>');
    expect(text).toContain('A &amp; &lt;B&gt;');
    expect(text).toContain('name="Home Vegetable"');
    expect(blob.type).toContain('spreadsheetml');
  });
});

describe('Theme', () => {
  it('morning, afternoon and night switch at 05:00, 12:00 and 18:00', () => {
    const at = (h) => partOfDay(new Date(2026, 11, 22, h, 0));
    expect([at(4), at(5), at(11), at(12), at(17), at(18), at(23)]).toEqual(['night', 'morning', 'morning', 'afternoon', 'afternoon', 'night', 'night']);
  });
  it('every day and part of day gives a complete theme', () => {
    const ids = new Set();
    for (let d = 0; d < 7; d++) for (const h of [8, 14, 22]) {
      const t = buildTheme(new Date(2026, 11, 20 + d, h));
      ids.add(t.id);
      for (const k of ['primary', 'accent', 'bg', 'surface', 'text', 'border']) expect(t[k], `${t.id}.${k}`).toBeTruthy();
    }
    expect(ids.size).toBe(21);
  });
});

describe('http request', () => {
  it('turns an API error into an ApiError with the best message, and 401 outside login logs out', async () => {
    const out = vi.fn(); window.addEventListener('auth:unauthorized', out);
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 400, statusText: 'Bad', json: async () => ({ title: 'T', errors: { amount: ['Amount must be zero or more.'] } }) });
    await expect(request('/api/records', { method: 'POST', body: {} })).rejects.toMatchObject({ status: 400, message: 'Amount must be zero or more.' });
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: false, status: 401, statusText: 'No', json: async () => null });
    await expect(request('/api/records')).rejects.toBeInstanceOf(ApiError);
    expect(out).toHaveBeenCalledTimes(1);
    await expect(request('/api/auth/login', { method: 'POST', body: {} })).rejects.toBeInstanceOf(ApiError);
    expect(out).toHaveBeenCalledTimes(1); // a wrong OTP is not a lost session
    window.removeEventListener('auth:unauthorized', out);
  });
  it('says so when the server cannot be reached and always sends the CSRF header on writes', async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError('x'));
    await expect(request('/api/records')).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/Cannot reach/) });
    globalThis.fetch = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    await request('/api/records/1', { method: 'DELETE' });
    expect(globalThis.fetch.mock.calls[0][1].headers['X-Requested-With']).toBe('XMLHttpRequest');
    expect(globalThis.fetch.mock.calls[0][1].credentials).toBe('same-origin');
  });
});

describe('dates are the same day in every time zone', () => {
  it('"2026-12-22" shows as 22 Dec and a bill due yesterday is overdue, whatever the time zone', () => {
    const d = (n) => { const x = new Date(); x.setDate(x.getDate() + n); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
    expect(formatValue({ type: 'date' }, '2026-12-22')).toBe(new Date(2026, 11, 22).toLocaleDateString());
    expect(formatValue({ type: 'month' }, '2026-12')).toBe(new Date(2026, 11, 1).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }));
    expect(entryStatus({ fields: [{ key: 'payment' }] }, { payment: 'Pending', expiry: d(-1) }).className).toBe('bad');
    expect(entryStatus({ fields: [{ key: 'payment' }] }, { payment: 'Pending', expiry: d(0) }).text).toBe('Due in 0 day(s)');
    expect(entryStatus({ fields: [] }, { expiry: d(-1) }).text).toBe('Expired 1 day(s) ago');
    expect(entryStatus({ fields: [] }, { expiry: d(5) }).text).toBe('Expires in 5 day(s)');
  });
});

import ExcelTools from '../components/ExcelTools.jsx';
describe('ExcelTools: the Excel button above a grid', () => {
  const rows = [['Item', 'Amount'], ['Tomato', 80], ['Total', 80]];

  it('has only the Excel button (no WhatsApp, Email or Share)', () => {
    render(<ExcelTools title="Home Vegetable" rows={rows} />);
    expect(screen.getByRole('button', { name: 'Download Excel' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /whatsapp|email|share/i })).toBeNull();
  });

  it('downloads the .xlsx file', () => {
    URL.createObjectURL = vi.fn(() => 'blob:x'); URL.revokeObjectURL = vi.fn();
    render(<ExcelTools title="Home Vegetable" rows={rows} />);
    fireEvent.click(screen.getByRole('button', { name: 'Download Excel' }));
    expect(URL.createObjectURL).toHaveBeenCalled();
  });
});
