import { AlertTriangle, CheckCircle2, Clock, Lock, XCircle } from 'lucide-react';

interface StatusBadgeProps {
  status: string;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const s = status.toLowerCase();

  let style =
    'border-slate-300 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';
  let Icon = Clock;

  if (
    s.includes('in stock') ||
    s === 'pass' ||
    s === 'passed qc' ||
    s === 'received' ||
    s === 'ready for dispatch'
  ) {
    style =
      'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300';
    Icon = CheckCircle2;
  } else if (
    s.includes('low stock') ||
    s.includes('in process') ||
    s === 'pending' ||
    s === 'remnant' ||
    s === 'partially received' ||
    s === 're-dye'
  ) {
    style =
      'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/70 dark:text-amber-300';
    Icon = AlertTriangle;
  } else if (s.includes('reject') || s.includes('out of stock')) {
    style =
      'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950/70 dark:text-rose-300';
    Icon = XCircle;
  } else if (s.includes('reserved') || s.includes('allocated') || s === 'ordered') {
    style =
      'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950/70 dark:text-blue-300';
    Icon = Lock;
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${style}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
}
