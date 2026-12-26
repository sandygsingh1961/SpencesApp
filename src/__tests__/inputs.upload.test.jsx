import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../utils/image.js', () => ({
  ALLOWED_IMAGE_TYPES: ['image/jpeg', 'image/png'],
  resizeImage: vi.fn(async (f) => `data:image/jpeg;base64,${f.name}`),
}));

import UploadField from '../components/UploadField.jsx';
import RecordPage from '../components/RecordPage.jsx';
import { formOf } from './helpers.js';

const file = (name) => new File(['x'], name, { type: 'image/png' });
const pick = (input, files) => fireEvent.change(input, { target: { files } });

function Harness({ onError }) {
  const [value, setValue] = useState([]);
  return (
    <>
      <UploadField label="Upload Details" multiple value={value} onChange={setValue} onError={onError} />
      <output data-testid="count">{value.length}</output>
    </>
  );
}
const inputs = () => document.querySelectorAll('input[type=file]'); // [0] Camera, [1] Gallery
const count = () => Number(screen.getByTestId('count').textContent);

describe('Upload Details: 2 pictures from Camera or Gallery', () => {
  it('Camera, Camera -> 2 pictures, a third is refused', async () => {
    const onError = vi.fn();
    render(<Harness onError={onError} />);
    pick(inputs()[0], [file('c1')]);
    await waitFor(() => expect(count()).toBe(1));
    pick(inputs()[0], [file('c2')]);
    await waitFor(() => expect(count()).toBe(2));
    pick(inputs()[0], [file('c3')]);
    await waitFor(() => expect(onError).toHaveBeenLastCalledWith('You can add up to 2 images per entry'));
    expect(count()).toBe(2);
  });

  it('Gallery picks 2 at once; choosing 3 keeps only the first 2 and says so', async () => {
    const onError = vi.fn();
    render(<Harness onError={onError} />);
    pick(inputs()[1], [file('g1'), file('g2'), file('g3')]);
    await waitFor(() => expect(count()).toBe(2));
    expect(onError).toHaveBeenCalledWith('You can add up to 2 images per entry');
  });

  it('one from the Camera and one from the Gallery makes 2', async () => {
    render(<Harness onError={vi.fn()} />);
    pick(inputs()[0], [file('c1')]);
    await waitFor(() => expect(count()).toBe(1));
    pick(inputs()[1], [file('g1')]);
    await waitFor(() => expect(count()).toBe(2));
  });

  it('removing a picture makes room for another', async () => {
    render(<Harness onError={vi.fn()} />);
    pick(inputs()[1], [file('g1'), file('g2')]);
    await waitFor(() => expect(count()).toBe(2));
    fireEvent.click(screen.getAllByLabelText('Remove image')[0]);
    await waitFor(() => expect(count()).toBe(1));
    pick(inputs()[0], [file('c1')]);
    await waitFor(() => expect(count()).toBe(2));
  });

  it('the Camera and Gallery buttons are still shown when 2 are chosen', async () => {
    render(<Harness onError={vi.fn()} />);
    pick(inputs()[1], [file('g1'), file('g2')]);
    await waitFor(() => expect(count()).toBe(2));
    expect(screen.getByText(/Camera/)).toBeTruthy();
    expect(screen.getByText(/Gallery/)).toBeTruthy();
  });

  it('in a real form the box is called Upload Details and offers Camera and Gallery for UPI', () => {
    render(<RecordPage title="T" icon="x" config={formOf('home', 'vegetable')} items={[]} onSave={vi.fn()} onRemove={vi.fn()} />);
    const mode = [...document.querySelectorAll('select')].find((s) => [...s.options].some((o) => o.value === 'UPI'));
    fireEvent.change(mode, { target: { value: 'UPI' } });
    expect(screen.getByText(/Upload Details/)).toBeTruthy();
    expect(screen.getByText(/up to 2/)).toBeTruthy();
    expect(screen.getByText(/Camera/)).toBeTruthy();
    expect(screen.getByText(/Gallery/)).toBeTruthy();
  });
});

describe('Text boxes: a capital letter at the start and after every space', () => {
  const setup = (menu, section) => render(<RecordPage title="T" icon="x" config={formOf(menu, section)} items={[]} onSave={vi.fn()} onRemove={vi.fn()} />);
  const box = (label) => screen.getAllByText((t, el) => el.tagName === 'SPAN' && el.closest('label') && t.trim().startsWith(label))[0].closest('label').querySelector('input');
  const type = (label, v) => fireEvent.change(box(label), { target: { value: v } });

  it('Item and Shop / Vendor', () => {
    setup('home', 'vegetable');
    type('Item', 'green chilli');
    type('Shop / Vendor', 'sharma general store');
    expect(box('Item').value).toBe('Green Chilli');
    expect(box('Shop / Vendor').value).toBe('Sharma General Store');
  });

  it('a number box is not changed', () => {
    setup('home', 'vegetable');
    type('Amount', '80');
    expect(box('Amount').value).toBe('80');
  });

  it('code boxes (Policy No) become all capitals', () => {
    setup('insurance', 'life');
    const label = [...document.querySelectorAll('label span')].find((s) => /Policy No/.test(s.textContent));
    expect(label).toBeTruthy();
    const input = label.closest('label').querySelector('input');
    fireEvent.change(input, { target: { value: 'ab-123x' } });
    expect(input.value).toBe('AB-123X');
  });
});
