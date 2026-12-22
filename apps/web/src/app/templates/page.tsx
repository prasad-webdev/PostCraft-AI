'use client';

import Link from 'next/link';
import { Navbar } from '@/components/marketing/navbar';
import { Footer } from '@/components/marketing/footer';
import { PageExtraSections } from '@/components/marketing/public-page-view';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { usePublicPage } from '@/lib/site-pages';

export default function TemplatesPage() {
  const { page } = usePublicPage('templates');
  const cards = page?.content?.cards ?? [];

  return (
    <div className="min-h-screen bg-brand-bg">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          {page?.badge && <Badge variant="mint">{page.badge}</Badge>}
          <h1 className="mt-4 font-display text-4xl font-extrabold text-brand-ink">
            {page?.headline || 'LinkedIn Post & Carousel Templates'}
          </h1>
          {page?.subtitle && <p className="mt-3 text-muted-foreground">{page.subtitle}</p>}
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((tpl, idx) => (
            <Card key={`${tpl.title}-${idx}`} className="flex flex-col justify-between">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  {tpl.tag && <Badge variant="purple">{tpl.tag}</Badge>}
                  {tpl.subTag && <Badge variant="yellow">{tpl.subTag}</Badge>}
                </div>
                <CardTitle className="pt-2">{tpl.title}</CardTitle>
                <CardDescription>{tpl.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <Link href={page?.ctaHref || '/register'}>
                  <Button variant="secondary" className="w-full">
                    {page?.ctaLabel || 'Use Template in Studio'}
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}
        </div>

        <PageExtraSections sections={page?.content?.sections} faqs={page?.content?.faqs} />
      </main>
      <Footer />
    </div>
  );
}
