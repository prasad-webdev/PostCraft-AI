'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  Layers,
  Lock,
  LogIn,
  Mail,
  Send,
  ShieldCheck,
  Sparkles,
  UserPlus,
  Zap,
} from 'lucide-react';
import { LoginInput, loginSchema, UserSummary } from '@postcraft/shared';
import { GoogleSignInButton } from '@/components/auth/google-signin-button';
import { ShowcaseFeature, SplitShowcaseShell } from '@/components/layout/split-showcase-shell';
import { useAuth } from '@/components/providers/auth-provider';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/input';
import { Logo } from '@/components/ui/logo';
import { PasswordInput } from '@/components/ui/password-input';
import { useToast } from '@/components/ui/toast';
import { ApiClientError, apiRequest } from '@/lib/api';

const CREATOR_FEATURES: ShowcaseFeature[] = [
  {
    icon: Zap,
    title: 'AI-Powered LinkedIn Writer',
    description: 'Generate structured hooks, stories & hashtags in seconds',
  },
  {
    icon: Layers,
    title: 'Carousels & Branded Posters',
    description: 'Design editable multi-slide PDFs & 0-credit quote cards',
  },
  {
    icon: ShieldCheck,
    title: 'Safe & Direct LinkedIn Publishing',
    description: 'Encrypted OAuth tokens with 1-click schedule & post',
  },
];

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const oauthError = searchParams.get('oauth_error');
  const { setSession } = useAuth();
  const { toast } = useToast();
  const [serverError, setServerError] = React.useState<string | null>(oauthError);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    try {
      const data = await apiRequest<{ accessToken: string; user: UserSummary }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setSession(data.user, data.accessToken);
      toast({ variant: 'success', title: 'Welcome back!', description: 'Signed in to PostCraft AI.' });
      router.push('/dashboard');
    } catch (err) {
      const message = err instanceof ApiClientError ? err.message : 'Unable to sign in right now.';
      setServerError(message);
    }
  };

  return (
    <div className="overflow-hidden rounded-3xl border border-border/80 bg-white shadow-soft">
      <div className="flex justify-center border-b border-border/60 bg-white px-6 py-4 lg:hidden">
        <Logo showTagline />
      </div>
      {/* Top Card Tabs: Sign In | Register */}
      <div className="grid grid-cols-2 border-b border-border bg-brand-bg/40 text-sm font-bold">
        <div className="flex items-center justify-center gap-2 border-b-2 border-brand-purple bg-white py-3.5 text-brand-purple">
          <LogIn className="h-4 w-4" />
          <span>Sign In</span>
        </div>
        <Link
          href="/register"
          className="flex items-center justify-center gap-2 py-3.5 text-muted-foreground transition-colors hover:text-brand-ink"
        >
          <UserPlus className="h-4 w-4" />
          <span>Register</span>
        </Link>
      </div>

      <div className="space-y-4 p-6 sm:p-8">
        <GoogleSignInButton label="Continue with Google" />

        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-[11px] font-semibold uppercase tracking-wider">
            <span className="bg-white px-2.5 text-muted-foreground">Or continue with email</span>
          </div>
        </div>

        <div>
          <h2 className="font-display text-xl font-extrabold text-brand-ink">Welcome back!</h2>
          <p className="text-xs text-muted-foreground">Enter your credentials to access your creative workspace</p>
        </div>

        {serverError && (
          <div className="rounded-xl border border-brand-coral/40 bg-brand-coral/10 px-4 py-3 text-xs font-medium text-[#b92344]">
            {serverError}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email Address</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                className="pl-10"
                {...register('email')}
              />
            </div>
            {errors.email && <p className="text-xs text-brand-coral">{errors.email.message}</p>}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link href="/forgot-password" className="text-xs font-semibold text-brand-purple hover:underline">
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="password"
              placeholder="Enter your password"
              leftIcon={<Lock className="h-4 w-4" />}
              {...register('password')}
            />
            {errors.password && <p className="text-xs text-brand-coral">{errors.password.message}</p>}
          </div>

          <Button type="submit" className="h-11 w-full font-bold" isLoading={isSubmitting}>
            <Send className="h-4 w-4" /> Sign In
          </Button>
        </form>

        <p className="text-center text-xs text-muted-foreground">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="font-bold text-brand-purple hover:underline">
            Create one free
          </Link>
        </p>

        <div className="border-t border-border/60 pt-3 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-brand-purple"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to PostCraft AI
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <SplitShowcaseShell
      theme="creator"
      badgeIcon={Sparkles}
      badgeLabel="PostCraft AI Studio"
      headingLead="Create LinkedIn Content"
      headingAccent="That Gets Noticed."
      subtitle="Join creators and teams using AI-powered writing, Unicode formatting, branded visuals, and editable carousels — all in one workspace."
      features={CREATOR_FEATURES}
    >
      <React.Suspense fallback={<div className="text-center text-sm text-muted-foreground">Loading...</div>}>
        <LoginFormContent />
      </React.Suspense>
    </SplitShowcaseShell>
  );
}
