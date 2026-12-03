import * as React from 'react';
import { cn } from '@/lib/utils';

const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      className={cn(
        'flex min-h-[80px] w-full rounded-[3px] border border-[#DDE2DB] bg-[#FFFFFF] px-3 py-2 text-sm text-[#263238] ring-offset-[#F7F7F2] placeholder:text-[#68736D]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#173C32] focus-visible:ring-offset-1 focus-visible:border-[#173C32] disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      ref={ref}
      {...props}
    />
  )
);
Textarea.displayName = 'Textarea';

export { Textarea };
