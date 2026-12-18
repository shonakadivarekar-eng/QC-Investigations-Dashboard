import { formatTimestampDDMMMYYYYHHMMSS, formatYearMonthLabel } from '../domain/parsing';
import type { DataQualityReport, FilterState } from '../types/qc';

interface FooterBarProps {
  report: DataQualityReport | null;
  lastSyncedAt: Date | null;
  filters: FilterState;
  onOpenSelfTest: () => void;
}

function summarizeFilters(filters: FilterState): string {
  const parts: string[] = [];
  if (filters.monthFrom || filters.monthTo) {
    const from = filters.monthFrom ? formatYearMonthLabel(filters.monthFrom) : 'Start';
    const to = filters.monthTo ? formatYearMonthLabel(filters.monthTo) : 'Present';
    parts.push(`Months: ${from}–${to}`);
  } else {
    parts.push('Months: All');
  }
  if (filters.type !== 'All') parts.push(`Type: ${filters.type}`);
  if (filters.stage !== 'All') parts.push(`Stage: ${filters.stage}`);
  if (filters.market !== 'All') parts.push(`Market: ${filters.market}`);
  if (filters.product !== 'All') parts.push(`Product: ${filters.product}`);
  if (filters.analyst !== 'All') parts.push(`Analyst: ${filters.analyst}`);
  if (filters.status !== 'All') parts.push(`Status: ${filters.status}`);
  if (filters.oosType !== 'All') parts.push(`OOS Type: ${filters.oosType}`);
  if (filters.errorType !== 'All') parts.push(`Error: ${filters.errorType}`);
  if (filters.ageBucket !== 'All') parts.push(`Age: ${filters.ageBucket}`);
  return parts.join(' · ');
}

export function FooterBar({
  report,
  lastSyncedAt,
  filters,
  onOpenSelfTest,
}: FooterBarProps) {
  const sheetsText = report
    ? report.sheetsRead.map((s) => `${s.type}: ${s.name}`).join(', ')
    : 'Not connected';

  const syncText = lastSyncedAt
    ? formatTimestampDDMMMYYYYHHMMSS(lastSyncedAt)
    : 'Not synced';

  return (
    <footer className="print-footer border-t border-slate-200 bg-white px-4 py-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
          <span>
            Source file: {report ? report.fileName : 'Not connected'}
          </span>
          <span aria-hidden="true">·</span>
          <span>Sheets: {sheetsText}</span>
          <span aria-hidden="true">·</span>
          <span>Last sync: {syncText}</span>
          <span aria-hidden="true">·</span>
          <span>Filters: {summarizeFilters(filters)}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-medium text-slate-700 dark:text-slate-300">
            Read-only view. The source workbook is the controlled record.
          </span>
          <button
            type="button"
            onClick={onOpenSelfTest}
            className="text-[11px] text-slate-400 hover:text-slate-700 dark:text-slate-600 dark:hover:text-slate-300 no-print"
          >
            Self-test
          </button>
        </div>
      </div>
    </footer>
  );
}
