import { cn } from '@/lib/utils';

type BadgeVariant = 'success' | 'warning' | 'error' | 'info' | 'neutral';

interface BadgeProps {
  children: React.ReactNode;
  variant?: BadgeVariant;
  className?: string;
}

const variants: Record<BadgeVariant, string> = {
  success: 'bg-[#10B981]/10 text-green-700 border-green-200',
  warning: 'bg-[#F59E0B]/10 text-[#FCD34D] border-[#FCD34D]/30',
  error: 'bg-[#EF4444]/10 text-[#FCA5A5] border-[#FCA5A5]/30',
  info: 'bg-[#3B82F6]/10 text-[#93C5FD] border-[#93C5FD]/30',
  neutral: 'bg-[#0A0E14] text-[#C8A96E] border-[#1E2736]',
};

export function Badge({ children, variant = 'neutral', className }: BadgeProps) {
  return (
    <span className={cn('inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium', variants[variant], className)}>
      {children}
    </span>
  );
}
