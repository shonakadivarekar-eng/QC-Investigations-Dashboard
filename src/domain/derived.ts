import {
  EXPECTED_COLUMNS,
  MARKET_MASTER_LIST,
  STAGE_MASTER_LIST,
  TYPE_OF_ERROR_MASTER_LIST,
} from './constants';
import {
  classifyMasterValue,
  normalizeOosType,
  normalizeStatus,
} from './normalising';
import {
  cellToRawString,
  extractCapaNumbers,
  isEmptyToken,
  normalizeDisplayValue,
  parseExcelDate,
  splitMultiValueTokens,
  wholeDaysBetween,
} from './parsing';
import type {
  AgeBucket,
  DerivedInvestigationFields,
  ExpectedColumnKey,
  QCRecord,
  RecordType,
} from '../types/qc';

/**
 * Rule: Computes all derived fields deterministically from raw workbook fields and today's calendar date.
 * - Effective due date = latest valid date among TCD, EXTENSION DATE 1, EXTENSION DATE 2.
 * - Past TCD = Status Open AND effective due date < today.
 * - Due soon = Status Open AND 0 <= (effective due date - today) <= 7 days.
 * - Days to close = CLOSURE DATE - LOGIN DATE for Closed records with both dates valid and CLOSURE DATE >= LOGIN DATE.
 * - Age of open record = today - LOGIN DATE for Open records with valid LOGIN DATE.
 */
export function computeDerivedFields(
  raw: Record<ExpectedColumnKey, string>,
  rawCells: Partial<Record<ExpectedColumnKey, unknown>>,
  todayUtc: Date,
): DerivedInvestigationFields {
  const status = normalizeStatus(raw.OPEN_CLOSURE);
  const oosType = normalizeOosType(raw.OOS_TYPE);

  const loginParsed = parseExcelDate(rawCells.LOGIN_DATE ?? raw.LOGIN_DATE);
  const closureParsed = parseExcelDate(rawCells.CLOSURE_DATE ?? raw.CLOSURE_DATE);
  const tcdParsed = parseExcelDate(rawCells.TCD ?? raw.TCD);
  const ext1Parsed = parseExcelDate(
    rawCells.EXTENSION_DATE_1 ?? raw.EXTENSION_DATE_1,
  );
  const ext2Parsed = parseExcelDate(
    rawCells.EXTENSION_DATE_2 ?? raw.EXTENSION_DATE_2,
  );

  const candidateDueDates = [tcdParsed.date, ext1Parsed.date, ext2Parsed.date].filter(
    (d): d is Date => d !== null,
  );

  let effectiveDueDate: Date | null = null;
  for (const candidate of candidateDueDates) {
    if (!effectiveDueDate || candidate.getTime() > effectiveDueDate.getTime()) {
      effectiveDueDate = candidate;
    }
  }

  let pastTcd = false;
  let daysOverdue: number | null = null;
  let dueSoon = false;
  let daysUntilDue: number | null = null;
  let noDueDateRecorded = false;

  if (status === 'Open') {
    if (effectiveDueDate === null) {
      noDueDateRecorded = true;
    } else {
      const diffFromToday = wholeDaysBetween(todayUtc, effectiveDueDate);
      if (diffFromToday < 0) {
        pastTcd = true;
        daysOverdue = Math.abs(diffFromToday);
      } else {
        daysUntilDue = diffFromToday;
        if (diffFromToday <= 7) {
          dueSoon = true;
        }
      }
    }
  }

  let daysToClose: number | null = null;
  let closureBeforeLogin = false;
  if (loginParsed.date && closureParsed.date) {
    const closeDiff = wholeDaysBetween(loginParsed.date, closureParsed.date);
    if (closeDiff < 0) {
      closureBeforeLogin = true;
    } else if (status === 'Closed') {
      daysToClose = closeDiff;
    }
  }

  let ageOfOpenDays: number | null = null;
  let ageBucket: AgeBucket = 'Unknown';
  if (status === 'Open' && loginParsed.date) {
    const age = wholeDaysBetween(loginParsed.date, todayUtc);
    ageOfOpenDays = age;
    if (age <= 15) {
      ageBucket = '0-15 days';
    } else if (age <= 30) {
      ageBucket = '16-30 days';
    } else if (age <= 60) {
      ageBucket = '31-60 days';
    } else {
      ageBucket = '60+ days';
    }
  }

  return {
    status,
    loginDate: loginParsed.date,
    loginDateMissingOrUnparseable: loginParsed.isMissing || loginParsed.isUnparseable,
    closureDate: closureParsed.date,
    closureDateMissingOrUnparseable:
      closureParsed.isMissing || closureParsed.isUnparseable,
    tcdDate: tcdParsed.date,
    extDate1: ext1Parsed.date,
    extDate2: ext2Parsed.date,
    effectiveDueDate,
    pastTcd,
    daysOverdue,
    dueSoon,
    daysUntilDue,
    noDueDateRecorded,
    daysToClose,
    closureBeforeLogin,
    oosType,
    ageOfOpenDays,
    ageBucket,
    batchTokens: splitMultiValueTokens(raw.BATCH_NO),
    arTokens: splitMultiValueTokens(raw.AR_NO),
    stageClass: classifyMasterValue(raw.STAGE, STAGE_MASTER_LIST),
    marketClass: classifyMasterValue(raw.MARKET, MARKET_MASTER_LIST),
    errorTypeClass: classifyMasterValue(raw.TYPE_OF_ERROR, TYPE_OF_ERROR_MASTER_LIST),
    capaNumbers: extractCapaNumbers(raw.CAPA_AND_LEARNINGS),
    hasCapaText: !isEmptyToken(raw.CAPA_AND_LEARNINGS),
  };
}

