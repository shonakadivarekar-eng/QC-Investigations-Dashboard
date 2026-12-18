import { FORMULA_DOCS } from '../domain/constants';
import {
  computeInvalidatedStats,
  computeMonthOverMonth,
  computeTurnaroundStats,
} from '../domain/stats';
import type { FilterState, QCRecord, SourceRecordsContext } from '../types/qc';
import { FormulaTooltip } from './FormulaTooltip';

interface KpiStripProps {
  filteredRecords: QCRecord[];
  allRecords: QCRecord[];
  filters: FilterState;
  onShowRecords: (ctx: SourceRecordsContext) => void;
}

export function KpiStrip({
  filteredRecords,
  allRecords,
  filters,
  onShowRecords,
}: KpiStripProps) {
  const oosCount = filteredRecords.filter((r) => r.recordType === 'OOS').length;
  const ootCount = filteredRecords.filter((r) => r.recordType === 'OOT').length;

  const openRecords = filteredRecords.filter((r) => r.derived.status === 'Open');
  const pastTcdRecords = filteredRecords.filter((r) => r.derived.pastTcd);
  const dueSoonCount = filteredRecords.filter((r) => r.derived.dueSoon).length;

  const invalidated = computeInvalidatedStats(filteredRecords);
  const turnaround = computeTurnaroundStats(filteredRecords);

  const totalMom = computeMonthOverMonth(allRecords, filters);
  const openMom = computeMonthOverMonth(
    allRecords,
    filters,
    (r) => r.derived.status === 'Open',
  );
  const pastTcdMom = computeMonthOverMonth(
    allRecords,
    filters,
    (r) => r.derived.pastTcd,
  );

  return (
    <section
      aria-label="Key performance indicators"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
    >
      {/* 1. Total */}
      <div
        role="button"
        tabIndex={0}
        onClick={() =>
          onShowRecords({
            title: 'Total filtered investigations',
            subtitle: `${filteredRecords.length} records (OOS: ${oosCount}, OOT: ${ootCount})`,
            records: filteredRecords,
          })
        }
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onShowRecords({
              title: 'Total filtered investigations',
              subtitle: `${filteredRecords.length} records (OOS: ${oosCount}, OOT: ${ootCount})`,
              records: filteredRecords,
            });
          }
        }}
        className="cursor-pointer rounded border border-slate-200 bg-white p-4 text-left hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-600 focus-visible:outline-2 focus-visible:outline-blue-600 print-avoid-break"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Total investigations
          </span>
          <FormulaTooltip formula={FORMULA_DOCS.total} />
        </div>
        <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
          {filteredRecords.length}
        </div>
        <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          OOS: {oosCount} · OOT: {ootCount}
        </div>
        <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          {totalMom.label}
        </div>
      </div>

      {/* 2. Open */}
      <div
        role="button"
        tabIndex={0}
        onClick={() =>
          onShowRecords({
            title: 'Open investigations',
            subtitle: `${openRecords.length} records with Derived Status = "Open"`,
            records: openRecords,
          })
        }
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onShowRecords({
              title: 'Open investigations',
              subtitle: `${openRecords.length} records with Derived Status = "Open"`,
              records: openRecords,
            });
          }
        }}
        className="cursor-pointer rounded border border-slate-200 bg-white p-4 text-left hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-600 focus-visible:outline-2 focus-visible:outline-blue-600 print-avoid-break"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Open <span className="text-[11px] text-slate-400">(Derived)</span>
          </span>
          <FormulaTooltip formula={FORMULA_DOCS.open} />
        </div>
        <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
          {openRecords.length}
        </div>
        <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          OOS: {openRecords.filter((r) => r.recordType === 'OOS').length} · OOT:{' '}
          {openRecords.filter((r) => r.recordType === 'OOT').length}
        </div>
        <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          {openMom.label}
        </div>
      </div>

      {/* 3. Past TCD */}
      <div
        role="button"
        tabIndex={0}
        onClick={() =>
          onShowRecords({
            title: 'Past TCD investigations',
            subtitle: `${pastTcdRecords.length} open records past effective due date`,
            records: pastTcdRecords,
          })
        }
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onShowRecords({
              title: 'Past TCD investigations',
              subtitle: `${pastTcdRecords.length} open records past effective due date`,
              records: pastTcdRecords,
            });
          }
        }}
        className={`cursor-pointer rounded border p-4 text-left focus-visible:outline-2 focus-visible:outline-blue-600 print-avoid-break ${
          pastTcdRecords.length > 0
            ? 'border-red-300 bg-white hover:border-red-500 dark:border-red-900 dark:bg-slate-900 dark:hover:border-red-700'
            : 'border-slate-200 bg-white hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-600'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Past TCD <span className="text-[11px] text-slate-400">(Derived)</span>
          </span>
          <FormulaTooltip formula={FORMULA_DOCS.pastTcd} />
        </div>
        <div
          className={`mt-2 text-2xl font-semibold tabular-nums ${
            pastTcdRecords.length > 0
              ? 'text-red-700 dark:text-red-400'
              : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {pastTcdRecords.length}
        </div>
        <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          Due within 7d:{' '}
          <span
            className={
              dueSoonCount > 0
                ? 'font-medium text-amber-700 dark:text-amber-400'
                : ''
            }
          >
            {dueSoonCount}
          </span>
        </div>
        <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          {pastTcdMom.label}
        </div>
      </div>

      {/* 4. Invalidated */}
      <div
        role="button"
        tabIndex={0}
        onClick={() =>
          onShowRecords({
            title: 'Invalidated investigations',
            subtitle: `${invalidated.invalidCount} Invalid out of ${invalidated.concludedTotal} concluded (Valid + Invalid)`,
            records: invalidated.concludedRecords,
          })
        }
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onShowRecords({
              title: 'Invalidated investigations',
              subtitle: `${invalidated.invalidCount} Invalid out of ${invalidated.concludedTotal} concluded (Valid + Invalid)`,
              records: invalidated.concludedRecords,
            });
          }
        }}
        className="cursor-pointer rounded border border-slate-200 bg-white p-4 text-left hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-600 focus-visible:outline-2 focus-visible:outline-blue-600 print-avoid-break"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Invalidated <span className="text-[11px] text-slate-400">(Derived)</span>
          </span>
          <FormulaTooltip formula={FORMULA_DOCS.invalidated} />
        </div>
        <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
          {invalidated.concludedTotal > 0
            ? `${invalidated.invalidCount} of ${invalidated.concludedTotal}`
            : '0 of 0'}
        </div>
        <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          {invalidated.percentage !== null
            ? `${invalidated.percentage.toFixed(1)}% invalidated`
            : 'No concluded records'}
        </div>
        <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          Not recorded: {invalidated.notRecordedCount}
        </div>
      </div>

      {/* 5. Average days to close */}
      <div
        role="button"
        tabIndex={0}
        onClick={() =>
          onShowRecords({
            title: 'Closed records included in days-to-close calculation',
            subtitle: `Sample size n = ${turnaround.n} closed records with valid LOGIN DATE and CLOSURE DATE`,
            records: turnaround.records,
          })
        }
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onShowRecords({
              title: 'Closed records included in days-to-close calculation',
              subtitle: `Sample size n = ${turnaround.n} closed records with valid LOGIN DATE and CLOSURE DATE`,
              records: turnaround.records,
            });
          }
        }}
        className="cursor-pointer rounded border border-slate-200 bg-white p-4 text-left hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-blue-600 focus-visible:outline-2 focus-visible:outline-blue-600 print-avoid-break"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
            Average days to close{' '}
            <span className="text-[11px] text-slate-400">(Derived)</span>
          </span>
          <FormulaTooltip formula={FORMULA_DOCS.avgDaysToClose} />
        </div>
        <div className="mt-2 flex items-baseline gap-2">
          <span className="text-2xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
            {turnaround.avg !== null ? `${turnaround.avg.toFixed(1)} d` : '—'}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            n = {turnaround.n}
          </span>
        </div>
        <div className="mt-1 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
          {turnaround.median !== null
            ? `Median: ${turnaround.median.toFixed(1)} d`
            : 'No closed sample'}
        </div>
        <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          {turnaround.min !== null && turnaround.max !== null
            ? `Min: ${turnaround.min} d · Max: ${turnaround.max} d`
            : 'Min / Max: —'}
        </div>
      </div>
    </section>
  );
}
