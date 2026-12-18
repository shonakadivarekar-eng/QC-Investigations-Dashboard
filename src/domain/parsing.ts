import {
  CAPA_NUMBER_REGEX,
  EMPTY_TOKEN_SET,
  EXPECTED_COLUMNS,
} from './constants';
import type {
  ExpectedColumnKey,
  ParsedDateResult,
  RecordType,
} from '../types/qc';

const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const MS_PER_DAY = 86_400_000;
const EXCEL_EPOCH_UTC_MS = Date.UTC(1899, 11, 30);

/**
 * Rule: Encodes a SharePoint sharing URL into a Microsoft Graph shareId
 * using "u!" + unpadded base64url(SHARE_URL).
 */
export function encodeShareUrlToShareId(shareUrl: string): string {
  const bytes = new TextEncoder().encode(shareUrl);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const base64 = btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `u!${base64}`;
}

/**
 * Rule: Normalizes a raw cell value to string without inventing or altering meaning.
 * Preserves line breaks for text cells.
 */
export function cellToRawString(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return String(value);
}

/**
 * Rule: Normalizes header cell text by trimming, lowercasing, and collapsing internal spaces.
 */
export function normalizeHeaderText(header: unknown): string {
  return cellToRawString(header).trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Rule: Returns true when a raw value matches one of the allowed empty tokens:
 * "", "NA", "N/A", or "-" (case-insensitive after trim).
 */
export function isEmptyToken(raw: string): boolean {
  return EMPTY_TOKEN_SET.has(raw.trim().toLowerCase());
}

/**
 * Rule: Converts empty tokens to "Not recorded"; otherwise returns the raw text as entered.
 */
export function normalizeDisplayValue(raw: string): string {
  if (isEmptyToken(raw)) return 'Not recorded';
  return raw.trim();
}

/**
 * Rule: Finds the first row index in a sheet's used range that contains "PRODUCT NAME"
 * (case-insensitive, trimmed, collapsed spaces). Returns -1 if not found.
 */
export function findHeaderRowIndex(rows: unknown[][]): number {
  for (let r = 0; r < rows.length; r += 1) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    for (let c = 0; c < row.length; c += 1) {
      if (normalizeHeaderText(row[c]) === 'product name') {
        return r;
      }
    }
  }
  return -1;
}

/**
 * Rule: Maps expected workbook columns to column indices using normalized header text.
 * Records missing expected columns; ignores unknown extra columns.
 */
export function mapColumnsByHeader(
  headerRow: unknown[],
  recordType: RecordType,
): {
  columnMap: Partial<Record<ExpectedColumnKey, number>>;
  missingHeaders: string[];
} {
  const headerIndexMap = new Map<string, number>();
  for (let c = 0; c < headerRow.length; c += 1) {
    const normalized = normalizeHeaderText(headerRow[c]);
    if (normalized && !headerIndexMap.has(normalized)) {
      headerIndexMap.set(normalized, c);
    }
  }

  const columnMap: Partial<Record<ExpectedColumnKey, number>> = {};
  const missingHeaders: string[] = [];

  for (const col of EXPECTED_COLUMNS) {
    let matchedIndex: number | undefined;

    if (col.key === 'INVESTIGATION_NO') {
      const preferred =
        recordType === 'OOS'
          ? ['oos no', 'oos no.', 'oot no', 'oot no.']
          : ['oot no', 'oot no.', 'oos no', 'oos no.'];
      for (const variant of preferred) {
        if (headerIndexMap.has(variant)) {
          matchedIndex = headerIndexMap.get(variant);
          break;
        }
      }
      if (matchedIndex === undefined) {
        missingHeaders.push(recordType === 'OOS' ? 'OOS NO' : 'OOT NO');
      }
    } else {
      for (const variant of col.headerVariants) {
        if (headerIndexMap.has(variant)) {
          matchedIndex = headerIndexMap.get(variant);
          break;
        }
      }
      if (matchedIndex === undefined) {
        missingHeaders.push(col.label);
      }
    }

    if (matchedIndex !== undefined) {
      columnMap[col.key] = matchedIndex;
    }
  }

  return { columnMap, missingHeaders };
}

/**
 * Rule: Parses an Excel serial number using the 1899-12-30 UTC epoch (no timezone shift)
 * or an ISO date string (YYYY-MM-DD...). Empty tokens are marked missing; invalid non-empty
 * values are marked unparseable without guessing.
 */
