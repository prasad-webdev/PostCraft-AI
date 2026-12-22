'use client';

import { Navbar } from '@/components/marketing/navbar';
import { Footer } from '@/components/marketing/footer';
import { PageExtraSections } from '@/components/marketing/public-page-view';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BrandPlate } from '@/components/ui/logo';
import { usePublicPage } from '@/lib/site-pages';

export default function AboutPage() {
  const { page } = usePublicPage('about');
  const cards = page?.content?.cards ?? [];

  return (
    <div className="min-h-screen bg-brand-bg">
      <Navbar />
      <main className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div>
            {page?.badge && <Badge variant="purple">{page.badge}</Badge>}
            <h1 className="mt-4 font-display text-4xl font-extrabold text-brand-ink">
              {page?.headline || 'Helping Professionals Share Real Expertise Clearly'}
            </h1>
            {page?.subtitle && (
              <p className="mt-4 text-base leading-relaxed text-muted-foreground">{page.subtitle}</p>
            )}
          </div>
          <BrandPlate className="shrink-0 self-center md:self-auto" />
        </div>

        {cards.length > 0 && (
          <div className="mt-10 grid gap-6 sm:grid-cols-2">
            {cards.map((card, idx) => (
              <Card key={`${card.title}-${idx}`}>
                <CardHeader>
                  <CardTitle>{card.title}</CardTitle>
                </CardHeader>
                <CardContent className="text-sm leading-relaxed text-muted-foreground">
                  {card.description}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        <PageExtraSections sections={page?.content?.sections} faqs={page?.content?.faqs} />
      </main>
      <Footer />
    </div>
  );
}
