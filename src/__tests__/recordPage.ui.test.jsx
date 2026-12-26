import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import RecordPage from '../components/RecordPage.jsx';
import { formOf } from './helpers.js';

const setup = (menu, section, props = {}) => {
  const onSave = vi.fn().mockResolvedValue({});
  const onRemove = vi.fn().mockResolvedValue({});
  const utils = render(<RecordPage title="Test" icon="🧪" config={formOf(menu, section)} items={[]} onSave={onSave} onRemove={onRemove} {...props} />);
  return { onSave, onRemove, ...utils };
};
// a box is found by the start of its label (labels may end with the unit, e.g. "Amount (₹)")
const box = (label) => {
  const span = screen.getAllByText((t, el) => el.tagName === 'SPAN' && el.closest('label') && t.trim().startsWith(label))[0];
  return span.closest('label').querySelector('input,select');
};
const type = (label, v) => fireEvent.change(box(label), { target: { value: v } });
const submit = () => fireEvent.submit(document.querySelector('form.form-card'));

function fillVegetable({ item = 'Tomato', shop = 'Mandi', qty = '2', amount = '80', mode = 'UPI' } = {}) {
  type('Item', item); type('Shop / Vendor', shop); type('Quantity', qty); type('Unit', 'kg'); type('Amount', amount);
  if (mode) type('Payment Mode', mode);
}

