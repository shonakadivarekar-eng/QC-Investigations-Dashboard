export type RecordType = 'OOS' | 'OOT';

export type DerivedStatus = 'Closed' | 'Open' | 'Status not recorded';

export type OosConclusion = 'Valid' | 'Invalid' | 'Not recorded';

export type AgeBucket =
  | '0-15 days'
  | '16-30 days'
  | '31-60 days'
  | '60+ days'
  | 'Unknown';

export type ExpectedColumnKey =
  | 'SR_NO'
  | 'INVESTIGATION_NO'
  | 'LOGIN_DATE'
  | 'PRODUCT_NAME'
  | 'CUSTOMER_VENDOR'
  | 'MARKET'
  | 'STAGE'
  | 'INTERVAL'
  | 'STORAGE_CONDITION'
  | 'BATCH_NO'
  | 'AR_NO'
  | 'TEST_NAME'
  | 'OBSERVED_RESULTS'
  | 'SPEC_LIMIT'
  | 'INSTRUMENT_NO'
  | 'COLUMN_ID'
  | 'ANALYST_NAME'
  | 'PHASE_IA_INVESTIGATION'
  | 'PHASE_IB_INVESTIGATION'
  | 'HYPOTHESIS_TESTING'
  | 'PHASE_II_INVESTIGATION_INITIATE'
  | 'PHASE_II_INVESTIGATION'
  | 'ROOT_CAUSE'
  | 'TYPE_OF_ERROR'
  | 'TYPE_OF_ERROR_BRIEF'
  | 'OOS_TYPE'
  | 'RETEST'
  | 'TCD'
  | 'EXTENSION_DATE_1'
  | 'EXTENSION_DATE_2'
  | 'OPEN_CLOSURE'
  | 'CLOSURE_DATE'
  | 'CAPA_AND_LEARNINGS';

export interface ParsedDateResult {
  date: Date | null;
  isMissing: boolean;
  isUnparseable: boolean;
}

export interface ClassificationResult {
  category: string;
  isUnclassified: boolean;
  rawValue: string;
}

export interface DerivedInvestigationFields {
  status: DerivedStatus;
  loginDate: Date | null;
  loginDateMissingOrUnparseable: boolean;
  closureDate: Date | null;
  closureDateMissingOrUnparseable: boolean;
  tcdDate: Date | null;
  extDate1: Date | null;
  extDate2: Date | null;
  effectiveDueDate: Date | null;
  pastTcd: boolean;
  daysOverdue: number | null;
  dueSoon: boolean;
  daysUntilDue: number | null;
  noDueDateRecorded: boolean;
  daysToClose: number | null;
  closureBeforeLogin: boolean;
  oosType: OosConclusion;
  ageOfOpenDays: number | null;
  ageBucket: AgeBucket;
  batchTokens: string[];
  arTokens: string[];
  stageClass: ClassificationResult;
  marketClass: ClassificationResult;
  errorTypeClass: ClassificationResult;
  capaNumbers: string[];
  hasCapaText: boolean;
}

export interface QCRecord {
  uid: string;
  sourceSheet: string;
  excelRow: number;
  recordType: RecordType;
  investigationId: string;
  raw: Record<ExpectedColumnKey, string>;
  display: Record<ExpectedColumnKey, string>;
  derived: DerivedInvestigationFields;
}

export interface SkippedRow {
  sheetName: string;
  excelRow: number;
  reason: string;
}

export interface SheetReadSummary {
  type: RecordType;
  name: string;
  totalRowsUsedRange: number;
  headerRow: number;
  recordsLoaded: number;
  rowsSkipped: number;
}

export interface MissingColumnWarning {
  sheetName: string;
  type: RecordType;
  columns: string[];
}

export interface DataQualityCheck {
  id: string;
  label: string;
  rule: string;
  count: number;
  affectedRecords: { uid: string; id: string; detail?: string }[];
  unclassifiedValues?: { field: string; values: string[] }[];
}

export interface DataQualityReport {
  fileName: string;
  sheetsRead: SheetReadSummary[];
  missingColumns: MissingColumnWarning[];
  skippedRows: SkippedRow[];
  checks: DataQualityCheck[];
  totalIssuesCount: number;
}

export interface Observation {
  id: string;
  title: string;
  sentence: string;
  rule: string;
  recordUids: string[];
}

export interface FilterState {
  monthFrom: string;
  monthTo: string;
  type: 'All' | RecordType;
  stage: string;
  market: string;
  product: string;
  analyst: string;
  status: 'All' | DerivedStatus;
  oosType: 'All' | OosConclusion;
  errorType: string;
  ageBucket: string;
}

export interface SourceRecordsContext {
  title: string;
  subtitle?: string;
  records: QCRecord[];
}

export type AuthStatus = 'signed_out' | 'signing_in' | 'authenticated' | 'error';