export function parseExcelDate(value: unknown): ParsedDateResult {
  if (value === null || value === undefined) {
    return { date: null, isMissing: true, isUnparseable: false };
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value <= 0) {
      return { date: null, isMissing: false, isUnparseable: true };
    }
    const wholeDays = Math.floor(value);
    const utcMs = EXCEL_EPOCH_UTC_MS + wholeDays * MS_PER_DAY;
    const d = new Date(utcMs);
    if (Number.isNaN(d.getTime())) {
      return { date: null, isMissing: false, isUnparseable: true };
    }
    return { date: d, isMissing: false, isUnparseable: false };
  }

  const raw = cellToRawString(value).trim();
  if (isEmptyToken(raw)) {
    return { date: null, isMissing: true, isUnparseable: false };
  }

  // Numeric string Excel serial
  if (/^\d+(\.\d+)?$/.test(raw)) {
    const serial = Number(raw);
    if (Number.isFinite(serial) && serial > 0) {
      const utcMs = EXCEL_EPOCH_UTC_MS + Math.floor(serial) * MS_PER_DAY;
      const d = new Date(utcMs);
      if (!Number.isNaN(d.getTime())) {
        return { date: d, isMissing: false, isUnparseable: false };
      }
    }
  }

  // ISO date string: YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss...
  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T\s].*)?$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    const d = new Date(Date.UTC(year, month - 1, day));
    if (
      d.getUTCFullYear() === year &&
      d.getUTCMonth() === month - 1 &&
      d.getUTCDate() === day
    ) {
      return { date: d, isMissing: false, isUnparseable: false };
    }
    return { date: null, isMissing: false, isUnparseable: true };
  }

  return { date: null, isMissing: false, isUnparseable: true };
}

/**
 * Rule: Returns the current local calendar date as a UTC midnight Date object
 * for timezone-safe integer day comparisons against parsed Excel dates.
 */
export function getTodayUtcMidnight(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

/**
 * Rule: Computes exact whole calendar days between two UTC midnight dates (end - start).
 */
export function wholeDaysBetween(startUtc: Date, endUtc: Date): number {
  const startDay = Date.UTC(
    startUtc.getUTCFullYear(),
    startUtc.getUTCMonth(),
    startUtc.getUTCDate(),
  );
  const endDay = Date.UTC(
    endUtc.getUTCFullYear(),
    endUtc.getUTCMonth(),
    endUtc.getUTCDate(),
  );
  return Math.round((endDay - startDay) / MS_PER_DAY);
}

/**
 * Rule: Formats a UTC date as dd-MMM-yyyy without timezone shift.
 */
export function formatDateDDMMMYYYY(date: Date | null): string {
  if (!date) return 'Not recorded';
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const mmm = MONTHS_SHORT[date.getUTCMonth()];
  const yyyy = date.getUTCFullYear();
  return `${dd}-${mmm}-${yyyy}`;
}

/**
 * Rule: Formats a UTC date as YYYY-MM for month-range filtering.
 */
export function formatYearMonthUTC(date: Date): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${yyyy}-${mm}`;
}

/**
 * Rule: Formats a Date as local dd-MMM-yyyy HH:mm:ss for sync timestamps.
 */
export function formatTimestampDDMMMYYYYHHMMSS(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mmm = MONTHS_SHORT[date.getMonth()];
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${dd}-${mmm}-${yyyy} ${hh}:${min}:${ss}`;
}

/**
 * Rule: Formats a Date as local HH:mm:ss.
 */
export function formatTimeHHMMSS(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${min}:${ss}`;
}

/**
 * Rule: Formats a YYYY-MM string as MMM-yyyy (e.g. 2026-12 -> Dec-2026).
 */
export function formatYearMonthLabel(ym: string): string {
  const m = ym.match(/^(\d{4})-(\d{2})$/);
  if (!m) return ym;
  const monthIdx = Number(m[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return ym;
  return `${MONTHS_SHORT[monthIdx]}-${m[1]}`;
}

/**
 * Rule: Splits multi-value Batch/AR cells by whitespace while ignoring empty tokens.
 */
export function splitMultiValueTokens(raw: string): string[] {
  if (isEmptyToken(raw)) return [];
  return raw
    .trim()
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0 && !isEmptyToken(t));
}

/**
 * Rule: Extracts CAPA numbers matching regex E1-CAPA-\d{2}-\d{4} from text without duplicates.
 */
export function extractCapaNumbers(rawText: string): string[] {
  if (isEmptyToken(rawText)) return [];
  const matches = rawText.match(CAPA_NUMBER_REGEX);
  if (!matches) return [];
  return Array.from(new Set(matches));
}

/**
 * Rule: Extracts the 1-based starting Excel row number from a Graph usedRange address
 * (e.g., "OOS!A2:AG50" -> 2). Defaults to 1 if unavailable.
 */
export function parseUsedRangeStartRow(address?: string): number {
  if (!address) return 1;
  const match = address.match(/![A-Z]+(\d+)/i) || address.match(/^[A-Z]+(\d+)/i);
  if (!match) return 1;
  const row = Number(match[1]);
  return Number.isFinite(row) && row >= 1 ? row : 1;
}

/**
 * Rule: Returns true when every cell in a usedRange row is blank (null/undefined/empty whitespace).
 * Completely empty rows are skipped without error.
 */
export function isRowCompletelyEmpty(row: unknown[]): boolean {
  if (!Array.isArray(row) || row.length === 0) return true;
  return row.every((cell) => cellToRawString(cell).trim() === '');
}
