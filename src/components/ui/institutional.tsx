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
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#C8A96E]">
            {eyebrow}
          </p>
        )}
        <h2 className="font-editorial text-2xl sm:text-3xl font-normal tracking-tight text-[#F4EFE6]">
          {title}
        </h2>
        {subtitle && (
          <p className="text-sm sm:text-base text-[#C4BCB0] leading-relaxed">{subtitle}</p>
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
        'border border-[#1E2736] rounded-[4px] shadow-[0_6px_24px_rgba(0,0,0,0.28)]',
        muted ? 'bg-[#0D131D]' : 'bg-[#111722]',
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
    <div className={cn('px-5 py-4 border-b border-[#1E2736] flex items-center justify-between gap-4', className)}>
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
    <div className={cn('px-5 py-3.5 border-t border-[#1E2736] bg-[#0D131D]/80 flex items-center justify-between gap-3', className)}>
      {children}
    </div>
  );
}

export type StatusTone = 'neutral' | 'primary' | 'accent' | 'success' | 'warning' | 'danger';

const STATUS_STYLES: Record<StatusTone, string> = {
  neutral: 'bg-[#161E2B] text-[#F4EFE6] border-[#2B3648]',
  primary: 'bg-[#C8A96E]/12 text-[#C8A96E] border-[#C8A96E]/35',
  accent: 'bg-[#C8A96E]/15 text-[#D9BC84] border-[#C8A96E]/40',
  success: 'bg-emerald-950/50 text-emerald-300 border-emerald-700/50',
  warning: 'bg-amber-950/50 text-amber-300 border-amber-700/50',
  danger: 'bg-rose-950/50 text-rose-300 border-rose-700/50',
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
  let dotColor = 'bg-[#8A8374]';

  if (normalized === 'LOW' || normalized === 'VERIFIED' || normalized === 'PASS') {
    tone = 'success';
    dotColor = 'bg-emerald-400';
  } else if (normalized === 'MODERATE' || normalized === 'MEDIUM' || normalized === 'FLAGGED') {
    tone = 'warning';
    dotColor = 'bg-amber-400';
  } else if (normalized === 'ELEVATED' || normalized === 'HIGH' || normalized === 'CRITICAL' || normalized === 'FAIL') {
    tone = 'danger';
    dotColor = 'bg-rose-400';
  }

  return (
    <StatusBadge tone={tone} className={className}>
      <span className={cn('h-1.5 w-1.5 rounded-[1px]', dotColor)} />
      {label ?? normalized}
    </StatusBadge>
  );
}

