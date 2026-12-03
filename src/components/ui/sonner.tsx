'use client';

import { Toaster as SonnerToaster } from 'sonner';

type ToasterProps = React.ComponentProps<typeof SonnerToaster>;

export function Toaster({ ...props }: ToasterProps) {
  return (
    <SonnerToaster
      theme="light"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            'group toast group-[.toaster]:bg-[#FFFFFF] group-[.toaster]:text-[#263238] group-[.toaster]:border-[#DDE2DB] group-[.toaster]:shadow-md group-[.toaster]:rounded-[4px]',
          description: 'group-[.toast]:text-[#68736D]',
          actionButton:
            'group-[.toast]:bg-[#173C32] group-[.toast]:text-white',
          cancelButton:
            'group-[.toast]:bg-[#EEF0EA] group-[.toast]:text-[#263238]',
        },
      }}
      {...props}
    />
  );
}
