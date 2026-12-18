import { X } from 'lucide-react';
import { useEffect } from 'react';
import { EXPECTED_COLUMNS, FORMULA_DOCS } from '../domain/constants';
import { formatDateDDMMMYYYY, isEmptyToken } from '../domain/parsing';
import type { ExpectedColumnKey, QCRecord } from '../types/qc';
import { FormulaTooltip } from './FormulaTooltip';

interface RecordDetailDrawerProps {
  record: QCRecord | null;
  onClose: () => void;
}

const DATE_COLUMN_KEYS = new Set<ExpectedColumnKey>([
  'LOGIN_DATE',
  'TCD',
  'EXTENSION_DATE_1',
  'EXTENSION_DATE_2',
  'CLOSURE_DATE',
]);

export function RecordDetailDrawer({
  record,
  onClose,
}: RecordDetailDrawerProps) {
  useEffect(() => {
    if (!record) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [record, onClose]);

  if (!record) return null;

  const formatRawOrDate = (key: ExpectedColumnKey, rawVal: string): string => {
    if (isEmptyToken(rawVal)) {
      return rawVal === '' ? 'Not recorded (empty)' : `Not recorded (raw: "${rawVal}")`;
    }
    if (key === 'LOGIN_DATE') {
      return record.derived.loginDate
        ? `${formatDateDDMMMYYYY(record.derived.loginDate)} (raw: ${rawVal})`
        : `${rawVal} [Unparseable date]`;
    }
    if (key === 'TCD') {
      return record.derived.tcdDate
        ? `${formatDateDDMMMYYYY(record.derived.tcdDate)} (raw: ${rawVal})`
        : `${rawVal} [Unparseable date]`;
    }
    if (key === 'EXTENSION_DATE_1') {
      return record.derived.extDate1
        ? `${formatDateDDMMMYYYY(record.derived.extDate1)} (raw: ${rawVal})`
        : `${rawVal} [Unparseable date]`;
    }
    if (key === 'EXTENSION_DATE_2') {
      return record.derived.extDate2
        ? `${formatDateDDMMMYYYY(record.derived.extDate2)} (raw: ${rawVal})`
        : `${rawVal} [Unparseable date]`;
    }
    if (key === 'CLOSURE_DATE') {
      return record.derived.closureDate
        ? `${formatDateDDMMMYYYY(record.derived.closureDate)} (raw: ${rawVal})`
        : `${rawVal} [Unparseable date]`;
    }
    return rawVal;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`Record details for ${record.investigationId}`}
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {record.investigationId}
              </h2>
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                {record.recordType}
              </span>
              {record.derived.status === 'Closed' && (
                <span className="inline-flex items-center rounded bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800 dark:bg-green-950 dark:text-green-300">
                  Closed
                </span>
              )}
              {record.derived.status === 'Open' && record.derived.pastTcd && (
                <span className="inline-flex items-center rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800 tabular-nums dark:bg-red-950 dark:text-red-300">
                  {record.derived.daysOverdue} d overdue
                </span>
              )}
              {record.derived.status === 'Open' && record.derived.dueSoon && (
                <span className="inline-flex items-center rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 tabular-nums dark:bg-amber-950 dark:text-amber-300">
                  due in {record.derived.daysUntilDue} d
                </span>
              )}
              {record.derived.status === 'Open' &&
                record.derived.noDueDateRecorded && (
                  <span className="inline-flex items-center rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    No due date recorded
                  </span>
                )}
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              Source sheet: <span className="font-medium">{record.sourceSheet}</span> · Excel row:{' '}
              <span className="font-medium">{record.excelRow}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close record drawer"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {/* Derived Summary */}
          <section className="rounded border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Derived fields (computed read-only)
            </h3>
            <dl className="mt-2.5 grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  Derived Status
                </dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {record.derived.status}
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-1 text-slate-500 dark:text-slate-400">
                  <span>Effective due date (Derived)</span>
                  <FormulaTooltip formula={FORMULA_DOCS.effectiveDueDate} />
                </dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatDateDDMMMYYYY(record.derived.effectiveDueDate)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  Raw TCD / Ext 1 / Ext 2
                </dt>
                <dd className="text-slate-800 dark:text-slate-200 tabular-nums">
                  {formatDateDDMMMYYYY(record.derived.tcdDate)} ·{' '}
                  {formatDateDDMMMYYYY(record.derived.extDate1)} ·{' '}
                  {formatDateDDMMMYYYY(record.derived.extDate2)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  {record.derived.status === 'Closed'
                    ? 'Days to close (Derived)'
                    : 'Age of open record (Derived)'}
                </dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {record.derived.status === 'Closed'
                    ? record.derived.daysToClose !== null
                      ? `${record.derived.daysToClose} days`
                      : 'Not recorded'
                    : record.derived.ageOfOpenDays !== null
                    ? `${record.derived.ageOfOpenDays} days (${record.derived.ageBucket})`
                    : 'Not recorded'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  OOS Type (Normalized)
                </dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100">
                  {record.derived.oosType === 'Not recorded'
                    ? 'Not yet concluded / not recorded'
                    : record.derived.oosType}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500 dark:text-slate-400">
                  Extracted CAPA numbers (Derived)
                </dt>
                <dd className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                  {record.derived.capaNumbers.length > 0
                    ? record.derived.capaNumbers.join(', ')
                    : record.derived.hasCapaText
                    ? 'CAPA number not found in text'
                    : 'Not recorded'}
                </dd>
              </div>
            </dl>
          </section>

          {/* Split Batch & AR chips + raw text */}
          {(record.derived.batchTokens.length > 0 ||
            record.derived.arTokens.length > 0) && (
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded border border-slate-200 p-3 dark:border-slate-800">
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  Batch numbers (split tokens)
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {record.derived.batchTokens.length > 0 ? (
                    record.derived.batchTokens.map((token, idx) => (
                      <span
                        key={`${token}-${idx}`}
                        className="inline-flex rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-xs text-slate-800 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        {token}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500">Not recorded</span>
                  )}
                </div>
                <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Raw cell: {record.raw.BATCH_NO || '(empty)'}
                </div>
              </div>

              <div className="rounded border border-slate-200 p-3 dark:border-slate-800">
                <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
                  AR numbers (split tokens)
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {record.derived.arTokens.length > 0 ? (
                    record.derived.arTokens.map((token, idx) => (
                      <span
                        key={`${token}-${idx}`}
                        className="inline-flex rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-xs text-slate-800 tabular-nums dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                      >
                        {token}
                      </span>
                    ))
                  ) : (
                    <span className="text-xs text-slate-500">Not recorded</span>
                  )}
                </div>
                <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Raw cell: {record.raw.AR_NO || '(empty)'}
                </div>
              </div>
            </section>
          )}

          {/* Complete Raw Workbook Fields */}
          <section>
            <h3 className="mb-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
              Complete raw workbook fields (as entered)
            </h3>
            <div className="divide-y divide-slate-200 rounded border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
              {EXPECTED_COLUMNS.map((col) => {
                const rawVal = record.raw[col.key] ?? '';
                const empty = isEmptyToken(rawVal);
                const formatted = DATE_COLUMN_KEYS.has(col.key)
                  ? formatRawOrDate(col.key, rawVal)
                  : empty
                  ? rawVal === ''
                    ? 'Not recorded'
                    : `Not recorded (raw: "${rawVal}")`
                  : rawVal;

                return (
                  <div
                    key={col.key}
                    className="grid grid-cols-1 gap-1 px-3 py-2 text-xs sm:grid-cols-3 sm:gap-3"
                  >
                    <div className="font-medium text-slate-600 dark:text-slate-400">
                      {col.label}
                    </div>
                    <div
                      className={`sm:col-span-2 whitespace-pre-wrap break-words ${
                        empty
                          ? 'text-slate-400 dark:text-slate-500'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {formatted}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
