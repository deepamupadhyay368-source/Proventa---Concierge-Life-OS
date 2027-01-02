import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-[var(--radius)] text-sm font-medium ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-[#C8A96E] text-[#0A0E14] font-semibold hover:bg-[#D9BC84] active:bg-[#A68952] shadow-subtle',
        brand: 'bg-[#C8A96E] text-[#0A0E14] font-semibold hover:bg-[#D9BC84] active:bg-[#A68952] shadow-subtle',
        outline: 'border border-[#2B3648] bg-[#111722] text-[#F4EFE6] hover:bg-[#161E2B] hover:border-[#C8A96E]/55',
        ghost: 'text-[#C4BCB0] hover:bg-[#161E2B] hover:text-[#F4EFE6]',
        link: 'text-[#C8A96E] hover:text-[#D9BC84] underline-offset-4 hover:underline p-0 h-auto font-medium',
        destructive: 'bg-[#7F1D1D] text-[#F4EFE6] border border-[#FCA5A5]/30 hover:bg-[#991B1B]',
        secondary: 'bg-[#161E2B] text-[#F4EFE6] hover:bg-[#1E2736] border border-[#2B3648]',
      },
      size: {
        default: 'h-10 px-4 py-2 rounded-[var(--radius)]',
        sm: 'h-8 rounded-[calc(var(--radius)-1px)] px-3 text-xs',
        lg: 'h-11 rounded-[var(--radius)] px-6 text-sm font-medium',
        xl: 'h-12 rounded-[calc(var(--radius)+2px)] px-7 text-base font-semibold',
        icon: 'h-10 w-10 rounded-[var(--radius)]',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading, children, disabled, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        {...props}
      >
        {loading ? (
          <span className="flex items-center gap-2">
            <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
            {children}
          </span>
        ) : children}
      </Comp>
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
