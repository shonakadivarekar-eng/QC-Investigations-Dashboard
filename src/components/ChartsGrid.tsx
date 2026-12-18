import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { isEmptyToken } from '../domain/parsing';
import {
  buildAgeingBuckets,
  buildCategoryBreakdown,
  buildRaisedTimeline,
  buildRepeatProducts,
  type ChartBucket,
} from '../domain/stats';
import type {
  FilterState,
  OosConclusion,
  QCRecord,
  SourceRecordsContext,
} from '../types/qc';

interface ChartsGridProps {
  filteredRecords: QCRecord[];
  filters: FilterState;
  isDark: boolean;
  onUpdateFilters: (next: FilterState) => void;
  onShowRecords: (ctx: SourceRecordsContext) => void;
}

const BLUE_PRIMARY = '#2563EB';
const BLUE_SECONDARY = '#60A5FA';
const GREY_MUTED = '#94A3B8';

function extractBucket(entry: unknown): ChartBucket | null {
  if (!entry || typeof entry !== 'object') return null;
  const obj = entry as Record<string, unknown>;
  if (obj.payload && typeof obj.payload === 'object') {
    const p = obj.payload as ChartBucket;
    if (Array.isArray(p.records)) return p;
  }
  if (Array.isArray((obj as unknown as ChartBucket).records)) {
    return obj as unknown as ChartBucket;
  }
  return null;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: ChartBucket }>;
}

