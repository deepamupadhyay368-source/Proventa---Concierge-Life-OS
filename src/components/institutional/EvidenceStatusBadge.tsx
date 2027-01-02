import { EVIDENCE_STATUS_META, type EvidenceStatusCode } from '@/lib/institutional/config';

export function EvidenceStatusBadge({
  status,
  className = '',
}: {
  status: EvidenceStatusCode;
  className?: string;
}) {
  const meta = EVIDENCE_STATUS_META[status];
  return (
    <span
      title={meta.description}
      className={`inline-flex items-center px-2 py-0.5 border rounded-[2px] font-mono text-[10px] font-semibold tracking-[0.08em] uppercase whitespace-nowrap ${meta.badgeClass} ${className}`}
    >
      {meta.label}
    </span>
  );
}
