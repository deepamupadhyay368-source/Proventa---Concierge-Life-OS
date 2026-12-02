import * as React from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, error, ...props }, ref) => (
    <input
      type={type}
      className={cn(
        'flex h-10 w-full rounded-[3px] border bg-[#FFFFFF] px-3 py-2 text-sm text-[#263238] ring-offset-[#F7F7F2] placeholder:text-[#68736D]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#173C32] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 transition-colors',
        error ? 'border-[#B44343] focus-visible:ring-[#B44343]' : 'border-[#DDE2DB] focus-visible:border-[#173C32]',
        className,
      )}
      ref={ref}
      {...props}
    />
  )
);
Input.displayName = 'Input';

export { Input };
