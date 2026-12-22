'use client';

import Link from 'next/link';
import { Navbar } from '@/components/marketing/navbar';
import { Footer } from '@/components/marketing/footer';
import { getFeatureIcon, PageExtraSections } from '@/components/marketing/public-page-view';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { usePublicPage } from '@/lib/site-pages';

export default function FeaturesPage() {
  const { page } = usePublicPage('features');
  const cards = page?.content?.cards ?? [];

  return (
    <div className="min-h-screen bg-brand-bg">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          {page?.badge && <Badge variant="purple">{page.badge}</Badge>}
          <h1 className="mt-4 font-display text-4xl font-extrabold text-brand-ink">
            {page?.headline || 'Every LinkedIn Creative Tool in One Workspace'}
          </h1>
          {page?.subtitle && <p className="mt-3 text-muted-foreground">{page.subtitle}</p>}
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((f, idx) => {
            const Icon = getFeatureIcon(f.iconKey);
            return (
              <Card key={`${f.title}-${idx}`}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-purple/10 text-brand-purple">
                      <Icon className="h-5 w-5" />
                    </span>
                    {f.tag && <Badge variant="neutral">{f.tag}</Badge>}
                  </div>
                  <CardTitle className="pt-2">{f.title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <CardDescription>{f.description}</CardDescription>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <PageExtraSections sections={page?.content?.sections} faqs={page?.content?.faqs} />

        {page?.ctaLabel && (
          <div className="mt-14 text-center">
            <Link href={page.ctaHref || '/register'}>
              <Button size="lg">{page.ctaLabel}</Button>
            </Link>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
