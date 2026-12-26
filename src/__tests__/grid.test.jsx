import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { pageCount, paginate, searchRows, sortRows } from '../utils/grid.js';
import RecordPage from '../components/RecordPage.jsx';
import { formOf } from './helpers.js';

const col = (key, get, text = (r) => String(get(r) ?? '')) => ({ key, label: key, value: get, text });

describe('searchRows', () => {
  const cols = [col('name', (r) => r.name), col('amount', (r) => r.amount, (r) => `₹${r.amount}`)];
  const rows = [{ name: 'Tomato', amount: 80 }, { name: 'Onion', amount: 40 }, { name: 'Tomato sauce', amount: 120 }];
  it('an empty search keeps every row', () => expect(searchRows(rows, cols, '')).toBe(rows));
  it('is not case sensitive and matches part of a word', () => expect(searchRows(rows, cols, 'TOM').map((r) => r.name)).toEqual(['Tomato', 'Tomato sauce']));
  it('every word typed must match (in any column)', () => {
    expect(searchRows(rows, cols, 'tomato 120').map((r) => r.amount)).toEqual([120]);
    expect(searchRows(rows, cols, 'tomato onion')).toEqual([]);
  });
  it('searches the text shown, such as the rupee sign', () => expect(searchRows(rows, cols, '₹40').map((r) => r.name)).toEqual(['Onion']));
  it('ignores extra spaces and finds nothing for text that is not there', () => {
    expect(searchRows(rows, cols, '   onion  ')).toHaveLength(1);
    expect(searchRows(rows, cols, 'zzz')).toEqual([]);
  });
  it('words cannot match across two columns by accident', () => expect(searchRows(rows, cols, 'tomato80')).toEqual([]));
});

describe('sortRows', () => {
  const rows = [{ id: 1, n: 10, t: 'b item 10' }, { id: 2, n: 2, t: 'a item 2' }, { id: 3, n: null, t: 'B item 9' }, { id: 4, n: 33, t: '' }];
  const num = col('n', (r) => r.n), txt = col('t', (r) => r.t);
  it('numbers sort by value, not as text (2 before 10)', () => expect(sortRows(rows, num, 'asc').map((r) => r.id)).toEqual([2, 1, 4, 3]));
  it('descending reverses, but empty values stay last', () => expect(sortRows(rows, num, 'desc').map((r) => r.id)).toEqual([4, 1, 2, 3]));
  it('text sorts A-Z ignoring letter case, with numbers in natural order', () => expect(sortRows(rows, txt, 'asc').map((r) => r.id)).toEqual([2, 3, 1, 4]));
  it('equal values keep their order, and no column keeps the original order', () => {
    const same = [{ id: 1, n: 5 }, { id: 2, n: 5 }, { id: 3, n: 1 }];
    expect(sortRows(same, num, 'asc').map((r) => r.id)).toEqual([3, 1, 2]);
    expect(sortRows(same, num, 'desc').map((r) => r.id)).toEqual([1, 2, 3]);
    expect(sortRows(same, undefined)).toBe(same);
  });
  it('does not change the list it was given', () => {
    const copy = [...rows]; sortRows(rows, num, 'asc'); expect(rows).toEqual(copy);
  });
});

describe('paginate', () => {
  const rows = Array.from({ length: 25 }, (_, i) => i + 1);
  it('cuts pages and says what is shown', () => {
    expect(paginate(rows, 1, 10)).toMatchObject({ rows: rows.slice(0, 10), page: 1, pages: 3, from: 1, to: 10, total: 25 });
    expect(paginate(rows, 3, 10)).toMatchObject({ rows: [21, 22, 23, 24, 25], from: 21, to: 25 });
  });
  it('a page number outside the range is brought back inside', () => {
    expect(paginate(rows, 99, 10).page).toBe(3);
    expect(paginate(rows, 0, 10).page).toBe(1);
    expect(paginate(rows, -4, 10).page).toBe(1);
  });
  it('nothing to show is page 1 of 1 with 0 rows', () => {
    expect(paginate([], 1, 10)).toMatchObject({ rows: [], page: 1, pages: 1, from: 0, to: 0, total: 0 });
    expect(pageCount(0, 10)).toBe(1);
    expect(pageCount(10, 10)).toBe(1);
    expect(pageCount(11, 10)).toBe(2);
  });
});

