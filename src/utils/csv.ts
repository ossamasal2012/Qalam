export interface ParsedCsv {
  headers: string[];
  rows: Record<string, string>[];
}

/**
 * RFC-4180 CSV parser supporting UTF-8 BOM, Arabic text, quoted fields, and escaped quotes.
 */
export function parseCsv(input: string): ParsedCsv {
  const cleaned = input.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) rows.push(row);

  if (rows.length === 0) return {headers: [], rows: []};

  const headers = rows[0].map((h, idx) => h || `column_${idx + 1}`);
  const dataRows = rows.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? '';
    });
    return obj;
  });

  return {headers, rows: dataRows};
}

export function resolveMergeTemplate(text: string, record: Record<string, string>): string {
  return text.replace(/«([^»]+)»|\{\{\s*([^}]+)\s*\}\}/g, (match, g1, g2) => {
    const key = String(g1 || g2 || '').trim();
    return Object.prototype.hasOwnProperty.call(record, key) ? record[key] : match;
  });
}

export function serializeToCsv(headers: string[], rows: Record<string, string>[]): string {
  const esc = (val: string) => {
    const s = String(val ?? '');
    if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const headerLine = headers.map(esc).join(',');
  const dataLines = rows.map((r) => headers.map((h) => esc(r[h] || '')).join(','));
  return '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
}
