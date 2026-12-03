import * as React from 'react';
import { cn } from '@/lib/utils';

export function PageContainer({
  children,
  className,
  size = 'default',
}: {
  children: React.ReactNode;
  className?: string;
  size?: 'narrow' | 'default' | 'wide';
}) {
  const maxW =
    size === 'narrow' ? 'max-w-4xl' : size === 'wide' ? 'max-w-[1440px]' : 'max-w-7xl';
  return (
    <div className={cn('mx-auto w-full px-4 sm:px-6 lg:px-8', maxW, className)}>
      {children}
    </div>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  subtitle,
  actions,
  className,
  align = 'left',
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  className?: string;
  align?: 'left' | 'center';
}) {
  return (
    <div
      className={cn(
        'flex flex-col gap-3',
        align === 'center'
          ? 'items-center text-center'
          : 'sm:flex-row sm:items-end sm:justify-between',
        className,
      )}
    >
      <div className={cn('space-y-1.5', align === 'center' ? 'max-w-2xl' : 'max-w-3xl')}>
        {eyebrow && (
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#B59A70]">
            {eyebrow}
          </p>
        )}
        <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#263238]">
          {title}
        </h2>
        {subtitle && (
          <p className="text-sm sm:text-base text-[#68736D] leading-relaxed">{subtitle}</p>
        )}
      </div>
      {actions && <div className="shrink-0 flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function InstitutionalCard({
  children,
  className,
  muted = false,
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { muted?: boolean }) {
  return (
    <div
      className={cn(
        'border border-[#DDE2DB] rounded-[4px] shadow-[0_1px_2px_rgba(38,50,56,0.04)]',
        muted ? 'bg-[#EEF0EA]/60' : 'bg-[#FFFFFF]',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function InstitutionalCardHeader({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('px-5 py-4 border-b border-[#DDE2DB] flex items-center justify-between gap-4', className)}>
      {children}
    </div>
  );
}

export function InstitutionalCardContent({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn('p-5', className)}>{children}</div>;
}

export function InstitutionalCardFooter({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('px-5 py-3.5 border-t border-[#DDE2DB] bg-[#F7F7F2]/60 flex items-center justify-between gap-3', className)}>
      {children}
    </div>
  );
}

export type StatusTone = 'neutral' | 'primary' | 'accent' | 'success' | 'warning' | 'danger';

const STATUS_STYLES: Record<StatusTone, string> = {
  neutral: 'bg-[#EEF0EA] text-[#263238] border-[#DDE2DB]',
  primary: 'bg-[#173C32]/10 text-[#173C32] border-[#173C32]/25',
  accent: 'bg-[#B59A70]/15 text-[#7A623E] border-[#B59A70]/35',
  success: 'bg-[#28734D]/10 text-[#28734D] border-[#28734D]/25',
  warning: 'bg-[#A66A20]/10 text-[#A66A20] border-[#A66A20]/25',
  danger: 'bg-[#B44343]/10 text-[#B44343] border-[#B44343]/25',
};

export function StatusBadge({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode;
  tone?: StatusTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-[3px] border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em]',
        STATUS_STYLES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function RiskIndicator({
  level,
  label,
  className,
}: {
  level: 'LOW' | 'MODERATE' | 'ELEVATED' | 'HIGH' | 'CRITICAL' | 'VERIFIED' | 'UNVERIFIED' | string;
  label?: string;
  className?: string;
}) {
  const normalized = (level || 'UNVERIFIED').toUpperCase();
  let tone: StatusTone = 'neutral';
  let dotColor = 'bg-[#68736D]';

  if (normalized === 'LOW' || normalized === 'VERIFIED' || normalized === 'PASS') {
    tone = 'success';
    dotColor = 'bg-[#28734D]';
  } else if (normalized === 'MODERATE' || normalized === 'MEDIUM' || normalized === 'FLAGGED') {
    tone = 'warning';
    dotColor = 'bg-[#A66A20]';
  } else if (normalized === 'ELEVATED' || normalized === 'HIGH' || normalized === 'CRITICAL' || normalized === 'FAIL') {
    tone = 'danger';
    dotColor = 'bg-[#B44343]';
  }

  return (
    <StatusBadge tone={tone} className={className}>
      <span className={cn('h-1.5 w-1.5 rounded-[1px]', dotColor)} />
      {label ?? normalized}
    </StatusBadge>
  );
}

export function MetricDisplay({
  label,
  value,
  subtext,
  badge,
  accent = 'forest',
  className,
}: {
  label: string;
  value: React.ReactNode;
  subtext?: string;
  badge?: React.ReactNode;
  accent?: 'forest' | 'brass' | 'success' | 'warning' | 'danger' | 'none';
  className?: string;
}) {
  const accentBorder =
    accent === 'forest'
      ? 'border-t-2 border-t-[#173C32]'
      : accent === 'brass'
      ? 'border-t-2 border-t-[#B59A70]'
      : accent === 'success'
      ? 'border-t-2 border-t-[#28734D]'
      : accent === 'warning'
      ? 'border-t-2 border-t-[#A66A20]'
      : accent === 'danger'
      ? 'border-t-2 border-t-[#B44343]'
      : '';

  return (
    <div
      className={cn(
        'bg-[#FFFFFF] border border-[#DDE2DB] rounded-[4px] p-4 sm:p-5 flex flex-col justify-between gap-2.5 shadow-[0_1px_2px_rgba(38,50,56,0.03)]',
        accentBorder,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-mono font-semibold uppercase tracking-[0.12em] text-[#68736D]">
          {label}
        </span>
        {badge}
      </div>
      <div className="font-mono tabular-nums text-lg sm:text-xl xl:text-[22px] font-bold text-[#263238] tracking-tight leading-snug break-words">
        {value}
      </div>
      {subtext && <p className="text-xs text-[#68736D] leading-snug">{subtext}</p>}
    </div>
  );
}

export function ExecutiveBanner({
  eyebrow,
  title,
  description,
  badges,
  actions,
  metrics,
  className,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  badges?: React.ReactNode;
  actions?: React.ReactNode;
  metrics?: Array<{ label: string; value: React.ReactNode }>;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'bg-[#173C32] text-[#FFFFFF] border border-[#102B24] rounded-[4px] p-6 sm:p-8 relative overflow-hidden',
        className,
      )}
    >
      <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#B59A70]" aria-hidden="true" />
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2.5">
            {eyebrow && (
              <span className="text-[10px] font-mono font-semibold uppercase tracking-[0.18em] text-[#B59A70]">
                {eyebrow}
              </span>
            )}
            {badges && (
              <div className="flex flex-wrap items-center gap-2 [&>*]:bg-white/15 [&>*]:text-[#FFFFFF] [&>*]:border-white/25">
                {badges}
              </div>
            )}
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-normal tracking-tight text-[#FFFFFF]">
            {title}
          </h1>
          {description && (
            <p className="text-xs sm:text-sm text-[#DDE2DB] leading-relaxed max-w-2xl">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
      </div>

      {metrics && metrics.length > 0 && (
        <div className="mt-6 pt-5 border-t border-white/15 grid grid-cols-2 sm:grid-cols-4 gap-4">
          {metrics.map((m) => (
            <div key={m.label} className="space-y-0.5">
              <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#DDE2DB]/80">
                {m.label}
              </div>
              <div className="text-base sm:text-lg font-mono font-semibold text-[#FFFFFF] tabular-nums">
                {m.value}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function UnderlineTabBar<T extends string>({
  tabs,
  activeId,
  onSelect,
  className,
}: {
  tabs: ReadonlyArray<{ id: T; label: string; count?: number | string }>;
  activeId: T;
  onSelect: (id: T) => void;
  className?: string;
}) {
  return (
    <div className={cn('border-b border-[#DDE2DB] overflow-x-auto', className)}>
      <div className="flex items-center gap-1 min-w-max">
        {tabs.map((tab) => {
          const active = tab.id === activeId;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelect(tab.id)}
              className={cn(
                'px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5',
                active
                  ? 'border-[#173C32] text-[#173C32]'
                  : 'border-transparent text-[#68736D] hover:text-[#263238] hover:border-[#DDE2DB]',
              )}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={cn(
                    'text-[10px] font-mono px-1.5 py-0.5 rounded-[2px]',
                    active ? 'bg-[#173C32] text-white' : 'bg-[#EEF0EA] text-[#68736D]',
                  )}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DataTable({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'w-full overflow-x-auto bg-[#FFFFFF] border border-[#DDE2DB] rounded-[4px]',
        className,
      )}
    >
      <table className="w-full text-left border-collapse text-sm text-[#263238]">
        {children}
      </table>
    </div>
  );
}

export function LoadingState({
  label = 'Loading intelligence data…',
  className,
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'bg-[#FFFFFF] border border-[#DDE2DB] rounded-[4px] p-8 flex flex-col items-center justify-center gap-3 text-center',
        className,
      )}
    >
      <div className="h-5 w-5 border-2 border-[#DDE2DB] border-t-[#173C32] rounded-full animate-spin" />
      <p className="text-sm text-[#68736D] font-medium">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  className,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'bg-[#FFFFFF] border border-[#DDE2DB] rounded-[4px] p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-3',
        className,
      )}
    >
      {icon && (
        <div className="h-10 w-10 rounded-[4px] bg-[#EEF0EA] border border-[#DDE2DB] flex items-center justify-center text-[#173C32]">
          {icon}
        </div>
      )}
      <div className="space-y-1 max-w-md">
        <h3 className="text-base font-semibold text-[#263238]">{title}</h3>
        <p className="text-sm text-[#68736D] leading-relaxed">{description}</p>
      </div>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}

export function ErrorBanner({
  title = 'Unable to load record',
  message,
  action,
  className,
}: {
  title?: string;
  message: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      role="alert"
      className={cn(
        'bg-[#B44343]/8 border border-[#B44343]/30 rounded-[4px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
        className,
      )}
    >
      <div className="space-y-0.5">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#B44343]">
          {title}
        </p>
        <p className="text-sm text-[#263238]">{message}</p>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function ModalDialog({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidth = 'max-w-2xl',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#263238]/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="institutional-modal-title"
    >
      <div
        className={cn(
          'w-full bg-[#FFFFFF] border border-[#DDE2DB] rounded-[4px] shadow-[0_8px_24px_rgba(38,50,56,0.14)] overflow-hidden flex flex-col max-h-[90vh]',
          maxWidth,
        )}
      >
        <div className="px-5 py-4 border-b border-[#DDE2DB] flex items-start justify-between gap-4 bg-[#F7F7F2]/70">
          <div>
            <h3 id="institutional-modal-title" className="text-base font-semibold text-[#263238]">
              {title}
            </h3>
            {subtitle && <p className="text-xs text-[#68736D] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-[#68736D] hover:text-[#263238] border border-[#DDE2DB] bg-[#FFFFFF] px-2.5 py-1 rounded-[3px]"
          >
            Close
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-[#DDE2DB] bg-[#F7F7F2]/70 flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
