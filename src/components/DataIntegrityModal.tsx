import { X } from 'lucide-react';
import { useEffect } from 'react';
import { formatTimestampDDMMMYYYYHHMMSS } from '../domain/parsing';
import type { DataQualityReport, QCRecord } from '../types/qc';

interface DataIntegrityModalProps {
  open: boolean;
  report: DataQualityReport | null;
  lastSyncedAt: Date | null;
  recordByUid: Map<string, QCRecord>;
  onClose: () => void;
  onSelectRecord: (record: QCRecord) => void;
}

export function DataIntegrityModal({
  open,
  report,
  lastSyncedAt,
  recordByUid,
  onClose,
  onSelectRecord,
}: DataIntegrityModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Data integrity and provenance report"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-4xl flex-col rounded border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Data integrity & provenance
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Nothing is auto-corrected or silently dropped. Source workbook anomalies are listed below.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close data integrity report"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6 text-xs">
          {!report ? (
            <p className="text-slate-500 dark:text-slate-400">
              Not connected to the source workbook. Sign in and sync to view provenance and data quality checks.
            </p>
          ) : (
            <>
              {/* Source provenance summary */}
              <section className="rounded border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                  Workbook provenance
                </h3>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400">
                      Source file:{' '}
                    </span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {report.fileName}
                    </span>
                  </div>
                  <div className="tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">
                      Sync time:{' '}
                    </span>
                    <span className="font-medium text-slate-900 dark:text-slate-100">
                      {lastSyncedAt
                        ? formatTimestampDDMMMYYYYHHMMSS(lastSyncedAt)
                        : 'Not synced'}
                    </span>
                  </div>
                </div>

                <div className="mt-3 overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                        <th className="py-1.5 pr-3 font-medium">Type</th>
                        <th className="py-1.5 pr-3 font-medium">Sheet name</th>
                        <th className="py-1.5 pr-3 font-medium">Header row</th>
                        <th className="py-1.5 pr-3 font-medium">Used range rows</th>
                        <th className="py-1.5 pr-3 font-medium">Records loaded</th>
                        <th className="py-1.5 font-medium">Rows skipped</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 tabular-nums">
                      {report.sheetsRead.map((s) => (
                        <tr key={s.name}>
                          <td className="py-1.5 pr-3 font-medium">{s.type}</td>
                          <td className="py-1.5 pr-3">{s.name}</td>
                          <td className="py-1.5 pr-3">Row {s.headerRow}</td>
                          <td className="py-1.5 pr-3">{s.totalRowsUsedRange}</td>
                          <td className="py-1.5 pr-3 font-medium">
                            {s.recordsLoaded}
                          </td>
                          <td className="py-1.5">{s.rowsSkipped}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Checks list */}
              <section>
                <h3 className="mb-2 font-semibold text-slate-900 dark:text-slate-100">
                  GMP data-quality checks ({report.totalIssuesCount} total flags)
                </h3>
                <div className="divide-y divide-slate-200 rounded border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {report.checks.map((check) => (
                    <div key={check.id} className="p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-900 dark:text-slate-100">
                          {check.label}
                        </span>
                        <span
                          className={`inline-flex items-center rounded px-2 py-0.5 font-semibold tabular-nums ${
                            check.count > 0
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                          }`}
                        >
                          {check.count}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        Rule: {check.rule}
                      </p>

                      {check.unclassifiedValues &&
                        check.unclassifiedValues.length > 0 && (
                          <div className="mt-2 rounded bg-slate-50 p-2 text-[11px] dark:bg-slate-900">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              Unclassified values encountered (as entered):
                            </span>
                            {check.unclassifiedValues.map((uv) => (
                              <div key={uv.field} className="mt-0.5 text-slate-600 dark:text-slate-400">
                                {uv.field}: {uv.values.map((v) => `"${v}"`).join(', ')}
                              </div>
                            ))}
                          </div>
                        )}

                      {check.affectedRecords.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {check.affectedRecords.map((item, idx) => {
                            const linked = recordByUid.get(item.uid);
                            return linked ? (
                              <button
                                key={`${item.uid}-${idx}`}
                                type="button"
                                onClick={() => onSelectRecord(linked)}
                                className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] text-blue-700 hover:border-blue-400 hover:underline dark:border-slate-700 dark:bg-slate-900 dark:text-blue-400"
                              >
                                {item.id}
                                {item.detail ? ` (${item.detail})` : ''}
                              </button>
                            ) : (
                              <span
                                key={`${item.uid}-${idx}`}
                                className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                              >
                                {item.id}
                                {item.detail ? ` (${item.detail})` : ''}
                              </span>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* Skipped rows */}
              <section>
                <h3 className="mb-2 font-semibold text-slate-900 dark:text-slate-100">
                  Non-empty rows skipped ({report.skippedRows.length})
                </h3>
                {report.skippedRows.length === 0 ? (
                  <p className="text-slate-500 dark:text-slate-400">
                    No non-empty rows were skipped. (Fully blank rows are ignored per workbook parsing rules.)
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded border border-slate-200 dark:border-slate-800">
                    <table className="w-full border-collapse text-left">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                          <th className="px-3 py-2 font-medium">Sheet</th>
                          <th className="px-3 py-2 font-medium">Excel row</th>
                          <th className="px-3 py-2 font-medium">Reason</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {report.skippedRows.map((sr, i) => (
                          <tr key={`${sr.sheetName}-${sr.excelRow}-${i}`}>
                            <td className="px-3 py-1.5">{sr.sheetName}</td>
                            <td className="px-3 py-1.5 tabular-nums">
                              Row {sr.excelRow}
                            </td>
                            <td className="px-3 py-1.5 text-slate-700 dark:text-slate-300">
                              {sr.reason}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
