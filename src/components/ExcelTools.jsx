import { downloadXlsx } from '../utils/xlsx.js';

// The Excel button above a grid. `rows` is the table (first row = headings), `title` names the file.
export default function ExcelTools({ title, rows }) {
  const clean = title.replace(/[^\p{L}\p{N}]+/gu, ' ').trim() || 'Expences';
  const name = `${clean} ${new Date().toISOString().slice(0, 10)}`;
  const sheet = clean.slice(0, 31) || 'Sheet1';

  return (
    <div className="grid-tools">
      <button type="button" className="tool" title="Download Excel" aria-label="Download Excel" onClick={() => downloadXlsx(name, sheet, rows)}>📥<span>Excel</span></button>
    </div>
  );
}
