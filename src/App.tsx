import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CapaTracker } from './components/CapaTracker';
import { ChartsGrid } from './components/ChartsGrid';
import { DataIntegrityModal } from './components/DataIntegrityModal';
import { FilterBar } from './components/FilterBar';
import { FooterBar } from './components/FooterBar';
import { HeaderBar } from './components/HeaderBar';
import { KpiStrip } from './components/KpiStrip';
import { ObservationsSection } from './components/ObservationsSection';
import { OpenItemsRegister } from './components/OpenItemsRegister';
import { RecordDetailDrawer } from './components/RecordDetailDrawer';
import { SelfTestView } from './components/SelfTestView';
import { SourceRecordsModal } from './components/SourceRecordsModal';
import { CONFIG } from './config';
import { buildFilteredRecordsCsv } from './domain/csvExport';
import { applyFilters, generateObservations } from './domain/observations';
import {
  fetchSyncData,
  triggerManualSync,
  type HydratedSyncPayload,
} from './services/syncApi';
import type {
  DataQualityReport,
  DerivedStatus,
  FilterState,
  OosConclusion,
  QCRecord,
  RecordType,
  SourceRecordsContext,
} from './types/qc';

function getCurrentYearMonth(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function createDefaultFilters(): FilterState {
  const currentYm = getCurrentYearMonth();
  return {
    monthFrom: currentYm,
    monthTo: currentYm,
    type: 'All',
    stage: 'All',
    market: 'All',
    product: 'All',
    analyst: 'All',
    status: 'All',
    oosType: 'All',
    errorType: 'All',
    ageBucket: 'All',
  };
}

function readFiltersFromHash(): {
  filters: FilterState;
  openSelfTest: boolean;
} {
  const defaults = createDefaultFilters();
  if (typeof window === 'undefined') {
    return { filters: defaults, openSelfTest: false };
  }
  const rawHash = window.location.hash.replace(/^#/, '');
  if (!rawHash) return { filters: defaults, openSelfTest: false };
  if (rawHash === 'selftest') {
    return { filters: defaults, openSelfTest: true };
  }

  const params = new URLSearchParams(rawHash);
  const openSelfTest = params.get('selftest') === '1';

  const typeParam = params.get('type');
  const statusParam = params.get('status');
  const oosParam = params.get('oosType');

  return {
    openSelfTest,
    filters: {
      monthFrom: params.has('monthFrom')
        ? params.get('monthFrom') ?? ''
        : defaults.monthFrom,
      monthTo: params.has('monthTo')
        ? params.get('monthTo') ?? ''
        : defaults.monthTo,
      type:
        typeParam === 'OOS' || typeParam === 'OOT'
          ? (typeParam as RecordType)
          : 'All',
      stage: params.get('stage') || 'All',
      market: params.get('market') || 'All',
      product: params.get('product') || 'All',
      analyst: params.get('analyst') || 'All',
      status:
        statusParam === 'Open' ||
        statusParam === 'Closed' ||
        statusParam === 'Status not recorded'
          ? (statusParam as DerivedStatus)
          : 'All',
      oosType:
        oosParam === 'Valid' ||
        oosParam === 'Invalid' ||
        oosParam === 'Not recorded'
          ? (oosParam as OosConclusion)
          : 'All',
      errorType: params.get('errorType') || 'All',
      ageBucket: params.get('ageBucket') || 'All',
    },
  };
}

function writeFiltersToHash(filters: FilterState): void {
  if (typeof window === 'undefined') return;
  const params = new URLSearchParams();
  params.set('monthFrom', filters.monthFrom);
  params.set('monthTo', filters.monthTo);
  if (filters.type !== 'All') params.set('type', filters.type);
  if (filters.stage !== 'All') params.set('stage', filters.stage);
  if (filters.market !== 'All') params.set('market', filters.market);
  if (filters.product !== 'All') params.set('product', filters.product);
  if (filters.analyst !== 'All') params.set('analyst', filters.analyst);
  if (filters.status !== 'All') params.set('status', filters.status);
  if (filters.oosType !== 'All') params.set('oosType', filters.oosType);
  if (filters.errorType !== 'All') params.set('errorType', filters.errorType);
  if (filters.ageBucket !== 'All') params.set('ageBucket', filters.ageBucket);

  const nextHash = `#${params.toString()}`;
  if (window.location.hash !== nextHash) {
    window.history.replaceState(null, '', nextHash);
  }
}

export default function App() {
  const initialHashState = useMemo(() => readFiltersFromHash(), []);
  const [filters, setFilters] = useState<FilterState>(initialHashState.filters);
  const [showSelfTest, setShowSelfTest] = useState<boolean>(
    initialHashState.openSelfTest,
  );

  // UI theme preference (only UI preference in localStorage, never record data)
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('qc_dashboard_theme') === 'dark';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    window.localStorage.setItem('qc_dashboard_theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  // Live SharePoint cloud sync state (kept strictly in session memory)
  const [allRecords, setAllRecords] = useState<QCRecord[]>([]);
  const [report, setReport] = useState<DataQualityReport | null>(null);
  const [shareUrl, setShareUrl] = useState<string>(CONFIG.SHARE_URL);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncFailedAt, setSyncFailedAt] = useState<Date | null>(null);

  // Modals & Drawers
  const [selectedRecord, setSelectedRecord] = useState<QCRecord | null>(null);
  const [sourceContext, setSourceContext] =
    useState<SourceRecordsContext | null>(null);
  const [integrityOpen, setIntegrityOpen] = useState<boolean>(false);

  const syncInFlightRef = useRef<boolean>(false);

  const handleFiltersChange = useCallback((next: FilterState) => {
    setFilters(next);
    writeFiltersToHash(next);
  }, []);

  const handleResetFilters = useCallback(() => {
    const defaults = createDefaultFilters();
    setFilters(defaults);
    writeFiltersToHash(defaults);
  }, []);

  const applySyncPayload = useCallback((payload: HydratedSyncPayload) => {
    if (payload.shareUrl) {
      setShareUrl(payload.shareUrl);
    }
    if (payload.lastSyncedAt !== null) {
      setAllRecords(payload.records);
      setReport(payload.report);
      setLastSyncedAt(payload.lastSyncedAt);
    }
    setSyncError(payload.syncError);
    setSyncFailedAt(payload.lastFailedAt);
  }, []);

  const pollServerData = useCallback(async () => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setIsSyncing(true);

    try {
      const payload = await fetchSyncData();
      applySyncPayload(payload);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach sync API';
      setSyncError(message);
      setSyncFailedAt(new Date());
    } finally {
      setIsSyncing(false);
      syncInFlightRef.current = false;
    }
  }, [applySyncPayload]);

  const handleSyncNow = useCallback(async () => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    setIsSyncing(true);

    try {
      const payload = await triggerManualSync();
      applySyncPayload(payload);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Manual sync request failed';
      setSyncError(message);
      setSyncFailedAt(new Date());
    } finally {
      setIsSyncing(false);
      syncInFlightRef.current = false;
    }
  }, [applySyncPayload]);

  // Load on mount and poll GET /api/sync/data every 5 minutes
  useEffect(() => {
    pollServerData();
    const timer = window.setInterval(() => {
      pollServerData();
    }, CONFIG.REFRESH_SECONDS * 1000);
    return () => window.clearInterval(timer);
  }, [pollServerData]);

  const recordByUid = useMemo(() => {
    const map = new Map<string, QCRecord>();
    for (const r of allRecords) {
      map.set(r.uid, r);
    }
    return map;
  }, [allRecords]);

  const filteredRecords = useMemo(
    () => applyFilters(allRecords, filters),
    [allRecords, filters],
  );

  const observations = useMemo(
    () => generateObservations(filteredRecords, allRecords, filters),
    [filteredRecords, allRecords, filters],
  );

  const handleExportCsv = () => {
    const csv = buildFilteredRecordsCsv(filteredRecords);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `qc-investigations-${getCurrentYearMonth()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    window.print();
  };

  const hasLoadedOnce = lastSyncedAt !== null && report !== null;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <HeaderBar
        shareUrl={shareUrl}
        totalRecords={allRecords.length}
        lastSyncedAt={lastSyncedAt}
        syncError={syncError}
        syncFailedAt={syncFailedAt}
        isSyncing={isSyncing}
        isDark={isDark}
        report={report}
        onToggleTheme={() => setIsDark((d) => !d)}
        onSyncNow={handleSyncNow}
        onOpenIntegrity={() => setIntegrityOpen(true)}
        onExportPdf={handleExportPdf}
        onExportCsv={handleExportCsv}
        hasData={hasLoadedOnce}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 space-y-5">
        {/* Initial loading */}
        {!hasLoadedOnce && isSyncing && (
          <section className="mx-auto mt-8 max-w-xl rounded border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Syncing live SharePoint workbook…
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Fetching OOS and OOT worksheets from SharePoint via server-side sync.
            </p>
          </section>
        )}

        {/* Initial connection error / not yet loaded */}
        {!hasLoadedOnce && !isSyncing && (
          <section className="mx-auto mt-8 max-w-2xl rounded border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Not connected to the source workbook
            </h2>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
              {syncError
                ? syncError
                : 'Initial SharePoint sync has not completed yet. Click Sync Now to fetch the workbook.'}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleSyncNow}
                className="rounded bg-blue-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                Sync Now
              </button>
              <a
                href={shareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded border border-slate-300 px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Open in SharePoint
              </a>
            </div>
          </section>
        )}

        {/* Loaded Dashboard */}
        {hasLoadedOnce && (
          <>
            <FilterBar
              filters={filters}
              allRecords={allRecords}
              filteredCount={filteredRecords.length}
              onChange={handleFiltersChange}
              onReset={handleResetFilters}
            />

            {filteredRecords.length === 0 ? (
              <section className="rounded border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  No records match the filters
                </h2>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {allRecords.length} records loaded from the workbook, but 0 match
                  the active filter criteria.
                </p>
                <div className="mt-4 flex justify-center gap-2 no-print">
                  {(filters.monthFrom || filters.monthTo) && (
                    <button
                      type="button"
                      onClick={() =>
                        handleFiltersChange({
                          ...filters,
                          monthFrom: '',
                          monthTo: '',
                        })
                      }
                      className="rounded border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      Show all months
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
                  >
                    Reset filters
                  </button>
                </div>
              </section>
            ) : (
              <>
                <KpiStrip
                  filteredRecords={filteredRecords}
                  allRecords={allRecords}
                  filters={filters}
                  onShowRecords={setSourceContext}
                />

                <ChartsGrid
                  filteredRecords={filteredRecords}
                  filters={filters}
                  isDark={isDark}
                  onUpdateFilters={handleFiltersChange}
                  onShowRecords={setSourceContext}
                />

                <ObservationsSection
                  observations={observations}
                  recordByUid={recordByUid}
                  onShowRecords={setSourceContext}
                />

                <OpenItemsRegister
                  records={filteredRecords}
                  onSelectRecord={setSelectedRecord}
                />

                <CapaTracker
                  records={filteredRecords}
                  onSelectRecord={setSelectedRecord}
                />
              </>
            )}
          </>
        )}
      </main>

      <FooterBar
        report={report}
        lastSyncedAt={lastSyncedAt}
        filters={filters}
        onOpenSelfTest={() => setShowSelfTest(true)}
      />

      {/* Drawers & Modals */}
      <SourceRecordsModal
        context={sourceContext}
        onClose={() => setSourceContext(null)}
        onSelectRecord={(rec) => setSelectedRecord(rec)}
      />

      <DataIntegrityModal
        open={integrityOpen}
        report={report}
        lastSyncedAt={lastSyncedAt}
        recordByUid={recordByUid}
        onClose={() => setIntegrityOpen(false)}
        onSelectRecord={(rec) => {
          setIntegrityOpen(false);
          setSelectedRecord(rec);
        }}
      />

      <RecordDetailDrawer
        record={selectedRecord}
        onClose={() => setSelectedRecord(null)}
      />

      <SelfTestView
        open={showSelfTest}
        onClose={() => setShowSelfTest(false)}
      />
    </div>
  );
}
