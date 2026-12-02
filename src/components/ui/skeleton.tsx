import { cn } from '@/lib/utils';

function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('animate-pulse rounded-[3px] bg-[#EEF0EA]', className)}
      {...props}
    />
  );
}

export { Skeleton };
