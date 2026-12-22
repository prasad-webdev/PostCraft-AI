'use client';

import Link from 'next/link';
import {
  BarChart3,
  CalendarDays,
  FolderKanban,
  ImageIcon,
  Layers,
  LayoutTemplate,
  LucideIcon,
  Palette,
  Sparkles,
  Type,
  Wand2,
} from 'lucide-react';
import { Footer } from '@/components/marketing/footer';
import { Navbar } from '@/components/marketing/navbar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SitePageCard, SitePageFaq, SitePageRecord, SitePageSection } from '@/lib/site-pages';

const ICON_MAP: Record<string, LucideIcon> = {
  wand: Wand2,
  type: Type,
  image: ImageIcon,
  layers: Layers,
  calendar: CalendarDays,
  template: LayoutTemplate,
  folder: FolderKanban,
  chart: BarChart3,
  palette: Palette,
  sparkles: Sparkles,
};

export function getFeatureIcon(iconKey?: string): LucideIcon {
  if (!iconKey) return Sparkles;
  return ICON_MAP[iconKey] ?? Sparkles;
}

export function PageExtraSections({
  sections,
  faqs,
}: {
  sections?: SitePageSection[];
  faqs?: SitePageFaq[];
}) {
  const hasSections = Array.isArray(sections) && sections.length > 0;
  const hasFaqs = Array.isArray(faqs) && faqs.length > 0;
  if (!hasSections && !hasFaqs) return null;

  return (
    <div className="mt-12 space-y-10">
      {hasSections && (
        <div className="space-y-6 text-sm leading-relaxed text-brand-ink/85">
          {sections!.map((sec, idx) => (
            <section key={`${sec.heading}-${idx}`} className="rounded-2xl border border-border/70 bg-white p-6">
              <h2 className="font-display text-lg font-bold text-brand-ink">{sec.heading}</h2>
              <p className="mt-2 whitespace-pre-line">{sec.body}</p>
            </section>
          ))}
        </div>
      )}

      {hasFaqs && (
        <div className="space-y-4">
          <h2 className="font-display text-2xl font-extrabold text-brand-ink">Frequently Asked Questions</h2>
          <div className="grid gap-4">
            {faqs!.map((item, idx) => (
              <Card key={`${item.q}-${idx}`}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">{item.q}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function CustomPublicPageView({ page }: { page: SitePageRecord }) {
  const cards: SitePageCard[] = page.content?.cards ?? [];
  const sections: SitePageSection[] = page.content?.sections ?? [];
  const faqs: SitePageFaq[] = page.content?.faqs ?? [];

  return (
    <div className="min-h-screen bg-brand-bg">
      <Navbar />
      <main className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          {page.badge && <Badge variant="purple">{page.badge}</Badge>}
          <h1 className="mt-4 font-display text-4xl font-extrabold text-brand-ink">{page.headline}</h1>
          {page.subtitle && (
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">{page.subtitle}</p>
          )}
          {page.ctaLabel && page.ctaHref && (
            <div className="mt-8">
              <Link href={page.ctaHref}>
                <Button size="lg">{page.ctaLabel}</Button>
              </Link>
            </div>
          )}
        </div>

        {cards.length > 0 && (
          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card, idx) => {
              const Icon = getFeatureIcon(card.iconKey);
              return (
                <Card key={`${card.title}-${idx}`}>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-purple/10 text-brand-purple">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div className="flex items-center gap-1.5">
                        {card.tag && <Badge variant="purple">{card.tag}</Badge>}
                        {card.subTag && <Badge variant="yellow">{card.subTag}</Badge>}
                      </div>
                    </div>
                    <CardTitle className="pt-2">{card.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <CardDescription>{card.description}</CardDescription>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        <PageExtraSections sections={sections} faqs={faqs} />
      </main>
      <Footer />
    </div>
  );
}
