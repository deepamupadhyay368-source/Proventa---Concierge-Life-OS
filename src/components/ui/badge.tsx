import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-[calc(var(--radius)-2px)] border px-2.5 py-0.5 text-[11px] font-medium tracking-wide transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-[var(--brand-navy)] text-white',
        brand: 'border-[#BFDBFE] bg-[var(--brand-blue-soft)] text-[var(--brand-navy)]',
        secondary: 'border-border bg-secondary text-foreground',
        outline: 'border-border bg-background text-foreground',
        silver: 'border-border bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
        success: 'border-[#A7F3D0] bg-[var(--status-success-bg)] text-[var(--status-success)]',
        warning: 'border-[#FDE68A] bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
        destructive: 'border-[#FECACA] bg-[var(--status-danger-bg)] text-[var(--status-danger)]',
        info: 'border-[#BFDBFE] bg-[var(--status-info-bg)] text-[var(--status-info)]',
      },
    },
    defaultVariants: { variant: 'default' },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <div className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
