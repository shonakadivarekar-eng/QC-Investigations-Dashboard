import {
  formatYearMonthLabel,
  formatYearMonthUTC,
  isEmptyToken,
} from './parsing';
import { getPriorYearMonth, matchesNonDateFilters } from './observations';
import type { AgeBucket, FilterState, QCRecord } from '../types/qc';

export interface TurnaroundStats {
  n: number;
  avg: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
  records: QCRecord[];
}

export interface InvalidatedStats {
  invalidCount: number;
  validCount: number;
  concludedTotal: number;
  notRecordedCount: number;
  percentage: number | null;
  invalidRecords: QCRecord[];
  concludedRecords: QCRecord[];
}

export interface MoMDelta {
  hasPriorData: boolean;
  priorCount: number;
  currentCount: number;
  diff: number | null;
  percent: number | null;
  label: string;
}

export interface ChartBucket {
  key: string;
  label: string;
  count: number;
  oosCount: number;
  ootCount: number;
  pct: number;
  records: QCRecord[];
}

export interface RepeatProductRow {
  product: string;
  count: number;
  ids: string[];
  batches: string[];
  records: QCRecord[];
}

/**
 * Rule: Computes sample size n, arithmetic mean, median, min, and max of Days to Close
 * across Closed records where both LOGIN DATE and CLOSURE DATE are valid and CLOSURE DATE >= LOGIN DATE.
 */
export function computeTurnaroundStats(records: QCRecord[]): TurnaroundStats {
  const validRecords = records.filter((r) => r.derived.daysToClose !== null);
  const values = validRecords
    .map((r) => r.derived.daysToClose as number)
    .sort((a, b) => a - b);

  const n = values.length;
  if (n === 0) {
    return { n: 0, avg: null, median: null, min: null, max: null, records: [] };
  }

  const sum = values.reduce((acc, v) => acc + v, 0);
  const avg = sum / n;
  const mid = Math.floor(n / 2);
  const median = n % 2 === 1 ? values[mid] : (values[mid - 1] + values[mid]) / 2;

  return {
    n,
    avg,
    median,
    min: values[0],
    max: values[n - 1],
    records: validRecords,
  };
}

/**
 * Rule: Invalidated % = Invalid / (Valid + Invalid), returning exact counts and percentage.
 */
export function computeInvalidatedStats(records: QCRecord[]): InvalidatedStats {
  const invalidRecords = records.filter((r) => r.derived.oosType === 'Invalid');
  const validRecords = records.filter((r) => r.derived.oosType === 'Valid');
  const notRecordedCount = records.filter(
    (r) => r.derived.oosType === 'Not recorded',
  ).length;
  const concludedRecords = [...invalidRecords, ...validRecords];
  const concludedTotal = concludedRecords.length;

  return {
    invalidCount: invalidRecords.length,
    validCount: validRecords.length,
    concludedTotal,
    notRecordedCount,
    percentage:
      concludedTotal > 0 ? (invalidRecords.length / concludedTotal) * 100 : null,
    invalidRecords,
    concludedRecords,
  };
}

/**
 * Rule: Computes month-on-month delta comparing the active month (monthTo or monthFrom)
 * against its prior calendar month. Returns hasPriorData = false if prior month has 0 records.
 */
export function computeMonthOverMonth(
  allRecords: QCRecord[],
  filters: FilterState,
  predicate: (r: QCRecord) => boolean = () => true,
): MoMDelta {
  const targetMonth = filters.monthTo || filters.monthFrom;
  if (!targetMonth) {
    return {
      hasPriorData: false,
      priorCount: 0,
      currentCount: 0,
      diff: null,
      percent: null,
      label: 'All months selected',
    };
  }

  const priorMonth = getPriorYearMonth(targetMonth);
  if (!priorMonth) {
    return {
      hasPriorData: false,
      priorCount: 0,
      currentCount: 0,
      diff: null,
      percent: null,
      label: 'No prior period data',
    };
  }

  const currentCount = allRecords.filter(
    (r) =>
      matchesNonDateFilters(r, filters) &&
      predicate(r) &&
      r.derived.loginDate !== null &&
      formatYearMonthUTC(r.derived.loginDate) === targetMonth,
  ).length;

  const priorCount = allRecords.filter(
    (r) =>
      matchesNonDateFilters(r, filters) &&
      predicate(r) &&
      r.derived.loginDate !== null &&
      formatYearMonthUTC(r.derived.loginDate) === priorMonth,
  ).length;

  if (priorCount < 1) {
    return {
      hasPriorData: false,
      priorCount: 0,
      currentCount,
      diff: null,
      percent: null,
      label: 'No prior period data',
    };
  }

  const diff = currentCount - priorCount;
  const percent = (diff / priorCount) * 100;
  const sign = diff > 0 ? '+' : '';
  return {
    hasPriorData: true,
    priorCount,
    currentCount,
    diff,
    percent,
    label: `${sign}${diff} (${sign}${percent.toFixed(0)}%) vs ${formatYearMonthLabel(
      priorMonth,
    )}`,
  };
}

