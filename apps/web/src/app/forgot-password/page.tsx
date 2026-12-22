'use client';

import * as React from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ForgotPasswordInput, forgotPasswordSchema } from '@postcraft/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label } from '@/components/ui/input';
import { Logo } from '@/components/ui/logo';
import { ApiClientError, apiRequest } from '@/lib/api';

export default function ForgotPasswordPage() {
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (values: ForgotPasswordInput) => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await apiRequest<{ message: string }>('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setStatusMessage(res.message);
    } catch (err) {
      setErrorMessage(err instanceof ApiClientError ? err.message : 'Could not process request.');
    }
  };

  return (
    <div className="gradient-soft flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="mb-6">
        <Logo showTagline />
      </div>

      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">Forgot your password?</CardTitle>
          <CardDescription>Enter your email to receive password reset instructions</CardDescription>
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
              <Label htmlFor="email">Email address</Label>
              <Input id="email" type="email" placeholder="you@example.com" {...register('email')} />
              {errors.email && <p className="text-xs text-brand-coral">{errors.email.message}</p>}
            </div>

            <Button type="submit" className="w-full" isLoading={isSubmitting}>
              Send Reset Instructions
            </Button>
          </form>

          <p className="pt-2 text-center text-sm text-muted-foreground">
            Remembered it?{' '}
            <Link href="/login" className="font-semibold text-brand-purple hover:underline">
              Back to Sign In
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
