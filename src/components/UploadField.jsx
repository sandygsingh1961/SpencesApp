import { ALLOWED_IMAGE_TYPES, resizeImage } from '../utils/image.js';

export const MAX_IMAGES = 2;

// One upload button (two buttons: back Camera and Gallery) with removable previews.
// `value` is a data URL, or an array of them when `multiple`.
export default function UploadField({ label, value, onChange, onError, multiple = false, maxSize = 800 }) {
  const images = multiple ? value || [] : value ? [value] : [];

  const pick = async (e) => {
    const files = [...e.target.files];
    e.target.value = '';
    if (!files.length) return;
    if (files.some((f) => !ALLOWED_IMAGE_TYPES.includes(f.type))) {
      return onError('Only JPEG, JPG or PNG images are allowed');
    }

    const room = multiple ? MAX_IMAGES - images.length : 1;
    onError(multiple && files.length > room ? `You can add up to ${MAX_IMAGES} images per entry` : '');
    try {
      const added = await Promise.all(files.slice(0, room).map((f) => resizeImage(f, maxSize)));
      onChange(multiple ? [...images, ...added] : added[0]);
    } catch (err) {
      onError(err.message);
    }
  };

  const remove = (index) => onChange(multiple ? images.filter((_, i) => i !== index) : null);

  return (
    <div className="field">
      <span>
        {label}
        {multiple && ` (up to ${MAX_IMAGES})`} (JPEG, JPG, PNG)
      </span>
      <div className="upload-row">
        {/* capture="environment" opens the back camera directly; the gallery input opens the photo picker */}
        <label className="upload">
          <input type="file" accept="image/*" capture="environment" onChange={pick} hidden />
          📷 Camera
        </label>
        <label className="upload">
          <input type="file" accept="image/*" multiple={multiple} onChange={pick} hidden />
          🖼️ Gallery
        </label>
      </div>
      {images.length > 0 && (
        <div className="gallery">
          {images.map((src, i) => (
            <div className="shot" key={i}>
              <img src={src} alt={`Upload ${i + 1}`} />
              <button type="button" aria-label="Remove image" onClick={() => remove(i)}>✕</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
