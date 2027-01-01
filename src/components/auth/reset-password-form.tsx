'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { passwordResetSchema } from '@/lib/validation/schemas';
import type { z } from 'zod';

type FormData = z.infer<typeof passwordResetSchema>;

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(passwordResetSchema),
    defaultValues: { token },
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (res.ok) {
        router.push('/sign-in?reset=true');
      } else {
        const json = await res.json();
        setError(json.error ?? 'Failed to reset password.');
      }
    } catch {
      setError('Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {error && <div className="p-3 bg-[#B44343]/10 border border-[#B44343]/30 rounded-[3px] text-sm text-rose-300">{error}</div>}
      <input type="hidden" {...register('token')} />
      <div>
        <label className="block text-sm font-medium text-[#F4EFE6] mb-1.5">New password</label>
        <input type="password" autoComplete="new-password"
          className="w-full h-10 px-3.5 py-2 bg-[#111722] border border-[#1E2736] rounded-[3px] text-sm text-[#F4EFE6] focus:outline-none focus:border-[#C8A96E] transition-colors"
          {...register('password')} />
        {errors.password && <p className="mt-1 text-xs text-rose-300">{errors.password.message}</p>}
      </div>
      <div>
        <label className="block text-sm font-medium text-[#F4EFE6] mb-1.5">Confirm new password</label>
        <input type="password" autoComplete="new-password"
          className="w-full h-10 px-3.5 py-2 bg-[#111722] border border-[#1E2736] rounded-[3px] text-sm text-[#F4EFE6] focus:outline-none focus:border-[#C8A96E] transition-colors"
          {...register('confirmPassword')} />
        {errors.confirmPassword && <p className="mt-1 text-xs text-rose-300">{errors.confirmPassword.message}</p>}
      </div>
      <button type="submit" disabled={loading}
        className="w-full h-10 px-4 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] rounded-[3px] text-sm font-medium transition-colors disabled:opacity-50">
        {loading ? 'Saving...' : 'Set new password'}
      </button>
    </form>
  );
}
