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
      {error && <div className="p-3 bg-[#B44343]/10 border border-[#B44343]/30 rounded-[3px] text-sm text-[#B44343]">{error}</div>}
      <input type="hidden" {...register('token')} />
      <div>
        <label className="block text-sm font-medium text-[#263238] mb-1.5">New password</label>
        <input type="password" autoComplete="new-password"
          className="w-full h-10 px-3.5 py-2 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-sm text-[#263238] focus:outline-none focus:border-[#173C32] transition-colors"
          {...register('password')} />
        {errors.password && <p className="mt-1 text-xs text-[#B44343]">{errors.password.message}</p>}
      </div>
      <div>
        <label className="block text-sm font-medium text-[#263238] mb-1.5">Confirm new password</label>
        <input type="password" autoComplete="new-password"
          className="w-full h-10 px-3.5 py-2 bg-[#FFFFFF] border border-[#DDE2DB] rounded-[3px] text-sm text-[#263238] focus:outline-none focus:border-[#173C32] transition-colors"
          {...register('confirmPassword')} />
        {errors.confirmPassword && <p className="mt-1 text-xs text-[#B44343]">{errors.confirmPassword.message}</p>}
      </div>
      <button type="submit" disabled={loading}
        className="w-full h-10 px-4 bg-[#173C32] hover:bg-[#102B24] text-white rounded-[3px] text-sm font-medium transition-colors disabled:opacity-50">
        {loading ? 'Saving...' : 'Set new password'}
      </button>
    </form>
  );
}