const ENUM_DISPLAY_LABELS: Record<string, string> = {
  INSUFFICIENT_DATA: 'Insufficient Data',
  INSUFFICIENT_EVIDENCE: 'Insufficient Evidence',
  NOT_AVAILABLE: 'Not Available',
};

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
      ? 'border-t-2 border-t-[#C8A96E]'
      : accent === 'brass'
      ? 'border-t-2 border-t-[#C8A96E]'
      : accent === 'success'
      ? 'border-t-2 border-t-emerald-500'
      : accent === 'warning'
      ? 'border-t-2 border-t-amber-500'
      : accent === 'danger'
      ? 'border-t-2 border-t-rose-500'
      : '';

  const formattedValue =
    typeof value === 'string' && ENUM_DISPLAY_LABELS[value]
      ? ENUM_DISPLAY_LABELS[value]
      : value;
  const isEnumLabel = typeof value === 'string' && Boolean(ENUM_DISPLAY_LABELS[value]);

  return (
    <div
      className={cn(
        'bg-[#111722] border border-[#1E2736] rounded-[4px] p-4 sm:p-5 flex flex-col justify-between gap-2.5 shadow-[0_4px_16px_rgba(0,0,0,0.22)] min-w-0',
        accentBorder,
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#C4BCB0]">
          {label}
        </span>
        {badge}
      </div>
      <div
        className={cn(
          'tabular-nums font-normal text-[#F4EFE6] tracking-tight leading-snug',
          isEnumLabel ? 'text-base sm:text-lg font-medium' : 'text-xl sm:text-2xl',
        )}
        title={typeof value === 'string' ? value : undefined}
      >
        {formattedValue}
      </div>
      {subtext && <p className="text-xs text-[#8A8374] leading-snug">{subtext}</p>}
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
        'bg-[#0D131D] text-[#F4EFE6] border border-[#1E2736] rounded-[4px] p-6 sm:p-8 relative overflow-hidden shadow-[0_12px_36px_rgba(0,0,0,0.35)]',
        className,
      )}
    >
      <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#C8A96E]" aria-hidden="true" />
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2.5">
            {eyebrow && (
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#C8A96E]">
                {eyebrow}
              </span>
            )}
            {badges && (
              <div className="flex flex-wrap items-center gap-2 [&>*]:bg-[#C8A96E]/12 [&>*]:text-[#D9BC84] [&>*]:border-[#C8A96E]/35">
                {badges}
              </div>
            )}
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight text-[#F4EFE6]">
            {title}
          </h1>
          {description && (
            <p className="text-xs sm:text-sm text-[#C4BCB0] leading-relaxed max-w-2xl">
              {description}
            </p>
          )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
      </div>

      {metrics && metrics.length > 0 && (
        <div className="mt-6 pt-5 border-t border-[#1E2736] grid grid-cols-2 sm:grid-cols-4 gap-4">
          {metrics.map((m) => (
            <div key={m.label} className="space-y-0.5 min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#8A8374]">
                {m.label}
              </div>
              <div className="text-sm sm:text-lg font-mono font-semibold text-[#F4EFE6] tabular-nums whitespace-nowrap">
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
    <div className={cn('border-b border-[#1E2736] overflow-x-auto', className)}>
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
                  ? 'border-[#C8A96E] text-[#C8A96E]'
                  : 'border-transparent text-[#C4BCB0] hover:text-[#F4EFE6] hover:border-[#2B3648]',
              )}
            >
              <span>{tab.label}</span>
              {tab.count !== undefined && (
                <span
                  className={cn(
                    'text-[10px] font-mono px-1.5 py-0.5 rounded-[2px]',
                    active ? 'bg-[#C8A96E] text-[#0A0E14]' : 'bg-[#161E2B] text-[#C4BCB0]',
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
        'w-full bg-[#111722] border border-[#1E2736] rounded-[4px]',
        className,
      )}
    >
      <div
        className="lg:hidden px-3.5 py-1.5 text-[10px] font-mono uppercase tracking-wider text-[#8A8374] border-b border-[#1E2736] text-right"
        aria-hidden="true"
      >
        Swipe table &rarr;
      </div>
      <div className="w-full overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm text-[#F4EFE6]">
          {children}
        </table>
      </div>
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
        'bg-[#111722] border border-[#1E2736] rounded-[4px] p-8 flex flex-col items-center justify-center gap-3 text-center',
        className,
      )}
    >
      <div className="h-5 w-5 border-2 border-[#2B3648] border-t-[#C8A96E] rounded-full animate-spin" />
      <p className="text-sm text-[#C4BCB0] font-medium">{label}</p>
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
        'bg-[#111722] border border-[#1E2736] rounded-[4px] p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-3',
        className,
      )}
    >
      {icon && (
        <div className="h-10 w-10 rounded-[4px] bg-[#161E2B] border border-[#C8A96E]/35 flex items-center justify-center text-[#C8A96E]">
          {icon}
        </div>
      )}
      <div className="space-y-1 max-w-md">
        <h3 className="text-base font-semibold text-[#F4EFE6]">{title}</h3>
        <p className="text-sm text-[#C4BCB0] leading-relaxed">{description}</p>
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
        'bg-rose-950/40 border border-rose-700/50 rounded-[4px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
        className,
      )}
    >
      <div className="space-y-0.5">
        <p className="text-xs font-semibold uppercase tracking-[0.1em] text-rose-300">
          {title}
        </p>
        <p className="text-sm text-[#F4EFE6]">{message}</p>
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70"
      role="dialog"
      aria-modal="true"
      aria-labelledby="institutional-modal-title"
    >
      <div
        className={cn(
          'w-full bg-[#111722] border border-[#1E2736] rounded-[4px] shadow-[0_18px_50px_rgba(0,0,0,0.55)] overflow-hidden flex flex-col max-h-[90vh]',
          maxWidth,
        )}
      >
        <div className="px-5 py-4 border-b border-[#1E2736] flex items-start justify-between gap-4 bg-[#0D131D]">
          <div>
            <h3 id="institutional-modal-title" className="text-base font-semibold text-[#F4EFE6]">
              {title}
            </h3>
            {subtitle && <p className="text-xs text-[#C4BCB0] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-[#C4BCB0] hover:text-[#F4EFE6] border border-[#2B3648] bg-[#111722] px-2.5 py-1 rounded-[3px]"
          >
            Close
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-[#1E2736] bg-[#0D131D] flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
