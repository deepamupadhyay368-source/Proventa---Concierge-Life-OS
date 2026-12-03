import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-[3px] border px-2.5 py-0.5 text-[11px] font-medium tracking-wide transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-[#173C32] text-white',
        brand: 'border-[#DDE2DB] bg-[#EEF0EA] text-[#173C32]',
        secondary: 'border-[#DDE2DB] bg-[#EEF0EA] text-[#263238]',
        outline: 'border-[#DDE2DB] bg-[#FFFFFF] text-[#263238]',
        silver: 'border-[#DDE2DB] bg-[#F7F7F2] text-[#68736D]',
        success: 'border-[#28734D]/25 bg-[#28734D]/10 text-[#28734D]',
        warning: 'border-[#A66A20]/25 bg-[#A66A20]/10 text-[#A66A20]',
        destructive: 'border-[#B44343]/25 bg-[#B44343]/10 text-[#B44343]',
        info: 'border-[#B59A70]/35 bg-[#B59A70]/12 text-[#7A623E]',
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
