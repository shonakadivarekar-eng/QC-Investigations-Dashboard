import type { ExpectedColumnKey } from '../types/qc';

export interface ColumnDefinition {
  key: ExpectedColumnKey;
  label: string;
  headerVariants: string[];
  isLongText?: boolean;
}

/**
 * Expected column definitions in exact workbook order.
 * Normalized headers are matched by trimming, lowercasing, and collapsing spaces.
 */
export const EXPECTED_COLUMNS: ColumnDefinition[] = [
  { key: 'SR_NO', label: 'SR.NO', headerVariants: ['sr.no', 'sr no', 'sr. no'] },
  {
    key: 'INVESTIGATION_NO',
    label: 'OOS NO / OOT NO',
    headerVariants: ['oos no', 'oot no', 'oos no.', 'oot no.'],
  },
  { key: 'LOGIN_DATE', label: 'LOGIN DATE', headerVariants: ['login date'] },
  { key: 'PRODUCT_NAME', label: 'PRODUCT NAME', headerVariants: ['product name'] },
  {
    key: 'CUSTOMER_VENDOR',
    label: 'CUSTOMER/VENDOR',
    headerVariants: ['customer/vendor', 'customer / vendor'],
  },
  { key: 'MARKET', label: 'Market', headerVariants: ['market'] },
  { key: 'STAGE', label: 'STAGE', headerVariants: ['stage'] },
  { key: 'INTERVAL', label: 'INTERVAL', headerVariants: ['interval'] },
  {
    key: 'STORAGE_CONDITION',
    label: 'STORAGE CONDITION',
    headerVariants: ['storage condition'],
  },
  { key: 'BATCH_NO', label: 'BATCH NO', headerVariants: ['batch no', 'batch no.'] },
  { key: 'AR_NO', label: 'AR NO', headerVariants: ['ar no', 'ar no.'] },
  { key: 'TEST_NAME', label: 'TEST NAME', headerVariants: ['test name'] },
  {
    key: 'OBSERVED_RESULTS',
    label: 'OBSERVED RESULTS',
    headerVariants: ['observed results'],
    isLongText: true,
  },
  { key: 'SPEC_LIMIT', label: 'SPEC LIMIT', headerVariants: ['spec limit'], isLongText: true },
  {
    key: 'INSTRUMENT_NO',
    label: 'INSTRUMENT NO',
    headerVariants: ['instrument no', 'instrument no.'],
  },
  { key: 'COLUMN_ID', label: 'COLUMN ID', headerVariants: ['column id'] },
  { key: 'ANALYST_NAME', label: 'ANALYST NAME', headerVariants: ['analyst name'] },
  {
    key: 'PHASE_IA_INVESTIGATION',
    label: 'PHASE I(A) INVESTIGATION',
    headerVariants: ['phase i(a) investigation'],
    isLongText: true,
  },
  {
    key: 'PHASE_IB_INVESTIGATION',
    label: 'PHASE I(B) INVESTIGATION',
    headerVariants: ['phase i(b) investigation'],
    isLongText: true,
  },
  {
    key: 'HYPOTHESIS_TESTING',
    label: 'HYPOTHESIS TESTING',
    headerVariants: ['hypothesis testing'],
    isLongText: true,
  },
  {
    key: 'PHASE_II_INVESTIGATION_INITIATE',
    label: 'PHASE II INVESTIGATION INITIATE',
    headerVariants: ['phase ii investigation initiate'],
    isLongText: true,
  },
  {
    key: 'PHASE_II_INVESTIGATION',
    label: 'PHASE II INVESTIGATION',
    headerVariants: ['phase ii investigation'],
    isLongText: true,
  },
  { key: 'ROOT_CAUSE', label: 'ROOT CAUSE', headerVariants: ['root cause'], isLongText: true },
  { key: 'TYPE_OF_ERROR', label: 'TYPE OF ERROR', headerVariants: ['type of error'] },
  {
    key: 'TYPE_OF_ERROR_BRIEF',
    label: 'TYPE OF ERROR (BRIEF)',
    headerVariants: ['type of error (brief)'],
    isLongText: true,
  },
  { key: 'OOS_TYPE', label: 'OOS TYPE', headerVariants: ['oos type'] },
  { key: 'RETEST', label: 'RETEST', headerVariants: ['retest'], isLongText: true },
  { key: 'TCD', label: 'TCD', headerVariants: ['tcd'] },
  {
    key: 'EXTENSION_DATE_1',
    label: 'EXTENSION DATE 1',
    headerVariants: ['extension date 1'],
  },
  {
    key: 'EXTENSION_DATE_2',
    label: 'EXTENSION DATE 2',
    headerVariants: ['extension date 2'],
  },
  { key: 'OPEN_CLOSURE', label: 'OPEN/CLOSURE', headerVariants: ['open/closure'] },
  { key: 'CLOSURE_DATE', label: 'CLOSURE DATE', headerVariants: ['closure date'] },
  {
    key: 'CAPA_AND_LEARNINGS',
    label: 'CAPA and Learnings',
    headerVariants: ['capa and learnings'],
    isLongText: true,
  },
];

