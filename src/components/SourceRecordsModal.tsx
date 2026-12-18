import { X } from 'lucide-react';
import { useEffect } from 'react';
import { formatDateDDMMMYYYY } from '../domain/parsing';
import type { QCRecord, SourceRecordsContext } from '../types/qc';

interface SourceRecordsModalProps {
  context: SourceRecordsContext | null;
  onClose: () => void;
  onSelectRecord: (record: QCRecord) => void;
}

export function SourceRecordsModal({
  context,
  onClose,
  onSelectRecord,
}: SourceRecordsModalProps) {
  useEffect(() => {
    if (!context) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [context, onClose]);

  if (!context) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/40 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label={`Source records: ${context.title}`}
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-4xl flex-col rounded border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Source records · {context.title}
            </h2>
            {context.subtitle && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {context.subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close source records panel"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-auto">
          {context.records.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No contributing records.
            </div>
          ) : (
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
                  <th className="px-4 py-2 font-medium">ID</th>
                  <th className="px-3 py-2 font-medium">Type</th>
                  <th className="px-3 py-2 font-medium">Product</th>
                  <th className="px-3 py-2 font-medium">Source sheet</th>
                  <th className="px-3 py-2 font-medium">Excel row</th>
                  <th className="px-3 py-2 font-medium">Login date</th>
                  <th className="px-4 py-2 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {context.records.map((rec) => (
                  <tr
                    key={rec.uid}
                    tabIndex={0}
                    role="button"
                    onClick={() => onSelectRecord(rec)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectRecord(rec);
                      }
                    }}
                    className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900 focus-visible:bg-blue-50 dark:focus-visible:bg-blue-950/40 focus-visible:outline-none"
                  >
                    <td className="px-4 py-2 font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap tabular-nums">
                      {rec.investigationId}
                    </td>
                    <td className="px-3 py-2 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {rec.recordType}
                    </td>
                    <td className="px-3 py-2 text-slate-900 dark:text-slate-100 max-w-[240px] truncate">
                      {rec.display.PRODUCT_NAME}
                    </td>
                    <td className="px-3 py-2 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {rec.sourceSheet}
                    </td>
                    <td className="px-3 py-2 text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                      {rec.excelRow}
                    </td>
                    <td className="px-3 py-2 text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                      {formatDateDDMMMYYYY(rec.derived.loginDate)}
                    </td>
                    <td className="px-4 py-2 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {rec.derived.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
