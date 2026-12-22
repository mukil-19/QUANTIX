import { useState } from 'react';
import { AlertCircle, CheckCircle2, ChevronDown, ChevronUp, HelpCircle } from 'lucide-react';
import type { MathVerification } from '../types.ts';

interface VerificationCardProps {
  verification: MathVerification;
}

export function VerificationCard({ verification }: VerificationCardProps) {
  const [expanded, setExpanded] = useState(false);

  if (verification.status === 'not_applicable') return null;

  const isVerified = verification.status === 'verified';
  const isFailed = verification.status === 'failed';

  const containerClasses = isVerified
    ? 'border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200'
    : isFailed
      ? 'border-amber-200 dark:border-amber-900/70 bg-amber-50/80 dark:bg-amber-950/35 text-amber-900 dark:text-amber-200'
      : 'border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300';

  const label = isVerified
    ? 'Verified'
    : isFailed
      ? 'Check mismatch'
      : 'Not auto-verified';

  const Icon = isVerified ? CheckCircle2 : isFailed ? AlertCircle : HelpCircle;

  return (
    <div className={`mt-4 rounded-xl border px-3.5 py-2.5 text-sm ${containerClasses}`}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <Icon className="h-4 w-4 shrink-0" />
          <span className="font-semibold whitespace-nowrap shrink-0">{label}</span>
          <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="text-xs sm:text-sm opacity-90 truncate">{verification.summary}</span>
        </div>

        {verification.checks.length > 0 && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium opacity-80 hover:opacity-100 whitespace-nowrap shrink-0 cursor-pointer"
            aria-expanded={expanded}
          >
            <span>{expanded ? 'Hide checks' : 'Details'}</span>
            {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        )}
      </div>

      {expanded && verification.checks.length > 0 && (
        <div className="mt-2.5 pt-2.5 border-t border-current/10 space-y-2">
          {verification.checks.map((check, i) => (
            <div key={i} className="text-xs space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium">{check.label}</span>
                <span className="font-mono opacity-80">
                  {check.passed ? 'Passed' : 'Failed'}
                </span>
              </div>
              <div className="font-mono opacity-85 break-all">{check.expression}</div>
              <div className="opacity-75">{check.detail}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