describe('the grid on screen', () => {
  const entry = (i, over = {}) => ({ id: i, provider: `Item ${String(i).padStart(2, '0')}`, number: i % 2 ? 'Mandi' : 'Haat', buyDate: `2026-12-${String(i).padStart(2, '0')}T09:00`, quantity: i, unit: 'kg', amount: i * 10, mode: i % 3 ? 'UPI' : 'Cash', date: `2026-12-${String(i).padStart(2, '0')}T04:00:00Z`, ...over });
  const items = Array.from({ length: 25 }, (_, i) => entry(i + 1));
  const open = (rows = items) => render(<RecordPage title="Vegetable" icon="🥦" config={formOf('home', 'vegetable')} items={rows} onSave={vi.fn()} onRemove={vi.fn()} />);
  const names = () => [...document.querySelectorAll('table.records tbody tr')].map((r) => r.cells[0]?.textContent).filter((t) => /^Item/.test(t));
  const head = (label) => screen.getAllByRole('columnheader').find((h) => h.textContent.startsWith(label));
  const sortBy = (label) => fireEvent.click(within(head(label)).getByRole('button'));
  const search = (v) => fireEvent.change(screen.getByLabelText('Search'), { target: { value: v } });

  it('shows 10 rows a page with "Showing 1–10 of 25" and the page numbers', () => {
    open();
    expect(names()).toHaveLength(10);
    expect(screen.getByText('Showing 1–10 of 25')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Previous page' }).disabled).toBe(true);
    expect(screen.getByRole('button', { name: '3' })).toBeTruthy();
  });

  it('Next, Previous and a page number move between pages', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(screen.getByText('Showing 11–20 of 25')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '3' }));
    expect(names()).toHaveLength(5);
    expect(screen.getByRole('button', { name: 'Next page' }).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Previous page' }));
    expect(screen.getByText('Showing 11–20 of 25')).toBeTruthy();
  });

  it('rows per page can be 25 and then everything is on one page, with no page buttons', () => {
    open();
    fireEvent.change(screen.getByLabelText('Rows per page'), { target: { value: '25' } });
    expect(names()).toHaveLength(25);
    expect(screen.queryByRole('navigation', { name: 'Pages' })).toBeNull();
  });

  it('search finds a row on any page, and goes back to page 1', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    fireEvent.click(screen.getByRole('button', { name: '3' }));
    search('item 25');                       // Item 25 is on page 3
    expect(names()).toEqual(['Item 25']);
    expect(screen.getByText('Showing 1–1 of 1')).toBeTruthy();
  });

  it('search matches any column and shows a message when nothing matches', () => {
    open();
    search('haat');
    expect(screen.getByText('Showing 1–10 of 12')).toBeTruthy();
    search('nothing like this');
    expect(screen.getByText(/No entries match/)).toBeTruthy();
    expect(screen.queryByText(/Showing/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByText('Showing 1–10 of 25')).toBeTruthy();
  });

  it('tapping Amount sorts small to large, then large to small, then back to the original order', () => {
    open();
    const first = () => names()[0];
    expect(first()).toBe('Item 01');
    sortBy('Amount');
    expect(head('Amount').getAttribute('aria-sort')).toBe('ascending');
    expect(first()).toBe('Item 01');
    sortBy('Amount');
    expect(head('Amount').getAttribute('aria-sort')).toBe('descending');
    expect(first()).toBe('Item 25');
    sortBy('Amount');
    expect(head('Amount').getAttribute('aria-sort')).toBe('none');
  });

  it('sorting works across all pages, not only the page on screen', () => {
    open();
    sortBy('Item'); sortBy('Item'); // Z-A
    expect(names()[0]).toBe('Item 25');
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    expect(names()[0]).toBe('Item 15');
  });

  it('sorts dates by date and amounts by number (9 before 10)', () => {
    open([entry(1, { amount: 9 }), entry(2, { amount: 10 }), entry(3, { amount: 100 })]);
    sortBy('Amount'); sortBy('Amount');
    expect(names()).toEqual(['Item 03', 'Item 02', 'Item 01']);
    sortBy('Purchase Date');
    expect(names()).toEqual(['Item 01', 'Item 02', 'Item 03']);
  });

  it('changing the sort or the search goes back to page 1', () => {
    open();
    fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
    sortBy('Amount');
    expect(screen.getByText(/Showing 1–10/)).toBeTruthy();
  });

  it('the Excel file follows the search and the sort, on every page', () => {
    URL.createObjectURL = vi.fn(() => 'blob:x'); URL.revokeObjectURL = vi.fn();
    open();
    search('haat'); sortBy('Amount'); sortBy('Amount');
    let blob; URL.createObjectURL = vi.fn((b) => { blob = b; return 'blob:x'; });
    fireEvent.click(screen.getByRole('button', { name: 'Download Excel' }));
    return blob.arrayBuffer().then((buf) => {
      const text = new TextDecoder().decode(new Uint8Array(buf));
      expect(text).toContain('Item 24');        // on page 2, but in the search result
      expect(text).not.toContain('Item 25');    // not a "Haat" row
      expect((text.match(/<row /g) || []).length).toBe(1 + 12 + 1); // heading + 12 found + total
    });
  });

  it('has no search or pager when there are no entries', () => {
    open([]);
    expect(screen.queryByLabelText('Search')).toBeNull();
  });
});