describe('Record form: Home > Kitchen > Vegetable', () => {
  it('the Submit button stays disabled until every required box is filled', () => {
    setup('home', 'vegetable');
    expect(screen.getByRole('button', { name: 'Submit' }).disabled).toBe(true);
    fillVegetable();
    expect(screen.getByRole('button', { name: 'Submit' }).disabled).toBe(false);
  });

  it('saves a valid entry with numbers as numbers', async () => {
    const { onSave } = setup('home', 'vegetable');
    fillVegetable();
    submit();
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const [id, data] = onSave.mock.calls[0];
    expect(id).toBeNull();
    expect(data).toMatchObject({ provider: 'Tomato', number: 'Mandi', quantity: 2, unit: 'kg', amount: 80, mode: 'UPI' });
  });

  it.each([['0'], ['00'], ['0.00'], ['-5'], ['05']])('does not save the amount "%s" and shows a message', async (amount) => {
    const { onSave } = setup('home', 'vegetable');
    fillVegetable({ amount });
    submit();
    expect(await screen.findByText(/^Amount/, { selector: '.error' })).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('does not save a quantity of 0 or 00', async () => {
    const { onSave } = setup('home', 'vegetable');
    for (const qty of ['0', '00']) {
      fillVegetable({ qty });
      submit();
      expect(await screen.findByText(/Quantity/, { selector: '.error' })).toBeTruthy();
    }
    expect(onSave).not.toHaveBeenCalled();
  });

  it('the number boxes block the keys - + e E', () => {
    setup('home', 'vegetable');
    const amount = box('Amount');
    for (const key of ['-', '+', 'e', 'E']) {
      const ev = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      amount.dispatchEvent(ev);
      expect(ev.defaultPrevented, `key ${key}`).toBe(true);
    }
    const digit = new KeyboardEvent('keydown', { key: '5', bubbles: true, cancelable: true });
    amount.dispatchEvent(digit);
    expect(digit.defaultPrevented).toBe(false);
  });

  it('Item: removes characters other than letters, digits, space, comma and slash as you type', () => {
    setup('home', 'vegetable');
    type('Item', 'Rice & <Dal>-1.5, 2/3');
    expect(box('Item').value).toBe('Rice  Dal15, 2/3');
  });

  it('Item and Shop boxes allow at most 15 characters and show the limit to the browser', () => {
    setup('home', 'vegetable');
    expect(box('Item').maxLength).toBe(15);
    expect(box('Shop / Vendor').maxLength).toBe(15);
    expect(box('Item').minLength).toBe(2);
  });

  it('Item of 1 character is refused', async () => {
    const { onSave } = setup('home', 'vegetable');
    fillVegetable({ item: 'A' });
    submit();
    expect(await screen.findByText(/at least 2 characters/)).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('Item in Hindi with vowel marks is accepted', async () => {
    const { onSave } = setup('home', 'vegetable');
    fillVegetable({ item: 'दाल मखनी' });
    submit();
    await waitFor(() => expect(onSave).toHaveBeenCalled());
  });

  it('shows the dropdown options and refuses to submit with Unit unselected', () => {
    setup('home', 'vegetable');
    expect(within(box('Unit')).getAllByRole('option').map((o) => o.textContent)).toEqual(['Select', 'kg', 'g', 'Litre', 'ml', 'Dozen', 'Pieces', 'Packet']);
    fillVegetable(); type('Unit', '');
    expect(screen.getByRole('button', { name: 'Submit' }).disabled).toBe(true);
  });

  it('Reset clears the form back to the start', () => {
    setup('home', 'vegetable');
    fillVegetable();
    fireEvent.click(screen.getByRole('button', { name: 'Reset' }));
    expect(box('Item').value).toBe('');
    expect(box('Amount').value).toBe('');
  });

  it('the date and time of a purchase starts at the current moment', () => {
    setup('home', 'vegetable');
    expect(box('Purchase Date').value).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
  });

  it('shows the API error message when saving fails and keeps what was typed', async () => {
    const { onSave } = setup('home', 'vegetable');
    onSave.mockRejectedValue(new Error('Server says no'));
    fillVegetable();
    submit();
    expect(await screen.findByText('Server says no')).toBeTruthy();
    expect(box('Item').value).toBe('Tomato');
  });

  it('does not save twice when Submit is pressed again while saving', async () => {
    let finish;
    const { onSave } = setup('home', 'vegetable');
    onSave.mockReturnValue(new Promise((r) => { finish = r; }));
    fillVegetable();
    submit(); submit(); submit();
    expect(onSave).toHaveBeenCalledTimes(1);
    finish({});
  });
});

describe('Uploads: payment screenshot and Cash', () => {
  const hasUpload = () => screen.queryByText(/Upload Details/i) !== null;
  const camera = () => screen.queryByText(/Camera/) !== null;

  it('Kitchen: no upload with Cash or with no mode; Camera and Gallery appear for UPI, card, NetBanking and Cheque', () => {
    setup('home', 'vegetable');
    expect(hasUpload()).toBe(false);
    for (const [mode, shown] of [['Cash', false], ['UPI', true], ['Credit Card', true], ['NetBanking', true], ['Cheque', true], ['Cash', false]]) {
      type('Payment Mode', mode);
      expect([mode, hasUpload(), camera(), screen.queryByText(/Gallery/) !== null]).toEqual([mode, shown, shown, shown]);
    }
  });

  it('after the browser puts back a dropdown value, the upload follows what is shown (leave the app and come back)', () => {
    setup('home', 'vegetable');
    type('Payment Mode', 'UPI');
    expect(hasUpload()).toBe(true);
    box('Payment Mode').value = 'Cash'; // the browser changed the dropdown without telling React
    window.dispatchEvent(new Event('pageshow'));
    return waitFor(() => expect(hasUpload()).toBe(false));
  });

  it('a form with several uploads hides all of them with Cash (Vehicle > Maintenance)', () => {
    setup('vehicle', 'maintenance');
    type('Payment Mode', 'UPI');
    expect(screen.queryByText(/Damage Photos/)).toBeTruthy();
    type('Payment Mode', 'Cash');
    expect(screen.queryByText(/Damage Photos/)).toBeNull();
    expect(screen.queryByText(/Upload Details/)).toBeNull();
  });

  it('a form without a payment mode keeps its upload (Vehicle > Accidental Damage)', () => {
    setup('vehicle', 'damage');
    expect(screen.queryByText(/Damage Images/)).toBeTruthy();
  });
});

describe('Other special rules', () => {
  it('Maid: Aadhaar takes digits only, at most 12, and needs exactly 12', async () => {
    const { onSave } = setup('home', 'maid');
    type('Name', 'Sita'); type('Contact No', '9876543210'); type('Month', '2026-12'); type('Salary / Charges', '6000'); type('Payment Status', 'Paid');
    type('Aadhaar No', 'ab12-34 5678 9012 345');
    expect(box('Aadhaar No').value).toBe('123456789012');
    type('Aadhaar No', '12345');
    submit();
    expect(await screen.findByText(/exactly 12 digits/)).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
    type('Aadhaar No', '123456789012');
    submit();
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][1].aadhaar).toBe('123456789012');
  });

  it('Maid: Aadhaar is optional', async () => {
    const { onSave } = setup('home', 'maid');
    type('Name', 'Sita'); type('Contact No', '9876543210'); type('Month', '2026-12'); type('Salary / Charges', '6000'); type('Payment Status', 'Paid');
    submit();
    await waitFor(() => expect(onSave).toHaveBeenCalled());
  });

  it('Accidental Damage: the claim cannot be more than the damage amount', async () => {
    const { onSave } = setup('vehicle', 'damage');
    type('Damage Amount', '1000'); type('Insurance Claim Amount', '2000');
    submit();
    expect(await screen.findByText(/cannot be more than the damage amount/)).toBeTruthy();
    expect(onSave).not.toHaveBeenCalled();
    type('Insurance Claim Amount', '0');
    submit();
    await waitFor(() => expect(onSave).toHaveBeenCalled());
  });
});

describe('The grid', () => {
  const rows = [{ id: 1, provider: 'Tomato', number: 'Mandi', buyDate: '2026-12-22T09:05', quantity: 2, unit: 'kg', amount: 80, mode: 'UPI', document: 'data:image/png;base64,xx', date: '2026-12-22T04:00:00Z' },
    { id: 2, provider: 'Onion', number: 'Haat', buyDate: '2026-12-21T10:00', quantity: 1, unit: 'kg', amount: 40.5, mode: 'Cash', document: 'data:image/png;base64,yy', date: '2026-12-21T04:00:00Z' }];

  it('shows Item, Shop / Vendor, date only (no time), Quantity, Mode and Amount, and a total', () => {
    setup('home', 'vegetable', { items: rows });
    const heads = screen.getAllByRole('columnheader').map((h) => h.textContent.replace(/[↕▲▼]/g, ''));
    expect(heads).toEqual(['Item', 'Shop / Vendor', 'Purchase Date', 'Quantity', 'Payment Mode', 'Amount', '']);
    const first = screen.getAllByRole('row')[1];
    expect(first.textContent).toContain('Tomato');
    expect(first.textContent).toContain('2 kg');
    expect(first.textContent).not.toMatch(/\d:\d\d/); // no time
    expect(screen.getByText(/Total: ₹120.5/)).toBeTruthy();
  });

  it('shows no picture in the grid; View appears for non-cash rows only', () => {
    setup('home', 'vegetable', { items: rows });
    expect(document.querySelector('table img')).toBeNull();
    expect(screen.getAllByRole('button', { name: 'View' })).toHaveLength(1);
  });

  it('View opens the screenshot with Share and Download', () => {
    setup('home', 'vegetable', { items: rows });
    fireEvent.click(screen.getByRole('button', { name: 'View' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(screen.getByText(/Share on WhatsApp/)).toBeTruthy();
    expect(screen.getByText(/Download/)).toBeTruthy();
  });

  it('the popup can always be closed: ✕ at the top, Close at the bottom, Escape, and tapping outside', () => {
    setup('home', 'vegetable', { items: rows });
    const reopen = () => fireEvent.click(screen.getByRole('button', { name: 'View' }));
    reopen(); fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[0]);
    expect(screen.queryByRole('dialog')).toBeNull();
    reopen(); fireEvent.click(screen.getByText('Close', { selector: '.viewer-foot .btn' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    reopen(); fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    reopen(); fireEvent.click(document.querySelector('.overlay'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('the page behind does not scroll while the popup is open, and scrolls again after', () => {
    setup('home', 'vegetable', { items: rows });
    fireEvent.click(screen.getByRole('button', { name: 'View' }));
    expect(document.body.style.overflow).toBe('hidden');
    fireEvent.click(screen.getAllByRole('button', { name: 'Close' })[0]);
    expect(document.body.style.overflow).not.toBe('hidden');
  });

  it('has an Excel button above the grid and no WhatsApp or Email button', () => {
    setup('home', 'vegetable', { items: rows });
    expect(screen.getByRole('button', { name: 'Download Excel' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Share Excel/i })).toBeNull();
  });

  it('Edit puts the entry back in the form and Update saves with its id', async () => {
    const { onSave } = setup('home', 'vegetable', { items: rows });
    fireEvent.click(screen.getAllByRole('button', { name: 'Edit' })[0]);
    expect(box('Item').value).toBe('Tomato');
    type('Amount', '95');
    fireEvent.click(screen.getByRole('button', { name: 'Update' }));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0]).toBe(1);
    expect(onSave.mock.calls[0][1].amount).toBe(95);
  });

  it('Delete asks first and calls onRemove only when confirmed', async () => {
    const { onRemove } = setup('home', 'vegetable', { items: rows });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    const del = screen.getAllByRole('button', { name: 'Delete' })[0];
    fireEvent.click(del);
    expect(onRemove).not.toHaveBeenCalled();
    fireEvent.click(del);
    await waitFor(() => expect(onRemove).toHaveBeenCalledWith(1));
    confirm.mockRestore();
  });

  it('shows the empty message when there are no entries', () => {
    setup('home', 'vegetable');
    expect(screen.getByText('No entries yet.')).toBeTruthy();
  });

  it('hides entries saved in an older format that miss a required field', () => {
    setup('home', 'vegetable', { items: [{ id: 9, provider: 'Old', date: '2026-01-01T00:00:00Z' }] });
    expect(screen.getByText('No entries yet.')).toBeTruthy();
  });
});
