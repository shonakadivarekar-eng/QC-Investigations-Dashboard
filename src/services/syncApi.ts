import { runDataQualityChecks } from '../domain/checks';
import { buildQCRecordFromRaw } from '../domain/derived';
import { getTodayUtcMidnight } from '../domain/parsing';
import type {
  DataQualityReport,
  MissingColumnWarning,
  QCRecord,
  RecordType,
  SheetReadSummary,
  SkippedRow,
} from '../types/qc';

export interface ServerSyncItem {
  sourceSheet: string;
  excelRow: number;
  recordType: RecordType;
  raw: Record<string, string>;
}

export interface ServerSyncResponse {
  ok?: boolean;
  lastSynced: string | null;
  lastFailedAt: string | null;
  syncError: string | null;
  isSyncing?: boolean;
  totalRecords: number;
  sheetNames: string[];
  fileName: string;
  shareUrl: string;
  sheetsRead: SheetReadSummary[];
  missingColumns: MissingColumnWarning[];
  skippedRows: SkippedRow[];
  items: ServerSyncItem[];
}

export interface HydratedSyncPayload {
  records: QCRecord[];
  report: DataQualityReport | null;
  lastSyncedAt: Date | null;
  lastFailedAt: Date | null;
  syncError: string | null;
  shareUrl: string;
  totalRecords: number;
  isSyncing: boolean;
}

function hydrateSyncResponse(data: ServerSyncResponse): HydratedSyncPayload {
  const lastSyncedAt = data.lastSynced ? new Date(data.lastSynced) : null;
  const lastFailedAt = data.lastFailedAt ? new Date(data.lastFailedAt) : null;
  const todayUtc = getTodayUtcMidnight(lastSyncedAt ?? new Date());

  const records = (data.items ?? []).map((item) =>
    buildQCRecordFromRaw(
      item.raw,
      item.sourceSheet,
      item.excelRow,
      item.recordType,
      todayUtc,
    ),
  );

  const report =
    lastSyncedAt !== null
      ? runDataQualityChecks(
          records,
          data.fileName || 'SharePoint QC Workbook.xlsx',
          data.sheetsRead ?? [],
          data.missingColumns ?? [],
          data.skippedRows ?? [],
        )
      : null;

  return {
    records,
    report,
    lastSyncedAt,
    lastFailedAt,
    syncError: data.syncError ?? null,
    shareUrl: data.shareUrl,
    totalRecords: data.totalRecords ?? records.length,
    isSyncing: Boolean(data.isSyncing),
  };
}

export async function fetchSyncData(): Promise<HydratedSyncPayload> {
  const res = await fetch('/api/sync/data', {
    method: 'GET',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Sync API error: HTTP ${res.status} ${res.statusText}`);
  }
  const data = (await res.json()) as ServerSyncResponse;
  return hydrateSyncResponse(data);
}

export async function triggerManualSync(): Promise<HydratedSyncPayload> {
  const res = await fetch('/api/sync/refresh', {
    method: 'POST',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  const data = (await res.json()) as ServerSyncResponse;
  return hydrateSyncResponse(data);
}
