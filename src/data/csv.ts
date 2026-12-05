import { bucketDates } from '../engine/history.js';
import type { WeekCount } from '../engine/types.js';

export type DateFormat = 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY-MM-DD';
export const DATE_FORMATS: DateFormat[] = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'];
export const DEFAULT_DATE_FORMAT: DateFormat = 'DD/MM/YYYY';

export interface ParsedCsv {
  columns: string[];
  /** Data rows (header excluded). */
  rows: string[][];
  /** File line number (1-based, header = 1) of each data row; blank lines are counted. */
  lines?: number[];
}

/** Parse CSV text: quoted fields, escaped quotes, commas, CRLF/LF. First row is the header. */
export function parseCsv(text: string): ParsedCsv {
  const all: string[][] = [];
  let field = '';
  let row: string[] = [];
  let inQuotes = false;
  let any = false;
  let line = 1;
  let start: number | null = null;
  const starts: number[] = [];
  // eslint-disable-next-line no-irregular-whitespace
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text; //﻿/, '');
  const endRow = () => {
    row.push(field);
    field = '';
    all.push(row);
    starts.push(start ?? line);
    start = null;
    row = [];
    any = false;
  };
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!;
    if (start === null && c !== '\r' && c !== '\n') start = line;
    if (inQuotes && (c === '\n' || (c === '\r' && src[i + 1] !== '\n'))) line++;
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else inQuotes = false;
      } else field += c;
    } else if (c === '"') {
      inQuotes = true;
      any = true;
    } else if (c === ',') {
      row.push(field);
      field = '';
      any = true;
    } else if (c === '\r' || c === '\n') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      if (any || field !== '' || row.length > 0) endRow();
      line++;
    } else {
      field += c;
      any = true;
    }
  }
  if (any || field !== '' || row.length > 0) endRow();
  if (all.length === 0) return { columns: [], rows: [] };
  const [header, ...rows] = all;
  return { columns: header!.map((h) => h.trim()), rows, lines: starts.slice(1) };
}

/** Strictly parse a date in the given format to ISO YYYY-MM-DD, or null. */
export function parseDate(value: string, format: DateFormat): string | null {
  const v = value.trim();
  let y: number;
  let mo: number;
  let d: number;
  if (format === 'YYYY-MM-DD') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    if (!m) return null;
    y = +m[1]!;
    mo = +m[2]!;
    d = +m[3]!;
  } else {
    const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v);
    if (!m) return null;
    y = +m[3]!;
    if (format === 'DD/MM/YYYY') {
      d = +m[1]!;
      mo = +m[2]!;
    } else {
      mo = +m[1]!;
      d = +m[2]!;
    }
  }
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export interface SkippedRow {
  /** 1-based row number in the file, counting the header as row 1. */
  row: number;
  value: string;
  reason: 'empty' | 'invalid';
}

export interface CsvHistoryResult {
  history: WeekCount[];
  validCount: number;
  skipped: SkippedRow[];
  error: string | null;
}

/** Turn a CSV's date column into a weekly history. Each row is one completed item. */
export function csvToHistory(
  csv: ParsedCsv,
  column: number,
  format: DateFormat,
  today: string,
): CsvHistoryResult {
  const dates: string[] = [];
  const skipped: SkippedRow[] = [];
  csv.rows.forEach((r, i) => {
    const raw = r[column] ?? '';
    if (raw.trim() === '') {
      skipped.push({ row: csv.lines?.[i] ?? i + 2, value: raw, reason: 'empty' });
      return;
    }
    const iso = parseDate(raw, format);
    if (iso === null) skipped.push({ row: csv.lines?.[i] ?? i + 2, value: raw, reason: 'invalid' });
    else dates.push(iso);
  });
  if (dates.length === 0) {
    return {
      history: [],
      validCount: 0,
      skipped,
      error: `No row has a readable date in the chosen column using ${format}, so there is no forecast. Check the column and date format.`,
    };
  }
  return { history: bucketDates(dates, today), validCount: dates.length, skipped, error: null };
}
