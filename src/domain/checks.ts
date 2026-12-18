import { isEmptyToken } from './parsing';
import type {
  DataQualityCheck,
  DataQualityReport,
  MissingColumnWarning,
  QCRecord,
  SheetReadSummary,
  SkippedRow,
} from '../types/qc';

/**
 * Rule: Evaluates all GMP data-quality and provenance checks across loaded records
 * without auto-correcting or suppressing any anomaly.
 */
export function runDataQualityChecks(
  records: QCRecord[],
  fileName: string,
  sheetsRead: SheetReadSummary[],
  missingColumns: MissingColumnWarning[],
  skippedRows: SkippedRow[],
): DataQualityReport {
  // 1. Duplicate investigation IDs (excluding missing IDs)
  const idOccurrences = new Map<string, QCRecord[]>();
  for (const rec of records) {
    if (!isEmptyToken(rec.raw.INVESTIGATION_NO)) {
      const key = rec.raw.INVESTIGATION_NO.trim().toLowerCase();
      const list = idOccurrences.get(key) ?? [];
      list.push(rec);
      idOccurrences.set(key, list);
    }
  }
  const duplicateAffected: { uid: string; id: string; detail?: string }[] = [];
  for (const group of idOccurrences.values()) {
    if (group.length > 1) {
      for (const rec of group) {
        duplicateAffected.push({
          uid: rec.uid,
          id: rec.investigationId,
          detail: `${rec.sourceSheet} Row ${rec.excelRow}`,
        });
      }
    }
  }

  // 2. Missing or unparseable LOGIN DATE
  const missingLogin = records
    .filter((r) => r.derived.loginDateMissingOrUnparseable)
    .map((r) => ({
      uid: r.uid,
      id: r.investigationId,
      detail: isEmptyToken(r.raw.LOGIN_DATE)
        ? 'Missing LOGIN DATE'
        : `Unparseable: "${r.raw.LOGIN_DATE}"`,
    }));

  // 3. CLOSURE DATE earlier than LOGIN DATE
  const closureBeforeLogin = records
    .filter((r) => r.derived.closureBeforeLogin)
    .map((r) => ({
      uid: r.uid,
      id: r.investigationId,
      detail: `${r.sourceSheet} Row ${r.excelRow}`,
    }));

  // 4. Closed record without CLOSURE DATE, or Open record that has a CLOSURE DATE
  const statusClosureMismatch = records
    .filter((r) => {
      if (r.derived.status === 'Closed' && r.derived.closureDate === null) {
        return true;
      }
      if (r.derived.status === 'Open' && !isEmptyToken(r.raw.CLOSURE_DATE)) {
        return true;
      }
      return false;
    })
    .map((r) => ({
      uid: r.uid,
      id: r.investigationId,
      detail:
        r.derived.status === 'Closed'
          ? 'Closed without valid CLOSURE DATE'
          : 'Open record has CLOSURE DATE value',
    }));

  // 5. Open record without any due date
  const openWithoutDueDate = records
    .filter((r) => r.derived.status === 'Open' && r.derived.noDueDateRecorded)
    .map((r) => ({
      uid: r.uid,
      id: r.investigationId,
      detail: `${r.sourceSheet} Row ${r.excelRow}`,
    }));

  // 6. Missing PRODUCT NAME, STAGE or ANALYST NAME
  const missingCoreMetadata = records
    .filter(
      (r) =>
        isEmptyToken(r.raw.PRODUCT_NAME) ||
        isEmptyToken(r.raw.STAGE) ||
        isEmptyToken(r.raw.ANALYST_NAME),
    )
    .map((r) => {
      const missing: string[] = [];
      if (isEmptyToken(r.raw.PRODUCT_NAME)) missing.push('PRODUCT NAME');
      if (isEmptyToken(r.raw.STAGE)) missing.push('STAGE');
      if (isEmptyToken(r.raw.ANALYST_NAME)) missing.push('ANALYST NAME');
      return {
        uid: r.uid,
        id: r.investigationId,
        detail: `Missing: ${missing.join(', ')}`,
      };
    });

  // 7. Unclassified STAGE / Market / TYPE OF ERROR values
  const unclassifiedAffected: { uid: string; id: string; detail?: string }[] = [];
  const unclassifiedStageVals = new Set<string>();
  const unclassifiedMarketVals = new Set<string>();
  const unclassifiedErrorVals = new Set<string>();

  for (const r of records) {
    const parts: string[] = [];
    if (r.derived.stageClass.isUnclassified) {
      parts.push(`STAGE: "${r.derived.stageClass.rawValue}"`);
      unclassifiedStageVals.add(r.derived.stageClass.rawValue);
    }
    if (r.derived.marketClass.isUnclassified) {
      parts.push(`Market: "${r.derived.marketClass.rawValue}"`);
      unclassifiedMarketVals.add(r.derived.marketClass.rawValue);
    }
    if (r.derived.errorTypeClass.isUnclassified) {
      parts.push(`TYPE OF ERROR: "${r.derived.errorTypeClass.rawValue}"`);
      unclassifiedErrorVals.add(r.derived.errorTypeClass.rawValue);
    }
    if (parts.length > 0) {
      unclassifiedAffected.push({
        uid: r.uid,
        id: r.investigationId,
        detail: parts.join(' · '),
      });
    }
  }

  const unclassifiedValues: { field: string; values: string[] }[] = [];
  if (unclassifiedStageVals.size > 0) {
    unclassifiedValues.push({
      field: 'STAGE',
      values: Array.from(unclassifiedStageVals).sort(),
    });
  }
  if (unclassifiedMarketVals.size > 0) {
    unclassifiedValues.push({
      field: 'Market',
      values: Array.from(unclassifiedMarketVals).sort(),
    });
  }
  if (unclassifiedErrorVals.size > 0) {
    unclassifiedValues.push({
      field: 'TYPE OF ERROR',
      values: Array.from(unclassifiedErrorVals).sort(),
    });
  }

  // 8. Missing expected columns
  const totalMissingCols = missingColumns.reduce(
    (sum, item) => sum + item.columns.length,
    0,
  );

  const checks: DataQualityCheck[] = [
    {
      id: 'duplicate-ids',
      label: 'Duplicate investigation IDs',
      rule: 'Non-empty OOS NO / OOT NO appearing more than once across loaded sheets.',
      count: duplicateAffected.length,
      affectedRecords: duplicateAffected,
    },
    {
      id: 'missing-login-date',
      label: 'Missing or unparseable LOGIN DATE',
      rule: 'LOGIN DATE is empty or cannot be parsed as an Excel serial or ISO date.',
      count: missingLogin.length,
      affectedRecords: missingLogin,
    },
    {
      id: 'closure-before-login',
      label: 'CLOSURE DATE earlier than LOGIN DATE',
      rule: 'Both LOGIN DATE and CLOSURE DATE are valid, with CLOSURE DATE < LOGIN DATE.',
      count: closureBeforeLogin.length,
      affectedRecords: closureBeforeLogin,
    },
    {
      id: 'status-closure-mismatch',
      label: 'Closed without CLOSURE DATE, or Open with CLOSURE DATE',
      rule: 'Status is Closed with invalid/missing CLOSURE DATE, or Status is Open with non-empty CLOSURE DATE.',
      count: statusClosureMismatch.length,
      affectedRecords: statusClosureMismatch,
    },
    {
      id: 'open-no-due-date',
      label: 'Open record without any due date',
      rule: 'Status is Open and TCD, EXTENSION DATE 1, and EXTENSION DATE 2 are all missing or unparseable.',
      count: openWithoutDueDate.length,
      affectedRecords: openWithoutDueDate,
    },
    {
      id: 'missing-core-metadata',
      label: 'Missing PRODUCT NAME, STAGE or ANALYST NAME',
      rule: 'One or more of PRODUCT NAME, STAGE, or ANALYST NAME is empty or an empty token.',
      count: missingCoreMetadata.length,
      affectedRecords: missingCoreMetadata,
    },
    {
      id: 'unclassified-values',
      label: 'Unclassified STAGE / Market / TYPE OF ERROR values',
      rule: 'Non-empty value not present in the controlled master list (case-insensitive).',
      count: unclassifiedAffected.length,
      affectedRecords: unclassifiedAffected,
      unclassifiedValues,
    },
    {
      id: 'missing-expected-columns',
      label: 'Missing expected columns',
      rule: 'Expected workbook column header not matched in worksheet header row.',
      count: totalMissingCols,
      affectedRecords: missingColumns.map((m) => ({
        uid: `sheet::${m.sheetName}`,
        id: m.sheetName,
        detail: m.columns.join(', '),
      })),
    },
  ];

  const totalIssuesCount = checks.reduce((sum, c) => sum + c.count, 0);

  return {
    fileName,
    sheetsRead,
    missingColumns,
    skippedRows,
    checks,
    totalIssuesCount,
  };
}
