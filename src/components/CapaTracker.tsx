import { formatDateDDMMMYYYY } from '../domain/parsing';
import type { QCRecord } from '../types/qc';

interface CapaTrackerProps {
  records: QCRecord[];
  onSelectRecord: (record: QCRecord) => void;
}

export function CapaTracker({ records, onSelectRecord }: CapaTrackerProps) {
  const capaRecords = records.filter((r) => r.derived.hasCapaText);

  return (
    <section
      aria-label="CAPA tracker"
      className="rounded border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            CAPA tracker
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Records with text in &quot;CAPA and Learnings&quot; · Extracted using E1-CAPA-\d&#123;2&#125;-\d&#123;4&#125; · Click row for raw text
          </p>
        </div>
        <span className="text-xs font-medium text-slate-600 dark:text-slate-400 tabular-nums">
          {capaRecords.length} records
        </span>
      </div>

      {capaRecords.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          No filtered records contain text in &quot;CAPA and Learnings&quot;.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-400">
                <th className="px-4 py-2.5 font-medium">CAPA number (Derived)</th>
                <th className="px-3 py-2.5 font-medium">Investigation ID</th>
                <th className="px-3 py-2.5 font-medium">Type</th>
                <th className="px-3 py-2.5 font-medium">Product</th>
                <th className="px-3 py-2.5 font-medium">Closure date</th>
                <th className="px-4 py-2.5 font-medium">
                  CAPA and Learnings (raw excerpt)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {capaRecords.map((rec) => (
                <tr
                  key={rec.uid}
                  tabIndex={0}
                  role="button"
                  aria-label={`Open CAPA details for ${rec.investigationId}`}
                  onClick={() => onSelectRecord(rec)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelectRecord(rec);
                    }
                  }}
                  className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60 focus-visible:bg-blue-50 dark:focus-visible:bg-blue-950/40 focus-visible:outline-none"
                >
                  <td className="px-4 py-2.5 whitespace-nowrap tabular-nums">
                    {rec.derived.capaNumbers.length > 0 ? (
                      <span className="font-medium text-slate-900 dark:text-slate-100">
                        {rec.derived.capaNumbers.join(', ')}
                      </span>
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">
                        CAPA number not found in text
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 font-medium text-blue-700 dark:text-blue-400 whitespace-nowrap tabular-nums">
                    {rec.investigationId}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {rec.recordType}
                  </td>
                  <td className="px-3 py-2.5 text-slate-900 dark:text-slate-100 max-w-[200px] truncate">
                    {rec.display.PRODUCT_NAME}
                  </td>
                  <td className="px-3 py-2.5 text-slate-700 dark:text-slate-300 whitespace-nowrap tabular-nums">
                    {formatDateDDMMMYYYY(rec.derived.closureDate)}
                  </td>
                  <td className="px-4 py-2.5 text-slate-700 dark:text-slate-300 max-w-[380px]">
                    <div className="line-clamp-2 whitespace-pre-wrap">
                      {rec.raw.CAPA_AND_LEARNINGS}
                    </div>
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
