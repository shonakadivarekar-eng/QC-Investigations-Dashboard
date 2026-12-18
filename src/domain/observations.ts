import { formatYearMonthLabel, formatYearMonthUTC, isEmptyToken } from './parsing';
import type { FilterState, Observation, QCRecord } from '../types/qc';

/**
 * Rule: Returns the previous calendar month as YYYY-MM given a YYYY-MM string.
 */
export function getPriorYearMonth(ym: string): string | null {
  const m = ym.match(/^(\d{4})-(\d{2})$/);
  if (!m) return null;
  let year = Number(m[1]);
  let month = Number(m[2]) - 1;
  if (month === 0) {
    month = 12;
    year -= 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

/**
 * Rule: Applies non-date filters to a record list (used for MoM prior-period comparison).
 */
export function matchesNonDateFilters(
  rec: QCRecord,
  filters: FilterState,
): boolean {
  if (filters.type !== 'All' && rec.recordType !== filters.type) return false;
  if (filters.stage !== 'All' && rec.derived.stageClass.category !== filters.stage) {
    return false;
  }
  if (filters.market !== 'All' && rec.derived.marketClass.category !== filters.market) {
    return false;
  }
  if (filters.product !== 'All') {
    const productDisplay = isEmptyToken(rec.raw.PRODUCT_NAME)
      ? 'Not recorded'
      : rec.raw.PRODUCT_NAME.trim();
    if (productDisplay !== filters.product) return false;
  }
  if (filters.analyst !== 'All') {
    const analystDisplay = isEmptyToken(rec.raw.ANALYST_NAME)
      ? 'Not recorded'
      : rec.raw.ANALYST_NAME.trim();
    if (analystDisplay !== filters.analyst) return false;
  }
  if (filters.status !== 'All' && rec.derived.status !== filters.status) {
    return false;
  }
  if (filters.oosType !== 'All' && rec.derived.oosType !== filters.oosType) {
    return false;
  }
  if (
    filters.errorType !== 'All' &&
    rec.derived.errorTypeClass.category !== filters.errorType
  ) {
    return false;
  }
  if (filters.ageBucket !== 'All' && rec.derived.ageBucket !== filters.ageBucket) {
    return false;
  }
  return true;
}

/**
 * Rule: Filters records using all active dashboard filters including month range by LOGIN DATE.
 * Records with missing LOGIN DATE are excluded only when a month range filter is active.
 */
export function applyFilters(records: QCRecord[], filters: FilterState): QCRecord[] {
  return records.filter((rec) => {
    if (!matchesNonDateFilters(rec, filters)) return false;

    if (filters.monthFrom || filters.monthTo) {
      if (!rec.derived.loginDate) return false;
      const ym = formatYearMonthUTC(rec.derived.loginDate);
      if (filters.monthFrom && ym < filters.monthFrom) return false;
      if (filters.monthTo && ym > filters.monthTo) return false;
    }

    return true;
  });
}

/**
 * Rule: Generates deterministic, rule-based observations exclusively from filtered data
 * (plus prior month count when a month filter is active). Zero causal claims or recommendations.
 */
export function generateObservations(
  filteredRecords: QCRecord[],
  allRecords: QCRecord[],
  filters: FilterState,
): Observation[] {
  const observations: Observation[] = [];

  // 1. Count and list of Past TCD records
  const pastTcdRecords = filteredRecords
    .filter((r) => r.derived.pastTcd)
    .sort((a, b) => (b.derived.daysOverdue ?? 0) - (a.derived.daysOverdue ?? 0));

  if (pastTcdRecords.length > 0) {
    const idList = pastTcdRecords
      .map((r) => `${r.investigationId} (${r.derived.daysOverdue} d overdue)`)
      .join(', ');
    observations.push({
      id: 'obs-past-tcd',
      title: 'Past TCD investigations',
      rule: 'Status = "Open" AND Effective Due Date < Today.',
      sentence: `${pastTcdRecords.length} open ${
        pastTcdRecords.length === 1 ? 'record is' : 'records are'
      } past TCD in the filtered view: ${idList}.`,
      recordUids: pastTcdRecords.map((r) => r.uid),
    });
  } else {
    observations.push({
      id: 'obs-past-tcd',
      title: 'Past TCD investigations',
      rule: 'Status = "Open" AND Effective Due Date < Today.',
      sentence: '0 open records are past TCD in the filtered view.',
      recordUids: [],
    });
  }

  // 2. Most frequent TYPE OF ERROR with count and share
  const withErrorType = filteredRecords.filter(
    (r) => r.derived.errorTypeClass.category !== 'Not recorded',
  );
  if (withErrorType.length > 0) {
    const counts = new Map<string, QCRecord[]>();
    for (const r of withErrorType) {
      const key =
        r.derived.errorTypeClass.category === 'Unclassified (as entered)'
          ? `Unclassified: ${r.derived.errorTypeClass.rawValue}`
          : r.derived.errorTypeClass.category;
      const list = counts.get(key) ?? [];
      list.push(r);
      counts.set(key, list);
    }
    const sorted = Array.from(counts.entries()).sort(
      (a, b) => b[1].length - a[1].length,
    );
    const maxCount = sorted[0][1].length;
    const topGroups = sorted.filter(([, list]) => list.length === maxCount);
    const pct = ((maxCount / withErrorType.length) * 100).toFixed(1);
    const names = topGroups.map(([name]) => `"${name}"`).join(' and ');
    const uids = topGroups.flatMap(([, list]) => list.map((r) => r.uid));

    observations.push({
      id: 'obs-top-error-type',
      title: 'Most frequent TYPE OF ERROR',
      rule: 'Mode of TYPE OF ERROR among filtered records where TYPE OF ERROR is recorded.',
      sentence:
        topGroups.length === 1
          ? `${names} is the most recorded TYPE OF ERROR with ${maxCount} of ${withErrorType.length} classified records (${pct}%).`
          : `${names} are tied as the most recorded TYPE OF ERROR with ${maxCount} of ${withErrorType.length} classified records each (${pct}%).`,
      recordUids: uids,
    });
  }

  // 3. Products with more than one record
  const byProduct = new Map<string, QCRecord[]>();
  for (const r of filteredRecords) {
    if (isEmptyToken(r.raw.PRODUCT_NAME)) continue;
    const pName = r.raw.PRODUCT_NAME.trim();
    const list = byProduct.get(pName) ?? [];
    list.push(r);
    byProduct.set(pName, list);
  }
  const repeatProducts = Array.from(byProduct.entries())
    .filter(([, list]) => list.length > 1)
    .sort((a, b) => b[1].length - a[1].length);

  if (repeatProducts.length > 0) {
    const summary = repeatProducts
      .map(([name, list]) => `${name} (${list.length})`)
      .join(', ');
    observations.push({
      id: 'obs-repeat-products',
      title: 'Products with multiple records',
      rule: 'Products with >= 2 records in the filtered selection.',
      sentence: `${repeatProducts.length} ${
        repeatProducts.length === 1 ? 'product appears' : 'products appear'
      } more than once in the filtered view: ${summary}.`,
      recordUids: repeatProducts.flatMap(([, list]) => list.map((r) => r.uid)),
    });
  }

  // 4. Month-on-month count change
  const targetMonth = filters.monthTo || filters.monthFrom;
  if (targetMonth) {
    const priorMonth = getPriorYearMonth(targetMonth);
    if (priorMonth) {
      const currentMonthRecords = allRecords.filter(
        (r) =>
          matchesNonDateFilters(r, filters) &&
          r.derived.loginDate !== null &&
          formatYearMonthUTC(r.derived.loginDate) === targetMonth,
      );
      const priorMonthRecords = allRecords.filter(
        (r) =>
          matchesNonDateFilters(r, filters) &&
          r.derived.loginDate !== null &&
          formatYearMonthUTC(r.derived.loginDate) === priorMonth,
      );

      if (priorMonthRecords.length >= 1) {
        const diff = currentMonthRecords.length - priorMonthRecords.length;
        const pctChange = ((diff / priorMonthRecords.length) * 100).toFixed(1);
        const direction = diff > 0 ? 'increased' : diff < 0 ? 'decreased' : 'remained unchanged';
        const diffText =
          diff === 0
            ? `at ${currentMonthRecords.length}`
            : `by ${Math.abs(diff)} (${diff > 0 ? '+' : ''}${pctChange}%) from ${priorMonthRecords.length} to ${currentMonthRecords.length}`;

        observations.push({
          id: 'obs-mom-change',
          title: 'Month-on-month count change',
          rule: `Count in ${formatYearMonthLabel(targetMonth)} compared to ${formatYearMonthLabel(priorMonth)} with same non-date filters (requires >= 1 prior-period record).`,
          sentence: `Records logged in ${formatYearMonthLabel(
            targetMonth,
          )} ${direction} ${diffText} compared with ${formatYearMonthLabel(priorMonth)}.`,
          recordUids: currentMonthRecords.map((r) => r.uid),
        });
      }
    }
  }

  // 5. Invalid count by TYPE OF ERROR
  const invalidRecords = filteredRecords.filter(
    (r) => r.derived.oosType === 'Invalid',
  );
  if (invalidRecords.length > 0) {
    const invalidByErr = new Map<string, QCRecord[]>();
    for (const r of invalidRecords) {
      const label =
        r.derived.errorTypeClass.category === 'Unclassified (as entered)'
          ? `Unclassified (${r.derived.errorTypeClass.rawValue})`
          : r.derived.errorTypeClass.category;
      const list = invalidByErr.get(label) ?? [];
      list.push(r);
      invalidByErr.set(label, list);
    }
    const breakdown = Array.from(invalidByErr.entries())
      .sort((a, b) => b[1].length - a[1].length)
      .map(([err, list]) => `${err}: ${list.length}`)
      .join('; ');

    observations.push({
      id: 'obs-invalid-by-error',
      title: 'Invalid investigations by TYPE OF ERROR',
      rule: 'Filtered records with OOS TYPE = "Invalid" grouped by TYPE OF ERROR.',
      sentence: `${invalidRecords.length} Invalid ${
        invalidRecords.length === 1 ? 'record is' : 'records are'
      } distributed across TYPE OF ERROR as: ${breakdown}.`,
      recordUids: invalidRecords.map((r) => r.uid),
    });
  }

  return observations;
}
