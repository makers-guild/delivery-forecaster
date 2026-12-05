import { describe, expect, it } from 'vitest';
import { csvToHistory, parseCsv, parseDate } from './csv.js';

describe('parseCsv', () => {
  it('handles quotes, CRLF, header and trailing newline', () => {
    const r = parseCsv('id,"title, long",done\r\n1,"say ""hi""",01/03/2026\r\n2,x,\r\n');
    expect(r.columns).toEqual(['id', 'title, long', 'done']);
    expect(r.rows).toEqual([
      ['1', 'say "hi"', '01/03/2026'],
      ['2', 'x', ''],
    ]);
  });
  it('handles embedded newline in quotes and empty text', () => {
    expect(parseCsv('a\n"x\ny"').rows).toEqual([['x\ny']]);
    expect(parseCsv('')).toEqual({ columns: [], rows: [] });
  });
});

describe('parseDate', () => {
  it('parses each format strictly', () => {
    expect(parseDate('03/04/2026', 'DD/MM/YYYY')).toBe('2026-04-03');
    expect(parseDate('03/04/2026', 'MM/DD/YYYY')).toBe('2026-03-04');
    expect(parseDate('2026-04-03', 'YYYY-MM-DD')).toBe('2026-04-03');
    expect(parseDate('31/02/2026', 'DD/MM/YYYY')).toBeNull();
    expect(parseDate('13/01/2026', 'MM/DD/YYYY')).toBeNull();
    expect(parseDate('2026-4-3', 'YYYY-MM-DD')).toBeNull();
    expect(parseDate('hello', 'DD/MM/YYYY')).toBeNull();
  });
});

describe('csvToHistory (AC-4, AC-9)', () => {
  it('counts a 300-row DD/MM/YYYY CSV into known weeks', () => {
    // 30 weeks from Monday 2026-01-05, 10 items per week.
    const lines = ['id,closed'];
    let n = 0;
    for (let w = 0; w < 30; w++) {
      for (let k = 0; k < 10; k++) {
        const dt = new Date(Date.UTC(2026, 0, 5 + w * 7 + (k % 7)));
        const dd = String(dt.getUTCDate()).padStart(2, '0');
        const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
        lines.push(`${++n},${dd}/${mm}/${dt.getUTCFullYear()}`);
      }
    }
    const csv = parseCsv(lines.join('\r\n'));
    expect(csv.rows).toHaveLength(300);
    const r = csvToHistory(csv, 1, 'DD/MM/YYYY', '2027-01-01');
    expect(r.error).toBeNull();
    expect(r.skipped).toEqual([]);
    expect(r.history).toHaveLength(30);
    expect(r.history.every((w) => w.count === 10)).toBe(true);
    expect(r.history[0]!.start).toBe('2026-01-05');
  });
  it('skips empty and invalid rows with row numbers', () => {
    const csv = parseCsv('id,d\n1,05/01/2026\n2,\n3,99/01/2026\n4,06/01/2026');
    const r = csvToHistory(csv, 1, 'DD/MM/YYYY', '2027-01-01');
    expect(r.skipped.map((s) => [s.row, s.reason])).toEqual([
      [3, 'empty'],
      [4, 'invalid'],
    ]);
    expect(r.history).toEqual([{ start: '2026-01-05', count: 2 }]);
  });
  it('returns an error when no date is valid', () => {
    const r = csvToHistory(parseCsv('d\nx\n'), 0, 'YYYY-MM-DD', '2027-01-01');
    expect(r.history).toEqual([]);
    expect(r.error).toMatch(/no row has a readable date/i);
  });
});
