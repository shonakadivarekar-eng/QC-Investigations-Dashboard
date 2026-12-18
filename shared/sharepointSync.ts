import * as XLSX from 'xlsx';

export const REFRESH_INTERVAL_MS = 30 * 1000; // 30 seconds
export const SERVERLESS_CACHE_TTL_MS = 25 * 1000; // Refresh on cold/stale serverless invocations

const DEFAULT_SHARE_URL =
  'https://encubeethicals-my.sharepoint.com/:x:/p/shonak_adivarekar/IQCX6jK9a507TZ-6jyKkMi5pAZQh7kHtwR7lIggQCCjmLBg?e=rD1gT7';

export function isAllowedSharePointHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    lower.endsWith('.sharepoint.com') &&
    !lower.includes('localhost') &&
    !/^\d+\.\d+\.\d+\.\d+$/.test(lower)
  );
}

export function pickValidShareUrl(
  envVal: string | undefined,
  fallback: string = DEFAULT_SHARE_URL,
): string {
  const candidate = (envVal || '').trim().replace(/^["']|["']$/g, '');
  if (candidate) {
    try {
      const parsed = new URL(candidate);
      if (
        parsed.protocol === 'https:' &&
        isAllowedSharePointHost(parsed.hostname)
      ) {
        return parsed.toString();
      }
    } catch {
      // Ignore malformed env value (e.g. plain filename) and use verified SharePoint URL
    }
  }
  return fallback;
}

export const SHARE_URL = pickValidShareUrl(
  typeof process !== 'undefined' ? process.env.SHAREPOINT_EXCEL_URL : undefined,
  DEFAULT_SHARE_URL,
);

const EXPECTED_COLUMN_SPECS: Array<{
  key: string;
  label: string;
  variants: string[];
}> = [
  { key: 'SR_NO', label: 'SR.NO', variants: ['sr.no', 'sr no', 'sr. no'] },
  {
    key: 'INVESTIGATION_NO',
    label: 'OOS NO / OOT NO',
    variants: ['oos no', 'oot no', 'oos no.', 'oot no.'],
  },
  { key: 'LOGIN_DATE', label: 'LOGIN DATE', variants: ['login date'] },
  { key: 'PRODUCT_NAME', label: 'PRODUCT NAME', variants: ['product name'] },
  {
    key: 'CUSTOMER_VENDOR',
    label: 'CUSTOMER/VENDOR',
    variants: ['customer/vendor', 'customer / vendor'],
  },
  { key: 'MARKET', label: 'Market', variants: ['market'] },
  { key: 'STAGE', label: 'STAGE', variants: ['stage'] },
  { key: 'INTERVAL', label: 'INTERVAL', variants: ['interval'] },
  {
    key: 'STORAGE_CONDITION',
    label: 'STORAGE CONDITION',
    variants: ['storage condition'],
  },
  { key: 'BATCH_NO', label: 'BATCH NO', variants: ['batch no', 'batch no.'] },
  { key: 'AR_NO', label: 'AR NO', variants: ['ar no', 'ar no.'] },
  { key: 'TEST_NAME', label: 'TEST NAME', variants: ['test name'] },
  {
    key: 'OBSERVED_RESULTS',
    label: 'OBSERVED RESULTS',
    variants: ['observed results'],
  },
  { key: 'SPEC_LIMIT', label: 'SPEC LIMIT', variants: ['spec limit'] },
  {
    key: 'INSTRUMENT_NO',
    label: 'INSTRUMENT NO',
    variants: ['instrument no', 'instrument no.'],
  },
  { key: 'COLUMN_ID', label: 'COLUMN ID', variants: ['column id'] },
  { key: 'ANALYST_NAME', label: 'ANALYST NAME', variants: ['analyst name'] },
  {
    key: 'PHASE_IA_INVESTIGATION',
    label: 'PHASE I(A) INVESTIGATION',
    variants: ['phase i(a) investigation'],
  },
  {
    key: 'PHASE_IB_INVESTIGATION',
    label: 'PHASE I(B) INVESTIGATION',
    variants: ['phase i(b) investigation'],
  },
  {
    key: 'HYPOTHESIS_TESTING',
    label: 'HYPOTHESIS TESTING',
    variants: ['hypothesis testing'],
  },
  {
    key: 'PHASE_II_INVESTIGATION_INITIATE',
    label: 'PHASE II INVESTIGATION INITIATE',
    variants: ['phase ii investigation initiate'],
  },
  {
    key: 'PHASE_II_INVESTIGATION',
    label: 'PHASE II INVESTIGATION',
    variants: ['phase ii investigation'],
  },
  { key: 'ROOT_CAUSE', label: 'ROOT CAUSE', variants: ['root cause'] },
  { key: 'TYPE_OF_ERROR', label: 'TYPE OF ERROR', variants: ['type of error'] },
  {
    key: 'TYPE_OF_ERROR_BRIEF',
    label: 'TYPE OF ERROR (BRIEF)',
    variants: ['type of error (brief)'],
  },
  { key: 'OOS_TYPE', label: 'OOS TYPE', variants: ['oos type'] },
  { key: 'RETEST', label: 'RETEST', variants: ['retest'] },
  { key: 'TCD', label: 'TCD', variants: ['tcd'] },
  {
    key: 'EXTENSION_DATE_1',
    label: 'EXTENSION DATE 1',
    variants: ['extension date 1'],
  },
  {
    key: 'EXTENSION_DATE_2',
    label: 'EXTENSION DATE 2',
    variants: ['extension date 2'],
  },
  { key: 'OPEN_CLOSURE', label: 'OPEN/CLOSURE', variants: ['open/closure'] },
  { key: 'CLOSURE_DATE', label: 'CLOSURE DATE', variants: ['closure date'] },
  {
    key: 'CAPA_AND_LEARNINGS',
    label: 'CAPA and Learnings',
    variants: ['capa and learnings'],
  },
];

const DATE_COLUMN_KEYS = new Set([
  'LOGIN_DATE',
  'TCD',
  'EXTENSION_DATE_1',
  'EXTENSION_DATE_2',
  'CLOSURE_DATE',
]);

const EXCEL_EPOCH_UTC_MS = Date.UTC(1899, 11, 30);
const MS_PER_DAY = 86_400_000;

export interface SheetSummary {
  type: 'OOS' | 'OOT';
  name: string;
  totalRowsUsedRange: number;
  headerRow: number;
  recordsLoaded: number;
  rowsSkipped: number;
}

export interface MissingColumnWarning {
  sheetName: string;
  type: 'OOS' | 'OOT';
  columns: string[];
}

export interface SkippedRow {
  sheetName: string;
  excelRow: number;
  reason: string;
}

export interface SyncedRawItem {
  sourceSheet: string;
  excelRow: number;
  recordType: 'OOS' | 'OOT';
  raw: Record<string, string>;
}

export interface SyncCache {
  lastSynced: string | null;
  lastFailedAt: string | null;
  syncError: string | null;
  isSyncing: boolean;
  fileName: string;
  shareUrl: string;
  downloadUrl: string;
  sheetNames: string[];
  sheetsRead: SheetSummary[];
  missingColumns: MissingColumnWarning[];
  skippedRows: SkippedRow[];
  totalRecords: number;
  items: SyncedRawItem[];
}

/**
 * Builds candidate direct-download URLs for a SharePoint viewer link:
 * https://<tenant>-my.sharepoint.com/personal/<user>/_layouts/15/download.aspx?share=<SHARE_TOKEN>
 */
async function resolveSharePointDownloadUrls(viewerUrl: string): Promise<string[]> {
  const parsed = new URL(viewerUrl);
  if (parsed.protocol !== 'https:' || !isAllowedSharePointHost(parsed.hostname)) {
    throw new Error(
      'Invalid SharePoint URL: only HTTPS *.sharepoint.com URLs are permitted.',
    );
  }

  if (parsed.pathname.toLowerCase().endsWith('/_layouts/15/download.aspx')) {
    return [parsed.toString()];
  }

  const segments = parsed.pathname.split('/').filter(Boolean);
  let user = '';
  let token = '';

  if (
    segments.length >= 4 &&
    segments[0].startsWith(':') &&
    segments[1].toLowerCase() === 'p'
  ) {
    user = segments[2];
    token = segments[3];
  } else if (
    segments.length >= 5 &&
    segments[0].startsWith(':') &&
    segments[2].toLowerCase() === 'personal'
  ) {
    user = segments[3];
    token = segments[4];
  } else {
    const personalIdx = segments.findIndex((s) => s.toLowerCase() === 'personal');
    if (personalIdx !== -1 && segments.length > personalIdx + 2) {
      user = segments[personalIdx + 1];
      token = segments[segments.length - 1];
    }
  }

  if (!user || !token) {
    throw new Error(
      `Could not parse SharePoint user and share token from URL path "${parsed.pathname}".`,
    );
  }

  const candidates: string[] = [];

  try {
    const probe = await fetch(viewerUrl, {
      method: 'GET',
      redirect: 'manual',
      headers: { 'User-Agent': 'Encube-QC-Dashboard-Sync/1.0' },
    });
    const loc = probe.headers.get('location');
    if (loc) {
      const locUrl = new URL(loc, parsed.origin);
      if (isAllowedSharePointHost(locUrl.hostname)) {
        const match = locUrl.pathname.match(/\/personal\/([^/]+)\//i);
        if (match?.[1]) {
          candidates.push(
            `https://${locUrl.hostname}/personal/${encodeURIComponent(
              match[1],
            )}/_layouts/15/download.aspx?share=${encodeURIComponent(token)}`,
          );
        }
      }
    }
  } catch {
    // Fall back to deterministic candidate paths
  }

  const tenantPrefix = parsed.hostname.split('-my.sharepoint.com')[0];
  if (tenantPrefix && !user.includes(`_${tenantPrefix}_`)) {
    candidates.push(
      `https://${parsed.hostname}/personal/${encodeURIComponent(
        `${user}_${tenantPrefix}_com`,
      )}/_layouts/15/download.aspx?share=${encodeURIComponent(token)}`,
    );
  }

  candidates.push(
    `https://${parsed.hostname}/personal/${encodeURIComponent(
      user,
    )}/_layouts/15/download.aspx?share=${encodeURIComponent(token)}`,
  );

  return Array.from(new Set(candidates));
}

function normalizeHeader(value: unknown): string {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function excelSerialToIsoDate(serial: number): string {
  const utcMs = EXCEL_EPOCH_UTC_MS + Math.floor(serial) * MS_PER_DAY;
  const d = new Date(utcMs);
  if (Number.isNaN(d.getTime())) return String(serial);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function serializeCell(value: unknown, isDateColumn: boolean): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    if (isDateColumn && Number.isFinite(value) && value > 0) {
      return excelSerialToIsoDate(value);
    }
    return String(value);
  }
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return '';
    const yyyy = value.getUTCFullYear();
    const mm = String(value.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(value.getUTCDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
  const str = String(value);
  if (isDateColumn && /^\d+(\.\d+)?$/.test(str.trim())) {
    const num = Number(str.trim());
    if (Number.isFinite(num) && num > 0) {
      return excelSerialToIsoDate(num);
    }
  }
  return str;
}

function isRowEmpty(row: unknown[]): boolean {
  if (!Array.isArray(row) || row.length === 0) return true;
  return row.every((cell) => {
    if (cell === null || cell === undefined) return true;
    return String(cell).trim() === '';
  });
}

function resolveSheetName(
  sheetNames: string[],
  recordType: 'OOS' | 'OOT',
): string {
  const needle = recordType.toLowerCase();
  const matches = sheetNames.filter((n) => n.toLowerCase().includes(needle));
  if (matches.length !== 1) {
    throw new Error(
      `Workbook setup error: expected exactly 1 sheet containing "${recordType}", found ${matches.length}. Sheets found: [${sheetNames.join(
        ', ',
      )}].`,
    );
  }
  return matches[0];
}

function parseWorksheet(
  worksheet: XLSX.WorkSheet,
  sheetName: string,
  recordType: 'OOS' | 'OOT',
): {
  items: SyncedRawItem[];
  summary: SheetSummary;
  missingWarning: MissingColumnWarning | null;
  skippedRows: SkippedRow[];
} {
  const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
    header: 1,
    raw: true,
    defval: '',
  });

  let headerIdx = -1;
  for (let r = 0; r < rows.length; r += 1) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    if (row.some((cell) => normalizeHeader(cell) === 'product name')) {
      headerIdx = r;
      break;
    }
  }

  if (headerIdx === -1) {
    throw new Error(
      `Worksheet "${sheetName}" (${recordType}) does not contain a header row with "PRODUCT NAME".`,
    );
  }

  const headerRow = rows[headerIdx];
  const headerIndexMap = new Map<string, number>();
  for (let c = 0; c < headerRow.length; c += 1) {
    const norm = normalizeHeader(headerRow[c]);
    if (norm && !headerIndexMap.has(norm)) {
      headerIndexMap.set(norm, c);
    }
  }

  const columnMap: Record<string, number> = {};
  const missingColumns: string[] = [];

  for (const spec of EXPECTED_COLUMN_SPECS) {
    let matchedIdx: number | undefined;
    if (spec.key === 'INVESTIGATION_NO') {
      const preferred =
        recordType === 'OOS'
          ? ['oos no', 'oos no.', 'oot no', 'oot no.']
          : ['oot no', 'oot no.', 'oos no', 'oos no.'];
      for (const variant of preferred) {
        if (headerIndexMap.has(variant)) {
          matchedIdx = headerIndexMap.get(variant);
          break;
        }
      }
      if (matchedIdx === undefined) {
        missingColumns.push(recordType === 'OOS' ? 'OOS NO' : 'OOT NO');
      }
    } else {
      for (const variant of spec.variants) {
        if (headerIndexMap.has(variant)) {
          matchedIdx = headerIndexMap.get(variant);
          break;
        }
      }
      if (matchedIdx === undefined) {
        missingColumns.push(spec.label);
      }
    }
    if (matchedIdx !== undefined) {
      columnMap[spec.key] = matchedIdx;
    }
  }

  const items: SyncedRawItem[] = [];
  const skippedRows: SkippedRow[] = [];

  for (let i = 0; i < headerIdx; i += 1) {
    if (!isRowEmpty(rows[i])) {
      skippedRows.push({
        sheetName,
        excelRow: i + 1,
        reason: 'Non-empty row above detected header row ("PRODUCT NAME")',
      });
    }
  }

  for (let r = headerIdx + 1; r < rows.length; r += 1) {
    const row = rows[r];
    const excelRow = r + 1;
    if (isRowEmpty(row)) {
      continue;
    }

    const prodVal =
      columnMap.PRODUCT_NAME !== undefined
        ? normalizeHeader(row[columnMap.PRODUCT_NAME])
        : '';
    const idVal =
      columnMap.INVESTIGATION_NO !== undefined
        ? normalizeHeader(row[columnMap.INVESTIGATION_NO])
        : '';
    if (
      prodVal === 'product name' &&
      (idVal === 'oos no' || idVal === 'oot no')
    ) {
      skippedRows.push({
        sheetName,
        excelRow,
        reason: 'Repeated column header row inside data range',
      });
      continue;
    }

    const raw: Record<string, string> = {};
    for (const spec of EXPECTED_COLUMN_SPECS) {
      const idx = columnMap[spec.key];
      const cell = idx !== undefined ? row[idx] : '';
      raw[spec.key] = serializeCell(cell, DATE_COLUMN_KEYS.has(spec.key));
    }

    items.push({
      sourceSheet: sheetName,
      excelRow,
      recordType,
      raw,
    });
  }

  return {
    items,
    summary: {
      type: recordType,
      name: sheetName,
      totalRowsUsedRange: rows.length,
      headerRow: headerIdx + 1,
      recordsLoaded: items.length,
      rowsSkipped: skippedRows.length,
    },
    missingWarning:
      missingColumns.length > 0
        ? { sheetName, type: recordType, columns: missingColumns }
        : null,
    skippedRows,
  };
}

function extractFilenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const utfMatch = header.match(/filename\*=UTF-8''([^;\s]+)/i);
  if (utfMatch?.[1]) {
    try {
      return decodeURIComponent(utfMatch[1]);
    } catch {
      return utfMatch[1];
    }
  }
  const quotedMatch = header.match(/filename="([^"]+)"/i);
  if (quotedMatch?.[1]) return quotedMatch[1];
  const bareMatch = header.match(/filename=([^;\s]+)/i);
  if (bareMatch?.[1]) return bareMatch[1];
  return null;
}

