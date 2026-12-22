import * as React from 'react';
import { LucideIcon } from 'lucide-react';
import { Logo } from '@/components/ui/logo';
import { cn } from '@/lib/utils';

export interface ShowcaseFeature {
  icon: LucideIcon;
  title: string;
  description: string;
}

const THEME_GRADIENTS = {
  creator: 'from-[#5D3FD3] via-[#45289E] to-[#24213A]',
  admin: 'from-[#24213A] via-[#3A2866] to-[#6E2747]',
  maintenance: 'from-[#6442D8] via-[#7E3CA4] to-[#9E2E58]',
} as const;

const ACCENT_TEXT = {
  creator: 'text-[#FFD57A]',
  admin: 'text-[#FF8FA8]',
  maintenance: 'text-[#FFD57A]',
} as const;

export function SplitShowcaseShell({
  theme = 'creator',
  badgeIcon: BadgeIcon,
  badgeLabel,
  headingLead,
  headingAccent,
  subtitle,
  features,
  children,
  fullScreenOverlay = false,
}: {
  theme?: keyof typeof THEME_GRADIENTS;
  badgeIcon: LucideIcon;
  badgeLabel: string;
  headingLead: string;
  headingAccent: string;
  subtitle: string;
  features: ShowcaseFeature[];
  children: React.ReactNode;
  fullScreenOverlay?: boolean;
}) {
  return (
    <div
      className={cn(
        'grid min-h-screen w-full lg:grid-cols-2',
        fullScreenOverlay && 'fixed inset-0 z-50 overflow-y-auto bg-brand-bg',
      )}
    >
      {/* Left Brand / Hero Panel */}
      <div
        className={cn(
          'relative hidden flex-col items-center justify-center overflow-hidden bg-gradient-to-br px-10 py-14 text-white lg:flex xl:px-16',
          THEME_GRADIENTS[theme],
        )}
      >
        {/* Ambient decorative circles */}
        <div className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
        <div className="pointer-events-none absolute bottom-12 right-10 h-44 w-44 rounded-full bg-white/10 blur-xl" />
        <div className="pointer-events-none absolute left-14 top-28 h-24 w-24 rounded-full bg-white/[0.06]" />

        <div className="relative z-10 flex w-full max-w-md flex-col items-center text-center">
          <Logo href="/" showTagline inverted size="lg" className="mb-6" />
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/15 px-4 py-1.5 text-sm font-semibold text-white backdrop-blur-md">
            <BadgeIcon className="h-4 w-4" />
            <span>{badgeLabel}</span>
          </div>

          <h1 className="mt-7 font-display text-4xl font-extrabold leading-[1.15] tracking-tight xl:text-[2.65rem]">
            {headingLead}{' '}
            <span className={ACCENT_TEXT[theme]}>{headingAccent}</span>
          </h1>

          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/80 sm:text-[15px]">
            {subtitle}
          </p>

          <div className="mt-8 w-full space-y-3 text-left">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="flex items-center gap-3.5 rounded-2xl border border-white/15 bg-white/10 px-4 py-3.5 backdrop-blur-md transition-colors hover:bg-white/[0.14]"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white">{feat.title}</p>
                    <p className="text-xs text-white/75">{feat.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Content / Card Panel */}
      <div className="flex flex-col items-center justify-center bg-brand-bg px-4 py-10 sm:px-8">
        <div className="mb-5 flex items-center gap-2 rounded-full border border-brand-purple/20 bg-white px-4 py-1.5 text-xs font-bold text-brand-purple shadow-sm lg:hidden">
          <BadgeIcon className="h-3.5 w-3.5" />
          <span>{badgeLabel}</span>
        </div>
        <div className="w-full max-w-[440px]">{children}</div>
      </div>
    </div>
  );
}
