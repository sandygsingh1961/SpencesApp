import { capWords } from '../utils/capitalize.js';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import UploadField from './UploadField.jsx';
import { ICONS } from '../data/shared.js';

// Add / rename dialog. `icons` shows the icon picker, `image` shows a picture upload.
export default function EditModal({ title, initial, existing = [], icons = false, image = false, onSave, onClose }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [icon, setIcon] = useState(initial?.icon ?? ICONS[0]);
  const [picture, setPicture] = useState(initial?.image ?? null);
  const [error, setError] = useState('');

  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const n = name.trim();
    if (!n) return setError('Enter a name');
    if (existing.some((m) => m.id !== initial?.id && m.name.toLowerCase() === n.toLowerCase())) {
      return setError('This name already exists');
    }
    setBusy(true);
    try {
      await onSave({ name: n, ...(icons && { icon }), ...(image && { image: picture }) });
    } catch (err) {
      setError(err.message); // e.g. the API rejected the change
      setBusy(false);
    }
  };

  return createPortal(
    <div className="overlay" onClick={onClose}>
      <form className="modal" onClick={(e) => e.stopPropagation()} onSubmit={submit} noValidate>
        <h3>{title}</h3>
        <input
          className="input"
          placeholder="Name"
          maxLength={30}
          autoCapitalize="words"
          value={name}
          onChange={(e) => { setName(capWords(e.target.value)); setError(''); }}
          autoFocus
        />
        {icons && (
          <div className="icons">
            {(ICONS.includes(icon) ? ICONS : [icon, ...ICONS]).map((i) => (
              <button type="button" key={i} className={i === icon ? 'sel' : ''} onClick={() => setIcon(i)}>{i}</button>
            ))}
          </div>
        )}
        {image && <UploadField label="Picture" value={picture} onChange={setPicture} onError={setError} maxSize={600} />}
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn" disabled={busy}>{busy ? 'Saving…' : initial ? 'Save' : 'Add'}</button>
        </div>
      </form>
    </div>,
    document.body,
  );
}
