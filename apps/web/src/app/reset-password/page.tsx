'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ResetPasswordInput, resetPasswordSchema } from '@postcraft/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Logo } from '@/components/ui/logo';
import { ApiClientError, apiRequest } from '@/lib/api';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get('token') || '';
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: initialToken },
  });

  const onSubmit = async (values: ResetPasswordInput) => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await apiRequest<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setStatusMessage(res.message);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Unable to reset password.');
    }
  };

  return (
    <Card className="w-full max-w-md">
      <CardHeader className="text-center">
        <CardTitle className="text-2xl">Reset Password</CardTitle>
        <CardDescription>Choose a strong new password for your account</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {statusMessage && (
          <div className="rounded-xl border border-brand-mint/40 bg-brand-mint/10 px-4 py-3 text-sm text-[#106d5c]">
            {statusMessage}
          </div>
        )}
        {errorMessage && (
          <div className="rounded-xl border border-brand-coral/40 bg-brand-coral/10 px-4 py-3 text-sm text-[#b92344]">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="token">Reset token</Label>
            <Input id="token" placeholder="Paste reset token" {...register('token')} />
            {errors.token && <p className="text-xs text-brand-coral">{errors.token.message}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">New password</Label>
            <PasswordInput id="password" placeholder="Min 8 chars, upper, lower & number" {...register('password')} />
            {errors.password && <p className="text-xs text-brand-coral">{errors.password.message}</p>}
          </div>

          <Button type="submit" className="w-full" isLoading={isSubmitting}>
            Update Password
          </Button>
        </form>

        <p className="pt-2 text-center text-sm text-muted-foreground">
          <Link href="/login" className="font-semibold text-brand-purple hover:underline">
            Return to Sign In
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="gradient-soft flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="mb-6">
        <Logo showTagline />
      </div>
      <React.Suspense fallback={<div className="text-sm text-muted-foreground">Loading...</div>}>
        <ResetPasswordForm />
      </React.Suspense>
    </div>
  );
}
