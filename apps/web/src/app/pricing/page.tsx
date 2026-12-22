'use client';

import Link from 'next/link';
import { Check } from 'lucide-react';
import { PLAN_TIERS } from '@postcraft/shared';
import { Navbar } from '@/components/marketing/navbar';
import { Footer } from '@/components/marketing/footer';
import { PageExtraSections } from '@/components/marketing/public-page-view';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { usePublicPage } from '@/lib/site-pages';

export default function PricingPage() {
  const { page } = usePublicPage('pricing');
  const plans = [PLAN_TIERS.FREE, PLAN_TIERS.STARTER, PLAN_TIERS.PRO, PLAN_TIERS.CREATOR];

  return (
    <div className="min-h-screen bg-brand-bg">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          {page?.badge && <Badge variant="yellow">{page.badge}</Badge>}
          <h1 className="mt-4 font-display text-4xl font-extrabold text-brand-ink">
            {page?.headline || 'Plans Built for Creators at Every Stage'}
          </h1>
          {page?.subtitle && <p className="mt-3 text-muted-foreground">{page.subtitle}</p>}
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {plans.map((plan) => {
            const isPopular = plan.code === 'PRO';
            return (
              <Card
                key={plan.code}
                className={isPopular ? 'border-2 border-brand-purple shadow-glow' : ''}
              >
                <CardHeader>
                  {isPopular && (
                    <Badge variant="purple" className="mb-2 w-fit">
                      Best Value
                    </Badge>
                  )}
                  <CardTitle>{plan.name}</CardTitle>
                  <CardDescription>{plan.description}</CardDescription>
                  <div className="pt-3">
                    <span className="font-display text-3xl font-extrabold text-brand-ink">
                      ₹{plan.priceInr}
                    </span>
                    <span className="text-sm text-muted-foreground">/month</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <ul className="space-y-2.5 text-sm">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-mint" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                  <Link href={page?.ctaHref || '/register'} className="block pt-2">
                    <Button variant={isPopular ? 'default' : 'outline'} className="w-full">
                      {plan.priceInr === 0 ? page?.ctaLabel || 'Get Started Free' : `Select ${plan.name}`}
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>

        <PageExtraSections sections={page?.content?.sections} faqs={page?.content?.faqs} />
      </main>
      <Footer />
    </div>
  );
}
