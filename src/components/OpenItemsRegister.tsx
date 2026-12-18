import { formatDateDDMMMYYYY } from '../domain/parsing';
import type { QCRecord } from '../types/qc';

interface OpenItemsRegisterProps {
  records: QCRecord[];
  onSelectRecord: (record: QCRecord) => void;
}

function sortOpenRecords(records: QCRecord[]): QCRecord[] {
  return [...records].sort((a, b) => {
    const aOver = a.derived.daysOverdue;
    const bOver = b.derived.daysOverdue;

    if (aOver !== null && bOver !== null) {
      return bOver - aOver;
    }
    if (aOver !== null) return -1;
    if (bOver !== null) return 1;

    const aUntil = a.derived.daysUntilDue;
    const bUntil = b.derived.daysUntilDue;
    if (aUntil !== null && bUntil !== null) {
      return aUntil - bUntil;
    }
    if (aUntil !== null) return -1;
    if (bUntil !== null) return 1;

    return a.excelRow - b.excelRow;
  });
}

function renderStatusBadge(rec: QCRecord) {
  if (rec.derived.pastTcd && rec.derived.daysOverdue !== null) {
    return (
      <span className="inline-flex items-center rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800 tabular-nums dark:bg-red-950 dark:text-red-300">
        {rec.derived.daysOverdue} d overdue
      </span>
    );
  }
  if (rec.derived.dueSoon && rec.derived.daysUntilDue !== null) {
    return (
      <span className="inline-flex items-center rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 tabular-nums dark:bg-amber-950 dark:text-amber-300">
        due in {rec.derived.daysUntilDue} d
      </span>
    );
  }
  if (rec.derived.noDueDateRecorded) {
    return (
      <span className="inline-flex items-center rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
        No due date recorded
      </span>
    );
  }
  if (rec.derived.daysUntilDue !== null) {
    return (
      <span className="inline-flex items-center rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 tabular-nums dark:bg-slate-800 dark:text-slate-300">
        due in {rec.derived.daysUntilDue} d
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
      No due date recorded
    </span>
  );
}

export function OpenItemsRegister({
  records,
  onSelectRecord,
}: OpenItemsRegisterProps) {
  const openRecords = sortOpenRecords(
    records.filter((r) => r.derived.status === 'Open'),
  );

  return (
    <section
      aria-label="Open items register"
      className="rounded border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Open items register
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Sorted by days overdue descending · Click or press Enter on any row for full workbook record
          </p>
        </div>
        <span className="text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums">
          {openRecords.length} open
        </span>
      </div>

      {openRecords.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          No open investigations match the current filters.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                <th className="px-4 py-2.5 font-medium">ID</th>
                <th className="px-3 py-2.5 font-medium">Type</th>
                <th className="px-3 py-2.5 font-medium">Product</th>
                <th className="px-3 py-2.5 font-medium">Stage</th>
                <th className="px-3 py-2.5 font-medium">Market</th>
                <th className="px-3 py-2.5 font-medium">Login date</th>
                <th className="px-3 py-2.5 font-medium">
                  Effective due date (Derived)
                </th>
                <th className="px-4 py-2.5 font-medium">Due status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {openRecords.map((rec) => (
                <tr
                  key={rec.uid}
                  tabIndex={0}
                  role="button"
                  aria-label={`Open details for ${rec.investigationId}`}
                  onClick={() => onSelectRecord(rec)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectRecord(rec);
                    }
                  }}
                  className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 focus-visible:bg-blue-50 dark:focus-visible:bg-blue-950/40 focus-visible:outline-none"
                >
                  <td className="px-4 py-2.5 font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap tabular-nums">
                    {rec.investigationId}
                    <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                      R{rec.excelRow}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {rec.recordType}
                  </td>
                  <td className="px-3 py-2.5 text-slate-900 dark:text-slate-100 max-w-[240px] truncate">
                    {rec.display.PRODUCT_NAME}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {rec.derived.stageClass.isUnclassified
                      ? `Unclassified (${rec.derived.stageClass.rawValue})`
                      : rec.derived.stageClass.category}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {rec.derived.marketClass.isUnclassified
                      ? `Unclassified (${rec.derived.marketClass.rawValue})`
                      : rec.derived.marketClass.category}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                    {formatDateDDMMMYYYY(rec.derived.loginDate)}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                    {formatDateDDMMMYYYY(rec.derived.effectiveDueDate)}
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {renderStatusBadge(rec)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