const syncCache: SyncCache = {
  lastSynced: null,
  lastFailedAt: null,
  syncError: null,
  isSyncing: false,
  fileName: 'SharePoint QC Workbook.xlsx',
  shareUrl: SHARE_URL,
  downloadUrl: '',
  sheetNames: [],
  sheetsRead: [],
  missingColumns: [],
  skippedRows: [],
  totalRecords: 0,
  items: [],
};

let activeSyncPromise: Promise<SyncCache> | null = null;

export async function syncFromSharePoint(): Promise<SyncCache> {
  if (activeSyncPromise) return activeSyncPromise;

  activeSyncPromise = (async () => {
    syncCache.isSyncing = true;
    try {
      const candidateUrls = await resolveSharePointDownloadUrls(SHARE_URL);
      let response: globalThis.Response | null = null;
      let resolvedUrl = candidateUrls[0];

      for (const candidate of candidateUrls) {
        resolvedUrl = candidate;
        const attempt = await fetch(candidate, {
          method: 'GET',
          redirect: 'follow',
          cache: 'no-store',
          headers: {
            'User-Agent': 'Encube-QC-Dashboard-Sync/1.0',
            'Cache-Control': 'no-cache',
            Pragma: 'no-cache',
            Accept:
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/octet-stream,*/*',
          },
        });
        if (attempt.ok) {
          response = attempt;
          break;
        }
        if (attempt.status !== 404) {
          response = attempt;
          break;
        }
        response = attempt;
      }

      syncCache.downloadUrl = resolvedUrl;

      if (!response || !response.ok) {
        throw new Error(
          `SharePoint download returned HTTP ${response?.status ?? 'Unknown'} ${
            response?.statusText ?? ''
          }`.trim(),
        );
      }

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      const buffer = await response.arrayBuffer();
      const bytes = new Uint8Array(buffer);

      const isZipSignature = bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b;
      if (!isZipSignature || contentType.includes('text/html')) {
        throw new Error(
          'SharePoint returned an HTML sign-in or viewer page instead of an .xlsx file. Verify the SharePoint link sharing permission is set to "Anyone with the link can view" so direct download succeeds without interactive login.',
        );
      }

      const workbook = XLSX.read(buffer, {
        type: 'array',
        cellDates: false,
        cellText: false,
      });

      const sheetNames = workbook.SheetNames || [];
      const oosSheetName = resolveSheetName(sheetNames, 'OOS');
      const ootSheetName = resolveSheetName(sheetNames, 'OOT');

      const oosParsed = parseWorksheet(
        workbook.Sheets[oosSheetName],
        oosSheetName,
        'OOS',
      );
      const ootParsed = parseWorksheet(
        workbook.Sheets[ootSheetName],
        ootSheetName,
        'OOT',
      );

      const missingColumns: MissingColumnWarning[] = [];
      if (oosParsed.missingWarning) missingColumns.push(oosParsed.missingWarning);
      if (ootParsed.missingWarning) missingColumns.push(ootParsed.missingWarning);

      const items = [...oosParsed.items, ...ootParsed.items];
      const fileName =
        extractFilenameFromDisposition(response.headers.get('content-disposition')) ||
        'SharePoint QC Workbook.xlsx';

      syncCache.lastSynced = new Date().toISOString();
      syncCache.lastFailedAt = null;
      syncCache.syncError = null;
      syncCache.fileName = fileName;
      syncCache.sheetNames = sheetNames;
      syncCache.sheetsRead = [oosParsed.summary, ootParsed.summary];
      syncCache.missingColumns = missingColumns;
      syncCache.skippedRows = [
        ...oosParsed.skippedRows,
        ...ootParsed.skippedRows,
      ];
      syncCache.totalRecords = items.length;
      syncCache.items = items;

      return syncCache;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unknown SharePoint sync error';
      syncCache.syncError = message;
      syncCache.lastFailedAt = new Date().toISOString();
      return syncCache;
    } finally {
      syncCache.isSyncing = false;
      activeSyncPromise = null;
    }
  })();

  return activeSyncPromise;
}

/**
 * Ensures cached workbook data is present and no older than maxAgeMs.
 * Used by both Express (on cold startup race) and Netlify Functions (cross-device live sync).
 */
export async function ensureFreshSync(
  maxAgeMs: number = SERVERLESS_CACHE_TTL_MS,
): Promise<SyncCache> {
  if (activeSyncPromise) {
    return activeSyncPromise;
  }
  const lastMs = syncCache.lastSynced ? Date.parse(syncCache.lastSynced) : NaN;
  const isStale = Number.isNaN(lastMs) || Date.now() - lastMs >= maxAgeMs;
  if (syncCache.lastSynced === null || isStale) {
    return syncFromSharePoint();
  }
  return syncCache;
}

export function getSyncDataPayload() {
  return {
    lastSynced: syncCache.lastSynced,
    totalRecords: syncCache.totalRecords,
    sheetNames: syncCache.sheetNames,
    fileName: syncCache.fileName,
    shareUrl: syncCache.shareUrl,
    sheetsRead: syncCache.sheetsRead,
    missingColumns: syncCache.missingColumns,
    skippedRows: syncCache.skippedRows,
    items: syncCache.items,
    syncError: syncCache.syncError,
    lastFailedAt: syncCache.lastFailedAt,
    isSyncing: syncCache.isSyncing,
  };
}

export function getSyncStatusPayload() {
  return {
    status: syncCache.syncError
      ? 'error'
      : syncCache.lastSynced
      ? 'synced'
      : 'pending',
    isSyncing: syncCache.isSyncing,
    lastSynced: syncCache.lastSynced,
    lastFailedAt: syncCache.lastFailedAt,
    totalRecords: syncCache.totalRecords,
    sheetNames: syncCache.sheetNames,
    fileName: syncCache.fileName,
    shareUrl: syncCache.shareUrl,
    error: syncCache.syncError,
  };
}