export const STAGE_MASTER_LIST = [
  'Packaging material',
  'Raw Material',
  'Stability Exhibit',
  'Bulk',
  'Stability commercial',
  'Bulk Exhibit',
  'Finished product',
  'Non Routine',
  'Bulk Hold Time',
  'Finished product exhibit',
] as const;

export const MARKET_MASTER_LIST = [
  'Domestic',
  'US',
  'Australia',
  'UK',
  'Israel',
  'SolGel',
  'Nordic',
  'UAE',
  'Germany',
  'Ukraine',
  'EU and US',
  'ROW',
  'EU',
] as const;

export const TYPE_OF_ERROR_MASTER_LIST = [
  'Vendor-Related Errors',
  'Human Errors',
  'Handling Errors',
  'Manufacturing Errors',
  'Material / Product-Related Errors',
  'Instrument Errors',
  'Testing Issues',
  'Product nature',
  'Environmental Error',
  'Procedural error',
  'Method specific',
  'Transient artifact',
  'Column performance',
  'Others',
  'Working standard',
] as const;

export const EMPTY_TOKEN_SET = new Set(['', 'na', 'n/a', '-']);

export const CAPA_NUMBER_REGEX = /E1-CAPA-\d{2}-\d{4}/g;

export const FORMULA_DOCS = {
  total:
    'Count of all non-empty records loaded from the OOS and OOT worksheets matching the active filters. MoM delta compares the latest selected month against the prior calendar month when the prior month has >= 1 record.',
  open: 'Derived Status = "Open" when OPEN/CLOSURE equals "open" (case-insensitive). Records with other text or blank values are labelled "Status not recorded" and excluded from Open count.',
  pastTcd:
    'Derived: Status is Open AND Effective Due Date (latest valid date among TCD, EXTENSION DATE 1, EXTENSION DATE 2) is strictly earlier than today\'s calendar date.',
  invalidated:
    'Derived: Count of records with OOS TYPE = "Invalid" divided by (Valid + Invalid). Records marked "Not recorded" are excluded from the denominator.',
  avgDaysToClose:
    'Derived: Mean of (CLOSURE DATE minus LOGIN DATE) in whole calendar days, computed only for Closed records where both dates are valid and CLOSURE DATE >= LOGIN DATE. Sample size n, median, min, and max are displayed alongside.',
  effectiveDueDate:
    'Derived: Latest valid date among TCD, EXTENSION DATE 1, and EXTENSION DATE 2. All three raw workbook dates are shown in the detail drawer.',
  ageOfOpen:
    'Derived: Today\'s calendar date minus LOGIN DATE in whole calendar days, for Open records with a valid LOGIN DATE.',
  observations:
    'Deterministic sentences computed solely in TypeScript from the filtered records using fixed rules. No generative AI or subjective language is used.',
} as const;