/**
 * Rule: Returns Monday UTC midnight of the ISO week containing the given UTC date.
 */
function getWeekStartKey(date: Date): string {
  const day = date.getUTCDay(); // 0=Sun..6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  const monday = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + diffToMon),
  );
  const y = monday.getUTCFullYear();
  const m = String(monday.getUTCMonth() + 1).padStart(2, '0');
  const d = String(monday.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Rule: Groups records with a valid LOGIN DATE by week (Monday start) or by calendar month.
 */
export function buildRaisedTimeline(
  records: QCRecord[],
  granularity: 'week' | 'month',
): ChartBucket[] {
  const map = new Map<string, QCRecord[]>();
  const dated = records.filter((r) => r.derived.loginDate !== null);

  for (const r of dated) {
    const d = r.derived.loginDate as Date;
    const key = granularity === 'month' ? formatYearMonthUTC(d) : getWeekStartKey(d);
    const list = map.get(key) ?? [];
    list.push(r);
    map.set(key, list);
  }

  const total = dated.length || 1;
  return Array.from(map.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([key, list]) => {
      let label = key;
      if (granularity === 'month') {
        label = formatYearMonthLabel(key);
      } else {
        const [y, m, d] = key.split('-').map(Number);
        const dt = new Date(Date.UTC(y, m - 1, d));
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        label = `Wk ${String(dt.getUTCDate()).padStart(2, '0')}-${months[dt.getUTCMonth()]}`;
      }
      return {
        key,
        label,
        count: list.length,
        oosCount: list.filter((r) => r.recordType === 'OOS').length,
        ootCount: list.filter((r) => r.recordType === 'OOT').length,
        pct: (list.length / total) * 100,
        records: list,
      };
    });
}

/**
 * Rule: Aggregates records by a categorical key extractor, sorted descending by count.
 */
export function buildCategoryBreakdown(
  records: QCRecord[],
  getKey: (r: QCRecord) => string,
  totalDenominator?: number,
): ChartBucket[] {
  const map = new Map<string, QCRecord[]>();
  for (const r of records) {
    const k = getKey(r);
    const list = map.get(k) ?? [];
    list.push(r);
    map.set(k, list);
  }

  const denom = totalDenominator ?? (records.length || 1);
  return Array.from(map.entries())
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([key, list]) => ({
      key,
      label: key,
      count: list.length,
      oosCount: list.filter((r) => r.recordType === 'OOS').length,
      ootCount: list.filter((r) => r.recordType === 'OOT').length,
      pct: (list.length / denom) * 100,
      records: list,
    }));
}

/**
 * Rule: Aggregates open records into fixed ageing buckets (0-15, 16-30, 31-60, 60+ days).
 */
export function buildAgeingBuckets(records: QCRecord[]): {
  buckets: ChartBucket[];
  missingLoginOpenRecords: QCRecord[];
} {
  const openRecords = records.filter((r) => r.derived.status === 'Open');
  const order: AgeBucket[] = ['0-15 days', '16-30 days', '31-60 days', '60+ days'];
  const map = new Map<AgeBucket, QCRecord[]>(order.map((b) => [b, []]));
  const missingLoginOpenRecords: QCRecord[] = [];

  for (const r of openRecords) {
    if (r.derived.ageBucket === 'Unknown') {
      missingLoginOpenRecords.push(r);
    } else {
      map.get(r.derived.ageBucket)!.push(r);
    }
  }

  const validTotal = openRecords.length - missingLoginOpenRecords.length || 1;
  const buckets: ChartBucket[] = order.map((bucket) => {
    const list = map.get(bucket) ?? [];
    return {
      key: bucket,
      label: bucket,
      count: list.length,
      oosCount: list.filter((r) => r.recordType === 'OOS').length,
      ootCount: list.filter((r) => r.recordType === 'OOT').length,
      pct: (list.length / validTotal) * 100,
      records: list,
    };
  });

  return { buckets, missingLoginOpenRecords };
}

/**
 * Rule: Returns products with 2 or more records in the filtered dataset,
 * listing investigation IDs and distinct batches.
 */
export function buildRepeatProducts(records: QCRecord[]): RepeatProductRow[] {
  const map = new Map<string, QCRecord[]>();
  for (const r of records) {
    if (isEmptyToken(r.raw.PRODUCT_NAME)) continue;
    const p = r.raw.PRODUCT_NAME.trim();
    const list = map.get(p) ?? [];
    list.push(r);
    map.set(p, list);
  }

  return Array.from(map.entries())
    .filter(([, list]) => list.length >= 2)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([product, list]) => {
      const batches = Array.from(
        new Set(list.flatMap((r) => r.derived.batchTokens)),
      );
      return {
        product,
        count: list.length,
        ids: list.map((r) => r.investigationId),
        batches,
        records: list,
      };
    });
}
