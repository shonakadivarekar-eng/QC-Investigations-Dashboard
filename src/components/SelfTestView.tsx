import { X } from 'lucide-react';
import { useMemo } from 'react';
import { runDomainSelfTests } from '../domain/selftest';

interface SelfTestViewProps {
  open: boolean;
  onClose: () => void;
}

export function SelfTestView({ open, onClose }: SelfTestViewProps) {
  const report = useMemo(() => (open ? runDomainSelfTests() : null), [open]);

  if (!open || !report) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="Domain function self-test runner"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Domain logic self-test (synthetic test inputs only)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Passed {report.passed} of {report.total} checks · Synthetic inputs are isolated from live workbook data
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close self-test view"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2 text-xs">
          {report.results.map((res) => (
            <div
              key={res.name}
              className="flex items-start justify-between gap-3 rounded border border-slate-200 p-2.5 dark:border-slate-800"
            >
              <div>
                <div className="font-medium text-slate-900 dark:text-slate-100">
                  {res.name}
                </div>
                <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                  {res.detail}
                </div>
              </div>
              <span
                className={`shrink-0 rounded px-2 py-0.5 font-semibold ${
                  res.passed
                    ? 'bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300'
                    : 'bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300'
                }`}
              >
                {res.passed ? 'PASS' : 'FAIL'}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
