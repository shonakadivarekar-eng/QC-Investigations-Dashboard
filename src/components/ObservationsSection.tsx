import { FORMULA_DOCS } from '../domain/constants';
import type { Observation, QCRecord, SourceRecordsContext } from '../types/qc';
import { FormulaTooltip } from './FormulaTooltip';

interface ObservationsSectionProps {
  observations: Observation[];
  recordByUid: Map<string, QCRecord>;
  onShowRecords: (ctx: SourceRecordsContext) => void;
}

export function ObservationsSection({
  observations,
  recordByUid,
  onShowRecords,
}: ObservationsSectionProps) {
  return (
    <section
      aria-label="Rule-based observations"
      className="rounded border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 print-avoid-break"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Rule-based observations
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Deterministic statements computed directly from filtered records
          </p>
        </div>
        <FormulaTooltip
          formula={FORMULA_DOCS.observations}
          label="How are observations generated?"
        />
      </div>

      {observations.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          No observations available for the current selection.
        </p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {observations.map((obs) => {
            const linkedRecords = obs.recordUids
              .map((uid) => recordByUid.get(uid))
              .filter((r): r is QCRecord => Boolean(r));

            return (
              <div
                key={obs.id}
                className="flex flex-col gap-1.5 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm text-slate-900 dark:text-slate-100">
                    {obs.sentence}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Rule: {obs.rule}
                  </p>
                </div>
                {linkedRecords.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      onShowRecords({
                        title: obs.title,
                        subtitle: obs.rule,
                        records: linkedRecords,
                      })
                    }
                    className="shrink-0 self-start text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 whitespace-nowrap no-print"
                  >
                    Show records ({linkedRecords.length})
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
