import {
  AlertTriangle,
  Download,
  ExternalLink,
  Moon,
  Printer,
  RefreshCw,
  ShieldAlert,
  Sun,
} from 'lucide-react';
import {
  formatDateDDMMMYYYY,
  formatTimeHHMMSS,
  formatTimestampDDMMMYYYYHHMMSS,
  getTodayUtcMidnight,
} from '../domain/parsing';
import type { DataQualityReport } from '../types/qc';

interface HeaderBarProps {
  shareUrl: string;
  totalRecords: number;
  lastSyncedAt: Date | null;
  syncError: string | null;
  syncFailedAt: Date | null;
  isSyncing: boolean;
  isDark: boolean;
  report: DataQualityReport | null;
  onToggleTheme: () => void;
  onSyncNow: () => void;
  onOpenIntegrity: () => void;
  onExportPdf: () => void;
  onExportCsv: () => void;
  hasData: boolean;
}

export function HeaderBar({
  shareUrl,
  totalRecords,
  lastSyncedAt,
  syncError,
  syncFailedAt,
  isSyncing,
  isDark,
  report,
  onToggleTheme,
  onSyncNow,
  onOpenIntegrity,
  onExportPdf,
  onExportCsv,
  hasData,
}: HeaderBarProps) {
  const todayFormatted = formatDateDDMMMYYYY(getTodayUtcMidnight());
  const issueCount = report?.totalIssuesCount ?? 0;

  const isSafeShareUrl =
    shareUrl.startsWith('https://') || shareUrl.startsWith('http://');

  const syncDotClass = isSyncing
    ? 'bg-amber-500 animate-pulse'
    : syncError
    ? 'bg-red-600'
    : lastSyncedAt
    ? 'bg-green-600'
    : 'bg-slate-400';

  const syncLabel = isSyncing
    ? 'Syncing…'
    : syncError && lastSyncedAt
    ? 'Sync error (showing cached data)'
    : syncError
    ? 'Sync failed'
    : lastSyncedAt
    ? 'Synced'
    : 'Connecting…';

  return (
    <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6 space-y-2.5">
        {/* Top row: Title & utility controls */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
                QC Investigations Dashboard
              </h1>
              <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Encube Ethicals · Read-only GMP view
              </span>
            </div>
            <div className="mt-0.5 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
              Data as of (today): {todayFormatted}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={onOpenIntegrity}
              className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Data integrity</span>
              {issueCount > 0 && (
                <span className="inline-flex items-center rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 tabular-nums dark:bg-amber-950 dark:text-amber-300">
                  {issueCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onExportPdf}
              disabled={!hasData}
              className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Export PDF
            </button>

            <button
              type="button"
              onClick={onExportCsv}
              disabled={!hasData}
              className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex items-center justify-center rounded border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              {isDark ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Compact Live SharePoint Cloud Sync Status Banner */}
        <div
          aria-label="Live SharePoint Cloud Sync status"
          className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
              <span
                className={`inline-block h-2 w-2 rounded-full ${syncDotClass}`}
                aria-hidden="true"
              />
              Live SharePoint Cloud Sync
            </span>
            <span className="text-slate-600 dark:text-slate-400">
              Status: <span className="font-medium text-slate-800 dark:text-slate-200">{syncLabel}</span>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              |
            </span>
            <span className="text-slate-600 dark:text-slate-400">
              Records loaded:{' '}
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {totalRecords}
              </span>
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              |
            </span>
            <span className="text-slate-600 dark:text-slate-400">
              {lastSyncedAt
                ? `Last synced: ${formatTimestampDDMMMYYYYHHMMSS(lastSyncedAt)}`
                : 'Last synced: Not yet synced'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={onSyncNow}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 rounded bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {isSyncing ? 'Syncing…' : 'Sync Now'}
            </button>

            {isSafeShareUrl && (
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                <span>Open in SharePoint</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        </div>

        {/* Graceful sync error alert while keeping cached data visible */}
        {syncError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-2 rounded border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div>
                <span className="font-semibold">
                  {lastSyncedAt && syncFailedAt
                    ? `Sync failed at ${formatTimeHHMMSS(
                        syncFailedAt,
                      )}. Showing cached data from ${formatTimeHHMMSS(lastSyncedAt)}`
                    : 'SharePoint sync failed'}
                </span>
                <span className="ml-2 text-red-700 dark:text-red-300">
                  ({syncError})
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onSyncNow}
              disabled={isSyncing}
              className="rounded border border-red-400 bg-white px-2.5 py-1 text-xs font-medium text-red-800 hover:bg-red-100 disabled:opacity-50 dark:border-red-800 dark:bg-red-950 dark:text-red-200 dark:hover:bg-red-900 no-print"
            >
              Retry sync
            </button>
          </div>
        )}

        {/* Missing expected columns warning */}
        {report && report.missingColumns.length > 0 && (
          <div
            role="status"
            className="flex items-start justify-between gap-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200"
          >
            <div>
              <span className="font-semibold">Columns not found: </span>
              {report.missingColumns.map((mc, idx) => (
                <span key={mc.sheetName}>
                  {idx > 0 ? ' · ' : ''}
                  {mc.sheetName} ({mc.type}): {mc.columns.join(', ')}
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={onOpenIntegrity}
              className="shrink-0 underline font-medium hover:no-underline no-print"
            >
              View details
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
