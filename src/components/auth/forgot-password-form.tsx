'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { passwordResetRequestSchema } from '@/lib/validation/schemas';
import type { z } from 'zod';

type FormData = z.infer<typeof passwordResetRequestSchema>;

export function ForgotPasswordForm() {
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    resolver: zodResolver(passwordResetRequestSchema),
  });

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    try {
      await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
    } finally {
      setLoading(false);
      setSubmitted(true);
    }
  };

  if (submitted) {
    return <p className="text-sm text-[#C4BCB0]">If that email is registered, a reset link has been sent. Check your inbox.</p>;
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-[#F4EFE6] mb-1.5">Email</label>
        <input id="email" type="email" autoComplete="email"
          className="w-full h-10 px-3.5 py-2 bg-[#111722] border border-[#1E2736] rounded-[3px] text-sm text-[#F4EFE6] focus:outline-none focus:border-[#C8A96E] transition-colors"
          {...register('email')} />
        {errors.email && <p className="mt-1 text-xs text-rose-300">{errors.email.message}</p>}
      </div>
      <button type="submit" disabled={loading}
        className="w-full h-10 px-4 bg-[#C8A96E] hover:bg-[#D9BC84] text-[#0A0E14] rounded-[3px] text-sm font-medium transition-colors disabled:opacity-50">
        {loading ? 'Sending...' : 'Send reset link'}
      </button>
    </form>
  );
}

