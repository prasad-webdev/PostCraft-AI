'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  Layers,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
  UserPlus,
  Zap,
} from 'lucide-react';
import { RegisterInput, registerSchema, UserSummary } from '@postcraft/shared';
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
    title: '25 Free AI Credits on Signup',
    description: 'Start generating posts & carousels immediately without a card',
  },
  {
    icon: Layers,
    title: '0-Credit Posters & Formatter',
    description: 'Unlimited Unicode formatting & Canva-style quote cards',
  },
  {
    icon: ShieldCheck,
    title: 'Private Workspace & Brand Kit',
    description: 'Save your voice, colors, drafts & calendar securely',
  },
];

export default function RegisterPage() {
  const router = useRouter();
  const { setSession } = useAuth();
  const { toast } = useToast();
  const [serverError, setServerError] = React.useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
  });

  const onSubmit = async (values: RegisterInput) => {
    setServerError(null);
    try {
      const data = await apiRequest<{ accessToken: string; user: UserSummary }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      setSession(data.user, data.accessToken);
      toast({
        variant: 'success',
        title: 'Account created!',
        description: '25 free AI credits have been added to your workspace.',
      });
      router.push('/dashboard');
    } catch (err) {
      const message = err instanceof ApiClientError ? err.message : 'Unable to register right now.';
      setServerError(message);
    }
  };

  return (
    <SplitShowcaseShell
      theme="creator"
      badgeIcon={Sparkles}
      badgeLabel="PostCraft AI Studio"
      headingLead="Write, Design &"
      headingAccent="Grow Faster."
      subtitle="Create your free workspace in seconds and turn your ideas into high-impact LinkedIn posts, posters, and carousels."
      features={CREATOR_FEATURES}
    >
      <div className="overflow-hidden rounded-3xl border border-border/80 bg-white shadow-soft">
        <div className="flex justify-center border-b border-border/60 bg-white px-6 py-4 lg:hidden">
          <Logo showTagline />
        </div>
        {/* Top Card Tabs: Sign In | Register */}
        <div className="grid grid-cols-2 border-b border-border bg-brand-bg/40 text-sm font-bold">
          <Link
            href="/login"
            className="flex items-center justify-center gap-2 py-3.5 text-muted-foreground transition-colors hover:text-brand-ink"
          >
            <LogIn className="h-4 w-4" />
            <span>Sign In</span>
          </Link>
          <div className="flex items-center justify-center gap-2 border-b-2 border-brand-purple bg-white py-3.5 text-brand-purple">
            <UserPlus className="h-4 w-4" />
            <span>Register</span>
          </div>
        </div>

        <div className="space-y-4 p-6 sm:p-8">
          <GoogleSignInButton label="Sign up with Google" />

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-[11px] font-semibold uppercase tracking-wider">
              <span className="bg-white px-2.5 text-muted-foreground">Or register with email</span>
            </div>
          </div>

          <div>
            <h2 className="font-display text-xl font-extrabold text-brand-ink">Start creating for free</h2>
            <p className="text-xs text-muted-foreground">Includes 25 free AI credits and full studio access</p>
          </div>

          {serverError && (
            <div className="rounded-xl border border-brand-coral/40 bg-brand-coral/10 px-4 py-3 text-xs font-medium text-[#b92344]">
              {serverError}
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="fullName">Full Name</Label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="fullName" placeholder="Aarav Sharma" className="pl-10" {...register('fullName')} />
              </div>
              {errors.fullName && <p className="text-xs text-brand-coral">{errors.fullName.message}</p>}
            </div>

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
              <Label htmlFor="password">Password</Label>
              <PasswordInput
                id="password"
                placeholder="Min 8 chars, upper, lower & number"
                leftIcon={<Lock className="h-4 w-4" />}
                {...register('password')}
              />
              {errors.password && <p className="text-xs text-brand-coral">{errors.password.message}</p>}
            </div>

            <Button type="submit" className="h-11 w-full font-bold" isLoading={isSubmitting}>
              <UserPlus className="h-4 w-4" /> Create Free Account
            </Button>
          </form>

          <p className="text-center text-[11px] text-muted-foreground">
            By signing up, you agree to our{' '}
            <Link href="/terms" className="underline hover:text-brand-purple">
              Terms
            </Link>{' '}
            and{' '}
            <Link href="/privacy" className="underline hover:text-brand-purple">
              Privacy Policy
            </Link>
            .
          </p>

          <p className="text-center text-xs text-muted-foreground">
            Already have an account?{' '}
            <Link href="/login" className="font-bold text-brand-purple hover:underline">
              Sign in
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
    </SplitShowcaseShell>
  );
}
