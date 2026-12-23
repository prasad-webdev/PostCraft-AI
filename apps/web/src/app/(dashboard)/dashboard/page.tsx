'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowUpRight,
  Coins,
  FileText,
  ImageIcon,
  Layers,
  LayoutTemplate,
  Sparkles,
  Type,
  Wand2,
} from 'lucide-react';
import { DashboardOverview } from '@postcraft/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Skeleton } from '@/components/ui/skeleton';
import { apiRequest, ApiClientError } from '@/lib/api';

const QUICK_SHORTCUTS = [
  {
    href: '/writer',
    title: 'Write AI Post',
    desc: 'Generate a structured LinkedIn post',
    icon: Wand2,
    accent: 'bg-brand-purple/12 text-brand-purple',
  },
  {
    href: '/formatter',
    title: 'Format Text',
    desc: 'Unicode bold, lists & live preview',
    icon: Type,
    accent: 'bg-brand-mint/15 text-[#138570]',
  },
  {
    href: '/image-studio',
    title: 'Create Image',
    desc: 'Design branded social visuals',
    icon: ImageIcon,
    accent: 'bg-brand-coral/15 text-[#d93d60]',
  },
  {
    href: '/carousel-maker',
    title: 'Build Carousel',
    desc: 'Design editable multi-slide PDFs',
    icon: Layers,
    accent: 'bg-brand-yellow/20 text-[#9c6300]',
  },
];

export default function DashboardPage() {
  const [data, setData] = React.useState<DashboardOverview | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadDashboard = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const overview = await apiRequest<DashboardOverview>('/users/dashboard');
      setData(overview);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-72 w-full" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <Card>
        <CardContent className="py-10 text-center">
          <p className="text-sm font-semibold text-brand-coral">{error || 'Dashboard data unavailable.'}</p>
          <Button className="mt-4" onClick={loadDashboard}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const statCards = [
    { label: 'AI Credits Remaining', value: data.user.creditsBalance, icon: Coins, badge: data.subscription.planName },
    { label: 'Total Generated Posts', value: data.stats.totalPosts, icon: FileText },
    { label: 'Generated Images', value: data.stats.generatedImages, icon: ImageIcon },
    { label: 'Carousel Projects', value: data.stats.carouselProjects, icon: Layers },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      {/* Welcome & User Profile Banner */}
      <div className="flex flex-col justify-between gap-4 rounded-3xl gradient-brand p-6 text-white shadow-glow sm:flex-row sm:items-center sm:p-8">
        <div>
          <Badge className="bg-white/20 text-white">
            <Sparkles className="h-3.5 w-3.5" />
            {data.subscription.planName} Plan · {data.subscription.status}
          </Badge>
          <h1 className="mt-3 font-display text-2xl font-extrabold sm:text-3xl">
            Welcome back, {data.user.fullName}
          </h1>
          <p className="mt-1 text-sm text-white/85">
            {data.user.headline || 'Ready to craft your next high-clarity LinkedIn post, visual, or carousel?'}
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <Link href="/writer">
            <Button className="bg-white text-brand-purple hover:bg-white/90">
              New AI Post
            </Button>
          </Link>
          <Link href="/settings">
            <Button variant="outline" className="border-white/40 bg-white/10 text-white hover:bg-white/20">
              Edit Profile
            </Button>
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <CardContent className="flex items-center justify-between pt-6">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    {stat.label}
                  </p>
                  <p className="mt-2 font-display text-3xl font-extrabold text-brand-ink">{stat.value}</p>
                </div>
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-purple/10 text-brand-purple">
                  <Icon className="h-5 w-5" />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Quick Creation Shortcuts */}
      <section>
        <h2 className="font-display text-lg font-bold text-brand-ink">Quick Creation Shortcuts</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {QUICK_SHORTCUTS.map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.href} href={item.href}>
                <Card className="h-full hover:border-brand-lavender hover:shadow-card transition-all">
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${item.accent}`}>
                        <Icon className="h-5 w-5" />
                      </span>
                      <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <h3 className="mt-4 font-display text-base font-bold text-brand-ink">{item.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">{item.desc}</p>
                  </CardContent>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Recent Projects */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Recent Projects</CardTitle>
            <CardDescription>Your latest posts, generated images, and carousels</CardDescription>
          </CardHeader>
          <CardContent>
            {data.recentProjects.length === 0 ? (
              <EmptyState
                icon={FileText}
                title="No projects yet"
                description="Create your first LinkedIn post, formatted snippet, or carousel to see it here."
                action={
                  <Link href="/writer">
                    <Button size="sm">Create Your First Post</Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3">
                {data.recentProjects.map((project) => (
                  <div
                    key={project.id}
                    className="flex items-center justify-between rounded-xl border border-border/70 px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-brand-ink">{project.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {project.type} · Updated {new Date(project.updatedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge variant="purple">{project.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Subscription & Recent Activity */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Subscription</CardTitle>
              <CardDescription>Monthly credit allowance &amp; plan</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Current Plan</span>
                <Badge variant="mint">{data.subscription.planName}</Badge>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Monthly Credits</span>
                <span className="font-bold text-brand-ink">{data.subscription.monthlyCredits}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Available Balance</span>
                <span className="font-bold text-brand-purple">{data.subscription.creditsBalance}</span>
              </div>
              <Link href="/billing" className="block pt-2">
                <Button variant="outline" size="sm" className="w-full">
                  Upgrade Plan
                </Button>
              </Link>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Activity className="h-4 w-4 text-brand-purple" />
                Recent Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.recentActivity.length === 0 ? (
                <p className="text-xs text-muted-foreground">No credit activity recorded yet.</p>
              ) : (
                <ul className="space-y-2.5 text-xs">
                  {data.recentActivity.map((item) => (
                    <li key={item.id} className="flex items-center justify-between border-b border-border/50 pb-2 last:border-0">
                      <span className="font-medium text-brand-ink">{item.action.replace(/_/g, ' ')}</span>
                      <span
                        className={
                          item.creditsDelta >= 0 ? 'font-bold text-brand-mint' : 'font-bold text-brand-coral'
                        }
                      >
                        {item.creditsDelta >= 0 ? `+${item.creditsDelta}` : item.creditsDelta}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Suggested Templates */}
      <section>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-brand-ink">Suggested Templates</h2>
          <Link href="/studio-templates" className="text-xs font-semibold text-brand-purple hover:underline">
            View all templates →
          </Link>
        </div>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {data.suggestedTemplates.length === 0 ? (
            <Card className="sm:col-span-2 lg:col-span-4">
              <CardContent className="py-8 text-center text-sm text-muted-foreground">
                Run the database seed (`npm run db:seed`) to populate starter templates.
              </CardContent>
            </Card>
          ) : (
            data.suggestedTemplates.map((tpl) => (
              <Card key={tpl.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="purple">{tpl.category}</Badge>
                    <LayoutTemplate className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <CardTitle className="pt-2 text-sm">{tpl.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs leading-relaxed text-muted-foreground">{tpl.description}</p>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
