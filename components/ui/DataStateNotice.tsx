import Link from 'next/link';

interface DataStateNoticeProps {
  variant: 'error' | 'empty' | 'slow';
  title: string;
  description: string;
  retryHref?: string;
  actionLabel?: string;
  onRetry?: () => void;
  compact?: boolean;
}

export function DataStateNotice({
  variant,
  title,
  description,
  retryHref,
  actionLabel = '다시 시도',
  onRetry,
  compact = false,
}: DataStateNoticeProps) {
  const badge =
    variant === 'error'
      ? { code: 'API / STORAGE ERROR', cls: 'bg-[var(--status-fail)] text-white' }
      : variant === 'slow'
        ? { code: 'DELAYED RESPONSE', cls: 'bg-[var(--accent-aviation)] text-[var(--surface-steel)]' }
        : { code: 'EMPTY RESULT', cls: 'bg-zinc-800 text-zinc-100' };

  const borderCls =
    variant === 'error'
      ? 'border-[var(--status-fail)] bg-[var(--status-fail-bg)]'
      : variant === 'slow'
        ? 'border-[var(--status-warn)] bg-[var(--status-warn-bg)]'
        : 'border-dashed border-[var(--surface-steel)] bg-[var(--surface-boarding)]';

  return (
    <section
      role={variant === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border-2 ${borderCls} ${compact ? 'p-4' : 'p-6'}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <span className={`inline-flex rounded px-2 py-0.5 font-mono-num text-[10px] font-bold ${badge.cls}`}>
            {badge.code}
          </span>
          <h2 className="text-base font-extrabold text-[var(--ink-primary)]">{title}</h2>
          <p className="text-xs leading-relaxed text-[var(--ink-muted)]">{description}</p>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2 text-xs font-bold">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="touch-target inline-flex items-center rounded-lg bg-[var(--surface-steel)] px-4 py-2 text-[var(--accent-aviation)]"
            >
              {actionLabel}
            </button>
          )}
          {!onRetry && retryHref && (
            <Link
              href={retryHref}
              className="touch-target inline-flex items-center rounded-lg bg-[var(--surface-steel)] px-4 py-2 text-[var(--accent-aviation)]"
            >
              {actionLabel}
            </Link>
          )}
          <Link
            href="/"
            className="touch-target inline-flex items-center rounded-lg border border-[var(--surface-steel)] bg-white px-4 py-2 text-[var(--surface-steel)]"
          >
            철제틀 시험으로 이동
          </Link>
        </div>
      </div>
    </section>
  );
}
