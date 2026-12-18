import { RotateCcw, X } from 'lucide-react';
import {
  MARKET_MASTER_LIST,
  STAGE_MASTER_LIST,
} from '../domain/constants';
import { isEmptyToken } from '../domain/parsing';
import type {
  DerivedStatus,
  FilterState,
  OosConclusion,
  QCRecord,
  RecordType,
} from '../types/qc';

interface FilterBarProps {
  filters: FilterState;
  allRecords: QCRecord[];
  filteredCount: number;
  onChange: (next: FilterState) => void;
  onReset: () => void;
}

export function FilterBar({
  filters,
  allRecords,
  filteredCount,
  onChange,
  onReset,
}: FilterBarProps) {
  const stageOptions = Array.from(
    new Set([
      ...STAGE_MASTER_LIST,
      ...allRecords.map((r) => r.derived.stageClass.category),
    ]),
  ).sort();

  const marketOptions = Array.from(
    new Set([
      ...MARKET_MASTER_LIST,
      ...allRecords.map((r) => r.derived.marketClass.category),
    ]),
  ).sort();

  const productOptions = Array.from(
    new Set(
      allRecords.map((r) =>
        isEmptyToken(r.raw.PRODUCT_NAME)
          ? 'Not recorded'
          : r.raw.PRODUCT_NAME.trim(),
      ),
    ),
  ).sort();

  const analystOptions = Array.from(
    new Set(
      allRecords.map((r) =>
        isEmptyToken(r.raw.ANALYST_NAME)
          ? 'Not recorded'
          : r.raw.ANALYST_NAME.trim(),
      ),
    ),
  ).sort();

  const update = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    onChange({ ...filters, [key]: value });
  };

  const hasMonthFilter = Boolean(filters.monthFrom || filters.monthTo);

  return (
    <section
      aria-label="Investigation filters"
      className="rounded border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 no-print"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5">
        <div>
          <label
            htmlFor="filter-month-from"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Login month from
          </label>
          <input
            id="filter-month-from"
            type="month"
            value={filters.monthFrom}
            onChange={(e) => update('monthFrom', e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="filter-month-to"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Login month to
          </label>
          <input
            id="filter-month-to"
            type="month"
            value={filters.monthTo}
            onChange={(e) => update('monthTo', e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 tabular-nums dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div>
          <label
            htmlFor="filter-type"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Type
          </label>
          <select
            id="filter-type"
            value={filters.type}
            onChange={(e) =>
              update('type', e.target.value as 'All' | RecordType)
            }
            className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="All">All</option>
            <option value="OOS">OOS</option>
            <option value="OOT">OOT</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-stage"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Stage
          </label>
          <select
            id="filter-stage"
            value={filters.stage}
            onChange={(e) => update('stage', e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="All">All stages</option>
            {stageOptions.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-market"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Market
          </label>
          <select
            id="filter-market"
            value={filters.market}
            onChange={(e) => update('market', e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="All">All markets</option>
            {marketOptions.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className="lg:col-span-2">
          <label
            htmlFor="filter-product"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Product
          </label>
          <select
            id="filter-product"
            value={filters.product}
            onChange={(e) => update('product', e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="All">All products</option>
            {productOptions.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-analyst"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Analyst
          </label>
          <select
            id="filter-analyst"
            value={filters.analyst}
            onChange={(e) => update('analyst', e.target.value)}
            className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="All">All analysts</option>
            {analystOptions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-status"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            Status
          </label>
          <select
            id="filter-status"
            value={filters.status}
            onChange={(e) =>
              update('status', e.target.value as 'All' | DerivedStatus)
            }
            className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="All">All statuses</option>
            <option value="Open">Open</option>
            <option value="Closed">Closed</option>
            <option value="Status not recorded">Not recorded</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="filter-oos-type"
            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            OOS type
          </label>
          <select
            id="filter-oos-type"
            value={filters.oosType}
            onChange={(e) =>
              update('oosType', e.target.value as 'All' | OosConclusion)
            }
            className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="All">All conclusions</option>
            <option value="Valid">Valid</option>
            <option value="Invalid">Invalid</option>
            <option value="Not recorded">Not recorded</option>
          </select>
        </div>
      </div>

      {/* Footer row of filter bar: always show N of M, chart cross-filters, and Reset */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="font-medium text-slate-800 dark:text-slate-200 tabular-nums">
            Showing {filteredCount} of {allRecords.length} records
          </span>

          {!hasMonthFilter && (
            <span className="text-slate-500 dark:text-slate-400">
              All months included
            </span>
          )}

          {filters.errorType !== 'All' && (
            <button
              type="button"
              onClick={() => update('errorType', 'All')}
              className="inline-flex items-center gap-1 rounded border border-blue-300 bg-blue-50 px-2 py-0.5 text-xs text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200"
            >
              <span>Type of error: {filters.errorType}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}

          {filters.ageBucket !== 'All' && (
            <button
              type="button"
              onClick={() => update('ageBucket', 'All')}
              className="inline-flex items-center gap-1 rounded border border-blue-300 bg-blue-50 px-2 py-0.5 text-xs text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-200"
            >
              <span>Open age: {filters.ageBucket}</span>
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {hasMonthFilter && (
            <button
              type="button"
              onClick={() =>
                onChange({ ...filters, monthFrom: '', monthTo: '' })
              }
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              Show all months
            </button>
          )}

          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 whitespace-nowrap focus-visible:outline-2 focus-visible:outline-blue-600"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset filters
          </button>
        </div>
      </div>
    </section>
  );
}