/**
 * Rule: Builds a QCRecord from a single non-empty worksheet row while preserving exact raw values
 * and Excel provenance (sourceSheet and 1-based excelRow).
 */
export function buildQCRecord(
  row: unknown[],
  columnMap: Partial<Record<ExpectedColumnKey, number>>,
  sourceSheet: string,
  excelRow: number,
  recordType: RecordType,
  todayUtc: Date,
): QCRecord {
  const raw = {} as Record<ExpectedColumnKey, string>;
  const display = {} as Record<ExpectedColumnKey, string>;
  const rawCells: Partial<Record<ExpectedColumnKey, unknown>> = {};

  for (const col of EXPECTED_COLUMNS) {
    const idx = columnMap[col.key];
    const cellValue = idx !== undefined ? row[idx] : undefined;
    rawCells[col.key] = cellValue;
    const rawStr = cellToRawString(cellValue);
    raw[col.key] = rawStr;
    display[col.key] = normalizeDisplayValue(rawStr);
  }

  const investigationId = isEmptyToken(raw.INVESTIGATION_NO)
    ? `Not recorded (Row ${excelRow})`
    : raw.INVESTIGATION_NO.trim();

  const derived = computeDerivedFields(raw, rawCells, todayUtc);

  return {
    uid: `${sourceSheet}::${excelRow}`,
    sourceSheet,
    excelRow,
    recordType,
    investigationId,
    raw,
    display,
    derived,
  };
}

/**
 * Rule: Builds a QCRecord from pre-mapped raw string fields returned by the backend sync API
 * while preserving Excel provenance and computing all derived fields deterministically.
 */
export function buildQCRecordFromRaw(
  rawInput: Record<string, string>,
  sourceSheet: string,
  excelRow: number,
  recordType: RecordType,
  todayUtc: Date,
): QCRecord {
  const raw = {} as Record<ExpectedColumnKey, string>;
  const display = {} as Record<ExpectedColumnKey, string>;

  for (const col of EXPECTED_COLUMNS) {
    const rawStr = rawInput[col.key] ?? '';
    raw[col.key] = rawStr;
    display[col.key] = normalizeDisplayValue(rawStr);
  }

  const investigationId = isEmptyToken(raw.INVESTIGATION_NO)
    ? `Not recorded (Row ${excelRow})`
    : raw.INVESTIGATION_NO.trim();

  const derived = computeDerivedFields(raw, raw, todayUtc);

  return {
    uid: `${sourceSheet}::${excelRow}`,
    sourceSheet,
    excelRow,
    recordType,
    investigationId,
    raw,
    display,
    derived,
  };
}
