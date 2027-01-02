'use client';

import { Toaster as SonnerToaster } from 'sonner';

type ToasterProps = React.ComponentProps<typeof SonnerToaster>;

export function Toaster({ ...props }: ToasterProps) {
  return (
    <SonnerToaster
      theme="dark"
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            'group toast group-[.toaster]:bg-[#111722] group-[.toaster]:text-[#F4EFE6] group-[.toaster]:border-[#C8A96E]/35 group-[.toaster]:shadow-elevated group-[.toaster]:rounded-[4px]',
          description: 'group-[.toast]:text-[#C4BCB0]',
          actionButton:
            'group-[.toast]:bg-[#C8A96E] group-[.toast]:text-[#0A0E14] group-[.toast]:font-semibold',
          cancelButton:
            'group-[.toast]:bg-[#161E2B] group-[.toast]:text-[#F4EFE6] group-[.toast]:border group-[.toast]:border-[#2B3648]',
        },
      }}
      {...props}
    />
  );
}
