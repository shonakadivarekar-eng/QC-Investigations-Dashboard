import { EXPECTED_COLUMNS } from './constants';
import { formatDateDDMMMYYYY } from './parsing';
import type { QCRecord } from '../types/qc';

function escapeCsvCell(value: string): string {
  if (
    value.includes('"') ||
    value.includes(',') ||
    value.includes('\n') ||
    value.includes('\r')
  ) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Generates an RFC 4180 CSV export of the currently filtered records containing
 * provenance, exact workbook column headers (raw values), and clearly labelled derived fields.
 */
export function buildFilteredRecordsCsv(records: QCRecord[]): string {
  const headers: string[] = [
    'SOURCE SHEET',
    'EXCEL ROW',
    'RECORD TYPE',
    ...EXPECTED_COLUMNS.map((c) => c.label),
    'Derived: Status',
    'Derived: Login Date (dd-MMM-yyyy)',
    'Derived: Effective Due Date (dd-MMM-yyyy)',
    'Derived: Past TCD',
    'Derived: Days Overdue',
    'Derived: Due Soon (<=7d)',
    'Derived: Days To Close',
    'Derived: Age of Open Record (Days)',
    'Derived: OOS Type Normalized',
    'Derived: Stage Classification',
    'Derived: Market Classification',
    'Derived: Type of Error Classification',
    'Derived: Extracted CAPA Numbers',
  ];

  const lines: string[] = [headers.map(escapeCsvCell).join(',')];

  for (const rec of records) {
    const row: string[] = [
      rec.sourceSheet,
      String(rec.excelRow),
      rec.recordType,
      ...EXPECTED_COLUMNS.map((col) => rec.raw[col.key] ?? ''),
      rec.derived.status,
      formatDateDDMMMYYYY(rec.derived.loginDate),
      formatDateDDMMMYYYY(rec.derived.effectiveDueDate),
      rec.derived.pastTcd ? 'Yes' : 'No',
      rec.derived.daysOverdue !== null ? String(rec.derived.daysOverdue) : '',
      rec.derived.dueSoon ? 'Yes' : 'No',
      rec.derived.daysToClose !== null ? String(rec.derived.daysToClose) : '',
      rec.derived.ageOfOpenDays !== null ? String(rec.derived.ageOfOpenDays) : '',
      rec.derived.oosType,
      rec.derived.stageClass.category,
      rec.derived.marketClass.category,
      rec.derived.errorTypeClass.category,
      rec.derived.capaNumbers.join('; '),
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  }

  return lines.join('\r\n');
}
