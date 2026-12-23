'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Bell,
  CalendarDays,
  Coins,
  CreditCard,
  FolderKanban,
  ImageIcon,
  Layers,
  LayoutDashboard,
  LayoutTemplate,
  Linkedin,
  LogOut,
  Menu,
  Palette,
  Settings,
  ShieldCheck,
  Sparkles,
  Type,
  Wand2,
  X,
} from 'lucide-react';
import { useAuth } from '@/components/providers/auth-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { DropdownMenu } from '@/components/ui/dropdown-menu';
import { Logo } from '@/components/ui/logo';
import { Skeleton } from '@/components/ui/skeleton';
import { apiRequest } from '@/lib/api';
import { cn } from '@/lib/utils';

export const DASHBOARD_NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/writer', label: 'AI Post Writer', icon: Wand2 },
  { href: '/formatter', label: 'Text Formatter', icon: Type },
  { href: '/image-studio', label: 'Image Studio', icon: ImageIcon },
  { href: '/carousel-maker', label: 'Carousel Maker', icon: Layers },
  { href: '/planner', label: 'Content Planner', icon: CalendarDays },
  { href: '/library', label: 'My Library', icon: FolderKanban },
  { href: '/analyzer', label: 'Post Analyzer', icon: BarChart3 },
  { href: '/social-analyzer', label: 'Social Analyzer', icon: Linkedin },
  { href: '/brand-studio', label: 'Brand Studio', icon: Palette },
  { href: '/studio-templates', label: 'Templates', icon: LayoutTemplate },
  { href: '/usage', label: 'Usage and Credits', icon: Coins },
  { href: '/billing', label: 'Billing', icon: CreditCard },
  { href: '/settings', label: 'Settings', icon: Settings },
] as const;

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState<{
    items: Array<{ id: string; title: string; message: string; isRead: boolean }>;
    unreadCount: number;
  }>({ items: [], unreadCount: 0 });

  React.useEffect(() => {
    if (user) {
      apiRequest<{
        items: Array<{ id: string; title: string; message: string; isRead: boolean }>;
        unreadCount: number;
      }>('/notifications')
        .then(setNotifications)
        .catch(() => undefined);
    }
  }, [user]);

  React.useEffect(() => {
    if (!isLoading && !user) {
      router.replace('/login');
    }
  }, [isLoading, user, router]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen bg-brand-bg p-6">
        <div className="mx-auto w-full max-w-6xl space-y-6">
          <Skeleton className="h-14 w-64" />
          <div className="grid gap-4 sm:grid-cols-4">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex shrink-0 items-center justify-between px-4 pb-3 pt-5">
        <Logo href="/dashboard" />
        <button
          type="button"
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-brand-bg lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-1.5">
        {DASHBOARD_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setSidebarOpen(false)}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-1.5 text-[13.5px] font-semibold transition-colors',
                active
                  ? 'bg-brand-purple text-white shadow-sm'
                  : 'text-brand-ink/80 hover:bg-brand-bg hover:text-brand-purple',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
        {user.role === 'ADMIN' && (
          <Link
            href="/admin"
            onClick={() => setSidebarOpen(false)}
            className={cn(
              'flex items-center gap-3 rounded-xl px-3 py-1.5 text-[13.5px] font-semibold transition-colors',
              pathname === '/admin'
                ? 'bg-brand-coral text-white shadow-sm'
                : 'text-brand-coral hover:bg-brand-coral/10',
            )}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Admin Panel</span>
          </Link>
        )}
      </nav>

      <div className="shrink-0 space-y-2 border-t border-border p-2.5">
        <div className="rounded-2xl bg-brand-bg p-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted-foreground">AI Credits</span>
            <Badge variant="purple">{user.planName}</Badge>
          </div>
          <p className="mt-0.5 font-display text-xl font-extrabold text-brand-ink">
            {user.creditsBalance}
          </p>
          <Link href="/billing" className="mt-1 inline-block text-xs font-semibold text-brand-purple hover:underline">
            Manage plan →
          </Link>
        </div>

        <Button
          variant="ghost"
          size="sm"
          className="h-8 w-full justify-start text-muted-foreground hover:text-brand-coral"
          onClick={logout}
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </Button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-brand-bg lg:h-screen lg:overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border bg-white lg:flex lg:flex-col">
        {sidebarContent}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-brand-ink/40 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 flex h-full w-72 flex-col border-r border-border bg-white shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:h-screen">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between border-b border-border/80 bg-white/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-lg p-2 text-brand-ink hover:bg-brand-bg lg:hidden"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-2 text-sm text-muted-foreground sm:flex">
              <Sparkles className="h-4 w-4 text-brand-purple" />
              <span>Workspace</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <DropdownMenu
              trigger={
                <button
                  type="button"
                  className="relative rounded-xl border border-border bg-white p-2 text-brand-ink hover:border-brand-lavender"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {notifications.unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-brand-coral text-[10px] font-bold text-white">
                      {notifications.unreadCount}
                    </span>
                  )}
                </button>
              }
            >
              <div className="w-72 p-2">
                <div className="flex items-center justify-between border-b border-border pb-1.5 text-xs font-bold">
                  <span>Notifications</span>
                  {notifications.unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        apiRequest('/notifications/read-all', { method: 'POST' })
                          .then(() =>
                            setNotifications((prev) => ({
                              items: prev.items.map((i) => ({ ...i, isRead: true })),
                              unreadCount: 0,
                            })),
                          )
                          .catch(() => undefined);
                      }}
                      className="text-brand-purple hover:underline"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="mt-2 max-h-60 space-y-2 overflow-y-auto">
                  {notifications.items.length === 0 ? (
                    <p className="py-3 text-center text-xs text-muted-foreground">No notifications yet.</p>
                  ) : (
                    notifications.items.slice(0, 6).map((n) => (
                      <div key={n.id} className="rounded-lg bg-brand-bg/70 p-2 text-xs">
                        <p className="font-bold text-brand-ink">{n.title}</p>
                        <p className="text-muted-foreground">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </DropdownMenu>

            <div className="hidden items-center gap-2 rounded-full bg-brand-purple/10 px-3 py-1.5 text-xs font-bold text-brand-purple sm:flex">
              <Coins className="h-3.5 w-3.5" />
              <span>{user.creditsBalance} credits</span>
            </div>
            <Link
              href="/settings"
              className="flex items-center gap-2.5 rounded-xl border border-border bg-white px-3 py-1.5 hover:border-brand-lavender"
            >
              {user.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.avatarUrl}
                  alt={user.fullName}
                  className="h-7 w-7 rounded-lg object-cover"
                />
              ) : (
                <span className="flex h-7 w-7 items-center justify-center rounded-lg gradient-brand text-xs font-bold text-white">
                  {user.fullName.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="hidden text-left sm:block">
                <span className="block text-xs font-bold text-brand-ink leading-none">{user.fullName}</span>
                <span className="mt-0.5 block text-[11px] text-muted-foreground leading-none">{user.email}</span>
              </span>
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:overflow-y-auto lg:p-8">{children}</main>
      </div>
    </div>
  );
}