function ChartCountTooltip({ active, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const bucket = payload[0]?.payload;
  if (!bucket) return null;

  return (
    <div className="rounded border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
      <div className="font-semibold">{bucket.label}</div>
      <div className="mt-1 tabular-nums">
        Count: <span className="font-medium">{bucket.count}</span> ({bucket.pct.toFixed(1)}%)
      </div>
      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
        OOS: {bucket.oosCount} · OOT: {bucket.ootCount}
      </div>
    </div>
  );
}

export function ChartsGrid({
  filteredRecords,
  filters,
  isDark,
  onUpdateFilters,
  onShowRecords,
}: ChartsGridProps) {
  const [timelineMode, setTimelineMode] = useState<'week' | 'month'>('month');

  const gridStroke = isDark ? '#1e293b' : '#e2e8f0';
  const tickFill = isDark ? '#94a3b8' : '#475569';

  // 1. Raised per week or month
  const timelineBuckets = buildRaisedTimeline(filteredRecords, timelineMode);

  // 2. By stage
  const stageBuckets = buildCategoryBreakdown(
    filteredRecords,
    (r) => r.derived.stageClass.category,
  );

  // 3. Root cause (TYPE OF ERROR) - only records with TYPE OF ERROR recorded
  const recordsWithErrorType = filteredRecords.filter(
    (r) => r.derived.errorTypeClass.category !== 'Not recorded',
  );
  const withoutRootCauseCount =
    filteredRecords.length - recordsWithErrorType.length;
  const errorTypeBuckets = buildCategoryBreakdown(
    recordsWithErrorType,
    (r) => r.derived.errorTypeClass.category,
    recordsWithErrorType.length || 1,
  );

  // 4. By market
  const marketBuckets = buildCategoryBreakdown(
    filteredRecords,
    (r) => r.derived.marketClass.category,
  );

  // 5. OOS Type donut
  const oosTypeOrder: OosConclusion[] = ['Valid', 'Invalid', 'Not recorded'];
  const oosTypeTotal = filteredRecords.length || 1;
  const oosTypeBuckets: ChartBucket[] = oosTypeOrder.map((conclusion) => {
    const list = filteredRecords.filter((r) => r.derived.oosType === conclusion);
    return {
      key: conclusion,
      label:
        conclusion === 'Not recorded'
          ? 'Not yet concluded / not recorded'
          : conclusion,
      count: list.length,
      oosCount: list.filter((r) => r.recordType === 'OOS').length,
      ootCount: list.filter((r) => r.recordType === 'OOT').length,
      pct: (list.length / oosTypeTotal) * 100,
      records: list,
    };
  });
  const donutColors = [BLUE_PRIMARY, BLUE_SECONDARY, GREY_MUTED];

  // 6. By analyst
  const analystBuckets = buildCategoryBreakdown(filteredRecords, (r) =>
    isEmptyToken(r.raw.ANALYST_NAME)
      ? 'Not recorded'
      : r.raw.ANALYST_NAME.trim(),
  ).slice(0, 12);

  // 7. Ageing of open items
  const { buckets: ageingBuckets, missingLoginOpenRecords } =
    buildAgeingBuckets(filteredRecords);

  // 8. Repeat products
  const repeatProducts = buildRepeatProducts(filteredRecords);
  const repeatProductBuckets: ChartBucket[] = repeatProducts.map((rp) => ({
    key: rp.product,
    label: rp.product,
    count: rp.count,
    oosCount: rp.records.filter((r) => r.recordType === 'OOS').length,
    ootCount: rp.records.filter((r) => r.recordType === 'OOT').length,
    pct:
      filteredRecords.length > 0
        ? (rp.count / filteredRecords.length) * 100
        : 0,
    records: rp.records,
  }));

  const toggleFilter = <K extends keyof FilterState>(
    key: K,
    val: FilterState[K],
  ) => {
    onUpdateFilters({
      ...filters,
      [key]: filters[key] === val ? 'All' : val,
    });
  };

  return (
    <section
      aria-label="Investigation analytics charts"
      className="grid grid-cols-1 gap-4 lg:grid-cols-2"
    >
      {/* 1. Raised per week or month */}
      <div
        role="region"
        aria-label="Investigations raised over time"
        className="rounded border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 print-avoid-break"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Investigations raised per {timelineMode}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Grouped by LOGIN DATE
            </p>
          </div>
          <div className="flex items-center gap-2 no-print">
            <div className="inline-flex rounded border border-slate-300 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setTimelineMode('week')}
                className={`px-2 py-1 text-xs font-medium ${
                  timelineMode === 'week'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                Weekly
              </button>
              <button
                type="button"
                onClick={() => setTimelineMode('month')}
                className={`px-2 py-1 text-xs font-medium ${
                  timelineMode === 'month'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                Monthly
              </button>
            </div>
            <button
              type="button"
              onClick={() =>
                onShowRecords({
                  title: `Investigations with valid LOGIN DATE (${timelineMode})`,
                  records: timelineBuckets.flatMap((b) => b.records),
                })
              }
              className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
            >
              Show records
            </button>
          </div>
        </div>
        <div className="h-56 w-full">
          {timelineBuckets.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              No records with valid LOGIN DATE in the current filter.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={timelineBuckets}
                margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartCountTooltip />} />
                <Bar
                  dataKey="count"
                  fill={BLUE_PRIMARY}
                  barSize={16}
                  radius={[2, 2, 0, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const b = extractBucket(entry);
                    if (b) {
                      onShowRecords({
                        title: `Investigations logged in ${b.label}`,
                        records: b.records,
                      });
                    }
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* 2. By Stage */}
      <div
        role="region"
        aria-label="Investigations by stage"
        className="rounded border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 print-avoid-break"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              By stage
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click a bar to cross-filter by stage
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onShowRecords({
                title: 'Investigations by stage',
                records: filteredRecords,
              })
            }
            className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 no-print"
          >
            Show records
          </button>
        </div>
        <div className="h-56 w-full">
          {stageBuckets.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              No records match the filters.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={stageBuckets}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={135}
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartCountTooltip />} />
                <Bar
                  dataKey="count"
                  barSize={12}
                  radius={[0, 2, 2, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const b = extractBucket(entry);
                    if (b) toggleFilter('stage', b.key);
                  }}
                >
                  {stageBuckets.map((b) => (
                    <Cell
                      key={b.key}
                      fill={
                        b.key === 'Unclassified (as entered)' ||
                        b.key === 'Not recorded'
                          ? GREY_MUTED
                          : BLUE_PRIMARY
                      }
                      opacity={
                        filters.stage === 'All' || filters.stage === b.key
                          ? 1
                          : 0.35
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* 3. Root cause (TYPE OF ERROR) */}
      <div
        role="region"
        aria-label="Investigations by root cause type of error"
        className="rounded border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 print-avoid-break"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Root cause (TYPE OF ERROR)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {withoutRootCauseCount} records without root cause recorded
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onShowRecords({
                title: 'Records with TYPE OF ERROR recorded',
                subtitle: `${recordsWithErrorType.length} of ${filteredRecords.length} records (${withoutRootCauseCount} without root cause recorded)`,
                records: recordsWithErrorType,
              })
            }
            className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 no-print"
          >
            Show records
          </button>
        </div>
        <div className="h-56 w-full">
          {errorTypeBuckets.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              No records have TYPE OF ERROR recorded in this view.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={errorTypeBuckets}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={150}
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartCountTooltip />} />
                <Bar
                  dataKey="count"
                  barSize={12}
                  radius={[0, 2, 2, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const b = extractBucket(entry);
                    if (b) toggleFilter('errorType', b.key);
                  }}
                >
                  {errorTypeBuckets.map((b) => (
                    <Cell
                      key={b.key}
                      fill={
                        b.key === 'Unclassified (as entered)'
                          ? GREY_MUTED
                          : BLUE_PRIMARY
                      }
                      opacity={
                        filters.errorType === 'All' ||
                        filters.errorType === b.key
                          ? 1
                          : 0.35
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* 4. By Market */}
      <div
        role="region"
        aria-label="Investigations by market"
        className="rounded border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 print-avoid-break"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              By market
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click a bar to cross-filter by market
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onShowRecords({
                title: 'Investigations by market',
                records: filteredRecords,
              })
            }
            className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 no-print"
          >
            Show records
          </button>
        </div>
        <div className="h-56 w-full">
          {marketBuckets.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              No records match the filters.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={marketBuckets}
                margin={{ top: 8, right: 12, left: -12, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="label"
                  interval={0}
                  angle={-25}
                  textAnchor="end"
                  height={48}
                  tick={{ fontSize: 10, fill: tickFill }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartCountTooltip />} />
                <Bar
                  dataKey="count"
                  barSize={16}
                  radius={[2, 2, 0, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const b = extractBucket(entry);
                    if (b) toggleFilter('market', b.key);
                  }}
                >
                  {marketBuckets.map((b) => (
                    <Cell
                      key={b.key}
                      fill={
                        b.key === 'Unclassified (as entered)' ||
                        b.key === 'Not recorded'
                          ? GREY_MUTED
                          : BLUE_PRIMARY
                      }
                      opacity={
                        filters.market === 'All' || filters.market === b.key
                          ? 1
                          : 0.35
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* 5. OOS Type Donut */}
      <div
        role="region"
        aria-label="OOS type validity breakdown"
        className="rounded border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 print-avoid-break"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              OOS Type (Valid / Invalid / Not recorded)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click a slice to cross-filter
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onShowRecords({
                title: 'Investigations by OOS Type',
                records: filteredRecords,
              })
            }
            className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 no-print"
          >
            Show records
          </button>
        </div>
        <div className="flex h-56 flex-col items-center gap-4 sm:flex-row">
          {filteredRecords.length === 0 ? (
            <div className="flex h-full w-full items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              No records match the filters.
            </div>
          ) : (
            <>
              <div className="h-full w-full sm:w-1/2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Tooltip content={<ChartCountTooltip />} />
                    <Pie
                      data={oosTypeBuckets}
                      dataKey="count"
                      nameKey="label"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={1}
                      className="cursor-pointer"
                      onClick={(entry) => {
                        const b = extractBucket(entry);
                        if (b) {
                          toggleFilter('oosType', b.key as OosConclusion);
                        }
                      }}
                    >
                      {oosTypeBuckets.map((b, idx) => (
                        <Cell
                          key={b.key}
                          fill={donutColors[idx % donutColors.length]}
                          opacity={
                            filters.oosType === 'All' ||
                            filters.oosType === b.key
                              ? 1
                              : 0.35
                          }
                        />
                      ))}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full space-y-2 text-xs sm:w-1/2">
                {oosTypeBuckets.map((b, idx) => (
                  <button
                    key={b.key}
                    type="button"
                    onClick={() =>
                      toggleFilter('oosType', b.key as OosConclusion)
                    }
                    className="flex w-full items-center justify-between rounded border border-slate-200 px-2.5 py-1.5 text-left hover:border-blue-400 dark:border-slate-800 dark:hover:border-blue-600"
                  >
                    <span className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-xs"
                        style={{
                          backgroundColor: donutColors[idx % donutColors.length],
                        }}
                        aria-hidden="true"
                      />
                      <span>{b.label}</span>
                    </span>
                    <span className="font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                      {b.count} ({b.pct.toFixed(1)}%)
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* 6. By Analyst */}
      <div
        role="region"
        aria-label="Investigations by analyst"
        className="rounded border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 print-avoid-break"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              By analyst
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click a bar to cross-filter by analyst
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onShowRecords({
                title: 'Investigations by analyst',
                records: filteredRecords,
              })
            }
            className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 no-print"
          >
            Show records
          </button>
        </div>
        <div className="h-56 w-full">
          {analystBuckets.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              No records match the filters.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={analystBuckets}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="label"
                  width={130}
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartCountTooltip />} />
                <Bar
                  dataKey="count"
                  barSize={12}
                  radius={[0, 2, 2, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const b = extractBucket(entry);
                    if (b) toggleFilter('analyst', b.key);
                  }}
                >
                  {analystBuckets.map((b) => (
                    <Cell
                      key={b.key}
                      fill={b.key === 'Not recorded' ? GREY_MUTED : BLUE_PRIMARY}
                      opacity={
                        filters.analyst === 'All' || filters.analyst === b.key
                          ? 1
                          : 0.35
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* 7. Ageing of open items */}
      <div
        role="region"
        aria-label="Ageing of open investigations"
        className="rounded border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 print-avoid-break"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Ageing of open items (Derived)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Today minus LOGIN DATE
              {missingLoginOpenRecords.length > 0
                ? ` · ${missingLoginOpenRecords.length} open without valid LOGIN DATE`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onShowRecords({
                title: 'Open investigations by age',
                records: filteredRecords.filter(
                  (r) => r.derived.status === 'Open',
                ),
              })
            }
            className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 no-print"
          >
            Show records
          </button>
        </div>
        <div className="h-56 w-full">
          {ageingBuckets.every((b) => b.count === 0) ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-500 dark:text-slate-400">
              No open items with valid LOGIN DATE in the current filter.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={ageingBuckets}
                margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={{ stroke: gridStroke }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: tickFill }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<ChartCountTooltip />} />
                <Bar
                  dataKey="count"
                  barSize={22}
                  radius={[2, 2, 0, 0]}
                  className="cursor-pointer"
                  onClick={(entry) => {
                    const b = extractBucket(entry);
                    if (b) toggleFilter('ageBucket', b.key);
                  }}
                >
                  {ageingBuckets.map((b) => (
                    <Cell
                      key={b.key}
                      fill={BLUE_PRIMARY}
                      opacity={
                        filters.ageBucket === 'All' ||
                        filters.ageBucket === b.key
                          ? 1
                          : 0.35
                      }
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* 8. Repeat products */}
      <div
        role="region"
        aria-label="Repeat products with 2 or more records"
        className="rounded border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 print-avoid-break"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Repeat products (&ge; 2 records in range)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click a bar to cross-filter product; inspect IDs and batches below
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onShowRecords({
                title: 'Repeat products (>= 2 records)',
                records: repeatProducts.flatMap((rp) => rp.records),
              })
            }
            className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 no-print"
          >
            Show records
          </button>
        </div>

        {repeatProducts.length === 0 ? (
          <div className="flex h-56 items-center justify-center text-xs text-slate-500 dark:text-slate-400">
            No products have 2 or more records in the filtered selection.
          </div>
        ) : (
          <div className="space-y-3">
            <div className="h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={repeatProductBuckets.slice(0, 8)}
                  layout="vertical"
                  margin={{ top: 2, right: 16, left: 10, bottom: 2 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: tickFill }}
                    axisLine={{ stroke: gridStroke }}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="label"
                    width={140}
                    tick={{ fontSize: 11, fill: tickFill }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<ChartCountTooltip />} />
                  <Bar
                    dataKey="count"
                    barSize={12}
                    fill={BLUE_PRIMARY}
                    radius={[0, 2, 2, 0]}
                    className="cursor-pointer"
                    onClick={(entry) => {
                      const b = extractBucket(entry);
                      if (b) toggleFilter('product', b.key);
                    }}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="max-h-24 overflow-y-auto border-t border-slate-100 pt-2 text-xs dark:border-slate-800 space-y-1.5">
              {repeatProducts.map((rp) => (
                <div
                  key={rp.product}
                  className="flex flex-wrap items-baseline justify-between gap-2"
                >
                  <button
                    type="button"
                    onClick={() =>
                      onShowRecords({
                        title: `Repeat product: ${rp.product}`,
                        subtitle: `${rp.count} records`,
                        records: rp.records,
                      })
                    }
                    className="font-medium text-blue-700 hover:underline dark:text-blue-400 text-left"
                  >
                    {rp.product} ({rp.count})
                  </button>
                  <span className="text-slate-600 dark:text-slate-400 tabular-nums">
                    IDs: {rp.ids.join(', ')}
                    {rp.batches.length > 0
                      ? ` · Batches: ${rp.batches.join(', ')}`
                      : ' · Batches: Not recorded'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
