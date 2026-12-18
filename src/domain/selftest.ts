import { runDataQualityChecks } from './checks';
import { MARKET_MASTER_LIST, STAGE_MASTER_LIST, TYPE_OF_ERROR_MASTER_LIST } from './constants';
import { buildQCRecord, computeDerivedFields } from './derived';
import { classifyMasterValue, normalizeOosType, normalizeStatus } from './normalising';
import { applyFilters, generateObservations } from './observations';
import {
  encodeShareUrlToShareId,
  extractCapaNumbers,
  findHeaderRowIndex,
  formatDateDDMMMYYYY,
  isEmptyToken,
  mapColumnsByHeader,
  parseExcelDate,
  splitMultiValueTokens,
} from './parsing';
import { computeInvalidatedStats, computeTurnaroundStats } from './stats';
import type { ExpectedColumnKey, FilterState } from '../types/qc';

export interface SelfTestResult {
  name: string;
  passed: boolean;
  detail: string;
}

export interface SelfTestSuiteReport {
  passed: number;
  failed: number;
  total: number;
  results: SelfTestResult[];
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(`${message}: expected "${String(expected)}", got "${String(actual)}"`);
  }
}

function runCase(name: string, fn: () => void): SelfTestResult {
  try {
    fn();
    return { name, passed: true, detail: 'OK' };
  } catch (err) {
    return {
      name,
      passed: false,
      detail: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Runs deterministic unit checks against all pure domain functions using synthetic
 * in-memory test inputs only. Never exposed as live dashboard records.
 */
export function runDomainSelfTests(): SelfTestSuiteReport {
  const results: SelfTestResult[] = [
    runCase('encodeShareUrlToShareId encodes u! base64url without padding', () => {
      const encoded = encodeShareUrlToShareId('https://example.com/test?a=1');
      if (!encoded.startsWith('u!') || encoded.includes('=') || encoded.includes('+') || encoded.includes('/')) {
        throw new Error(`Invalid shareId format: ${encoded}`);
      }
    }),

    runCase('parseExcelDate converts Excel serials with 1899-12-30 epoch (no TZ shift)', () => {
      // Serial 46022 -> 2025-12-31
      const serialRes = parseExcelDate(46022);
      assertEqual(formatDateDDMMMYYYY(serialRes.date), '31-Dec-2025', 'Excel serial');
      const isoRes = parseExcelDate('2026-03-05');
      assertEqual(formatDateDDMMMYYYY(isoRes.date), '05-Mar-2026', 'ISO string');
      const badIso = parseExcelDate('2026-02-30');
      assertEqual(badIso.isUnparseable, true, 'Invalid calendar date flagged');
      const missing = parseExcelDate('N/A');
      assertEqual(missing.isMissing, true, 'N/A treated as missing');
    }),

    runCase('isEmptyToken recognises empty, NA, N/A, -', () => {
      assertEqual(isEmptyToken(''), true, 'blank');
      assertEqual(isEmptyToken(' NA '), true, 'NA');
      assertEqual(isEmptyToken('n/a'), true, 'n/a');
      assertEqual(isEmptyToken('-'), true, 'dash');
      assertEqual(isEmptyToken('Valid'), false, 'non-empty');
    }),

    runCase('splitMultiValueTokens & extractCapaNumbers', () => {
      const batches = splitMultiValueTokens('B001   B002\nB003');
      assertEqual(batches.join(','), 'B001,B002,B003', 'Batch split');
      const capas = extractCapaNumbers(
        'Initiated E1-CAPA-26-0042 and follow-up E1-CAPA-26-0042 / E1-CAPA-25-1009.',
      );
      assertEqual(capas.join(','), 'E1-CAPA-26-0042,E1-CAPA-25-1009', 'CAPA regex');
    }),

    runCase('findHeaderRowIndex & mapColumnsByHeader detect missing columns', () => {
      const rows = [
        ['Encube Ethicals QC Log'],
        ['SR.NO', 'OOS NO', 'LOGIN DATE', 'PRODUCT NAME', 'OPEN/CLOSURE'],
      ];
      const idx = findHeaderRowIndex(rows);
      assertEqual(idx, 1, 'Header row index');
      const mapped = mapColumnsByHeader(rows[idx], 'OOS');
      assertEqual(mapped.columnMap.PRODUCT_NAME, 3, 'PRODUCT NAME col');
      if (mapped.missingHeaders.length === 0) {
        throw new Error('Expected missing headers to be reported');
      }
    }),

    runCase('normalising status, OOS type, and master lists', () => {
      assertEqual(normalizeStatus(' Closed '), 'Closed', 'Closed');
      assertEqual(normalizeStatus('OPEN'), 'Open', 'Open');
      assertEqual(normalizeStatus('Pending'), 'Status not recorded', 'Unknown status');
      assertEqual(normalizeOosType('invalid'), 'Invalid', 'Invalid');
      assertEqual(normalizeOosType(''), 'Not recorded', 'Blank OOS type');

      const stageKnown = classifyMasterValue('finished  product', STAGE_MASTER_LIST);
      assertEqual(stageKnown.category, 'Finished product', 'Case-insensitive master match');
      assertEqual(stageKnown.isUnclassified, false, 'Known stage');

      const marketUnknown = classifyMasterValue('Brazil', MARKET_MASTER_LIST);
      assertEqual(marketUnknown.category, 'Unclassified (as entered)', 'Unclassified market');
      assertEqual(marketUnknown.rawValue, 'Brazil', 'Preserves raw unclassified text');

      const errKnown = classifyMasterValue('Human Errors', TYPE_OF_ERROR_MASTER_LIST);
      assertEqual(errKnown.category, 'Human Errors', 'Known error type');
    }),

    runCase('computeDerivedFields: effective due date, past TCD, due soon, turnaround', () => {
      const today = new Date(Date.UTC(2026, 11, 17)); // 17-Dec-2026
      const emptyRaw = {} as Record<ExpectedColumnKey, string>;
      const base = {
        ...emptyRaw,
        LOGIN_DATE: '2026-12-01',
        TCD: '2026-12-10',
        EXTENSION_DATE_1: '2026-12-15',
        EXTENSION_DATE_2: 'NA',
        OPEN_CLOSURE: 'Open',
        OOS_TYPE: 'Invalid',
        STAGE: 'Bulk',
        MARKET: 'US',
        TYPE_OF_ERROR: 'Human Errors',
        PRODUCT_NAME: 'Product Alpha',
        ANALYST_NAME: 'Analyst A',
        BATCH_NO: 'B1',
        AR_NO: 'AR1',
        CAPA_AND_LEARNINGS: 'E1-CAPA-26-0001',
      };

      const d1 = computeDerivedFields(base, {}, today);
      assertEqual(formatDateDDMMMYYYY(d1.effectiveDueDate), '15-Dec-2026', 'Latest due date');
      assertEqual(d1.pastTcd, true, 'Past TCD true');
      assertEqual(d1.daysOverdue, 2, '2 days overdue');
      assertEqual(d1.ageOfOpenDays, 16, 'Age 16 days');
      assertEqual(d1.ageBucket, '16-30 days', 'Age bucket');

      const dSoon = computeDerivedFields(
        { ...base, EXTENSION_DATE_1: '2026-12-20' },
        {},
        today,
      );
      assertEqual(dSoon.pastTcd, false, 'Not past TCD');
      assertEqual(dSoon.dueSoon, true, 'Due within 7 days');
      assertEqual(dSoon.daysUntilDue, 3, 'Due in 3 days');

      const dClosed = computeDerivedFields(
        { ...base, OPEN_CLOSURE: 'Closed', CLOSURE_DATE: '2026-12-11' },
        {},
        today,
      );
      assertEqual(dClosed.daysToClose, 10, 'Days to close = 10');
    }),

    runCase('stats, data quality checks, and observations on synthetic records', () => {
      const today = new Date(Date.UTC(2026, 11, 17));
      const header = ['OOS NO', 'LOGIN DATE', 'PRODUCT NAME', 'STAGE', 'MARKET', 'ANALYST NAME', 'OPEN/CLOSURE', 'CLOSURE DATE', 'TCD', 'OOS TYPE', 'TYPE OF ERROR'];
      const { columnMap } = mapColumnsByHeader(header, 'OOS');
      const r1 = buildQCRecord(
        ['OOS-01', '2026-12-01', 'Prod X', 'Bulk', 'US', 'Alice', 'Closed', '2026-12-11', '2026-12-20', 'Invalid', 'Human Errors'],
        columnMap,
        'OOS_Sheet',
        2,
        'OOS',
        today,
      );
      const r2 = buildQCRecord(
        ['OOS-01', '2026-12-05', 'Prod X', 'UnknownStage', 'US', '', 'Open', '', '2026-12-10', 'Valid', 'Human Errors'],
        columnMap,
        'OOS_Sheet',
        3,
        'OOS',
        today,
      );

      const turnaround = computeTurnaroundStats([r1, r2]);
      assertEqual(turnaround.n, 1, 'Turnaround n');
      assertEqual(turnaround.avg, 10, 'Turnaround avg');

      const inv = computeInvalidatedStats([r1, r2]);
      assertEqual(inv.invalidCount, 1, 'Invalid count');
      assertEqual(inv.concludedTotal, 2, 'Concluded count');

      const checks = runDataQualityChecks(
        [r1, r2],
        'test.xlsx',
        [],
        [],
        [],
      );
      const dupCheck = checks.checks.find((c) => c.id === 'duplicate-ids');
      assertEqual(dupCheck?.count, 2, 'Duplicate ID flagged on both rows');

      const filterAll: FilterState = {
        monthFrom: '',
        monthTo: '',
        type: 'All',
        stage: 'All',
        market: 'All',
        product: 'All',
        analyst: 'All',
        status: 'All',
        oosType: 'All',
        errorType: 'All',
        ageBucket: 'All',
      };
      const filtered = applyFilters([r1, r2], filterAll);
      assertEqual(filtered.length, 2, 'All records match unfiltered');
      const obs = generateObservations(filtered, filtered, filterAll);
      if (obs.length < 3) {
        throw new Error('Expected deterministic observations to be generated');
      }
    }),
  ];

  const passed = results.filter((r) => r.passed).length;
  const failed = results.length - passed;
  return { passed, failed, total: results.length, results };
}
