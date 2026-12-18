import { HelpCircle } from 'lucide-react';
import { useState } from 'react';

interface FormulaTooltipProps {
  formula: string;
  label?: string;
}

export function FormulaTooltip({
  formula,
  label = 'How is this calculated?',
}: FormulaTooltipProps) {
  const [open, setOpen] = useState(false);

  return (
    <span
      className="relative inline-flex items-center no-print"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        aria-label={label}
        title={formula}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        className="inline-flex items-center justify-center rounded p-0.5 text-slate-400 hover:text-slate-700 dark:text-slate-500 dark:hover:text-slate-200 focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute right-0 top-6 z-40 w-72 rounded border border-slate-300 bg-white p-2.5 text-left text-xs leading-relaxed text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <span className="block font-semibold text-slate-900 dark:text-slate-100 mb-1">
            {label}
          </span>
          {formula}
        </span>
      )}
    </span>
  );
}
