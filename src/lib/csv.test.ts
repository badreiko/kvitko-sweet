import { describe, it, expect } from 'vitest';
import { escapeCsvCell, toCsv } from './csv';

describe('CSV', () => {
  it('quotes commas, quotes, CR and LF', () => {
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell('a\nb')).toBe('"a\nb"');
    expect(escapeCsvCell('a\rb')).toBe('"a\rb"');
  });
  it.each(['=SUM(A1)', '+123', '-123', '@cmd', '\tcmd', '\rcmd'])('protects %j', value => {
    const protectedCell = "'" + value;
    expect(escapeCsvCell(value)).toBe(/[\r\n,"]/.test(value) ? '"' + protectedCell + '"' : protectedCell);
  });
  it('preserves numbers and empty cells', () => {
    expect(escapeCsvCell(-123)).toBe('-123');
    expect(escapeCsvCell(0)).toBe('0');
    expect(escapeCsvCell(1.25)).toBe('1.25');
    expect(escapeCsvCell(null)).toBe('');
    expect(escapeCsvCell(undefined)).toBe('');
  });
  it('exports a BOM and CRLF rows', () => {
    expect(toCsv([['Jméno', 'Cena'], ['Růže', 123]])).toBe('\uFEFFJméno,Cena\r\nRůže,123');
  });
});
