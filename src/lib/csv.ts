/** Escape a cell for RFC-4180 CSV and protect spreadsheet string formulas. */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let cell = String(value);
  if (typeof value === 'string' && /^[=+@\-\t\r]/.test(cell)) cell = "'" + cell;
  return /[",\r\n]/.test(cell) ? '"' + cell.replace(/"/g, '""') + '"' : cell;
}

/** Include a UTF-8 BOM for Excel and use RFC-4180 CRLF row separators. */
export function toCsv(rows: unknown[][]): string {
  return '\uFEFF' + rows.map(row => row.map(escapeCsvCell).join(',')).join('\r\n');
}
