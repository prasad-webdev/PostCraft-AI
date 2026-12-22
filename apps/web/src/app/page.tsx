'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowRight, CalendarDays, Check, FileText, Layers, Sparkles } from 'lucide-react';
import { PLAN_TIERS } from '@postcraft/shared';
import { Navbar } from '@/components/marketing/navbar';
import { Footer } from '@/components/marketing/footer';
import { getFeatureIcon, PageExtraSections } from '@/components/marketing/public-page-view';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { usePublicPage } from '@/lib/site-pages';

const CARD_COLOR_CLASSES = [
  'bg-brand-purple/12 text-brand-purple',
  'bg-brand-mint/15 text-[#138570]',
  'bg-brand-coral/15 text-[#d93d60]',
  'bg-brand-yellow/20 text-[#9c6300]',
];

const STEP_ACCENT_CLASSES = [
  'border-brand-purple/30 bg-brand-purple/5',
  'border-brand-coral/30 bg-brand-coral/5',
  'border-brand-mint/30 bg-brand-mint/5',
];

function renderHeadline(headline: string, accent?: string) {
  if (!accent?.trim()) return headline;
  const idx = headline.indexOf(accent.trim());
  if (idx === -1) return headline;
  const before = headline.slice(0, idx);
  const match = headline.slice(idx, idx + accent.trim().length);
  const after = headline.slice(idx + accent.trim().length);
  return (
    <>
      {before}
      <span className="bg-gradient-to-r from-brand-purple via-brand-lavender to-brand-coral bg-clip-text text-transparent">
        {match}
      </span>
      {after}
    </>
  );
}

export default function HomePage() {
  const { page } = usePublicPage('home');
  const plans = [PLAN_TIERS.FREE, PLAN_TIERS.STARTER, PLAN_TIERS.PRO, PLAN_TIERS.CREATOR];

  const c = page?.content ?? {};
  const features = c.cards ?? [];
  const steps = c.steps ?? [];
  const testimonials = c.testimonials ?? [];
  const faqs = c.faqs ?? [];

  return (
    <div className="min-h-screen bg-brand-bg">
      <Navbar />

      <main>
        {/* Hero Section */}
        <section className="gradient-soft relative overflow-hidden border-b border-border/60 py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="mx-auto max-w-3xl text-center"
            >
              {page?.badge && (
                <Badge variant="purple" className="mb-5 px-4 py-1.5 text-xs">
                  <Sparkles className="h-3.5 w-3.5" />
                  {page.badge}
                </Badge>
              )}
              <h1 className="font-display text-4xl font-extrabold tracking-tight text-brand-ink sm:text-5xl lg:text-6xl">
                {renderHeadline(
                  page?.headline || 'Create LinkedIn Content That Gets Noticed.',
                  c.headlineAccent ?? 'Gets Noticed.',
                )}
              </h1>
              {page?.subtitle && (
                <p className="mt-6 text-base leading-relaxed text-muted-foreground sm:text-lg">
                  {page.subtitle}
                </p>
              )}
              <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link href={page?.ctaHref || '/register'}>
                  <Button size="lg" className="w-full sm:w-auto">
                    {page?.ctaLabel || 'Start Creating Free'}
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                {c.secondaryCtaLabel && (
                  <Link href={c.secondaryCtaHref || '/features'}>
                    <Button size="lg" variant="outline" className="w-full sm:w-auto">
                      {c.secondaryCtaLabel}
                    </Button>
                  </Link>
                )}
              </div>
            </motion.div>

            {/* Product Preview */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.12 }}
              className="mx-auto mt-14 max-w-5xl rounded-3xl border border-border bg-white p-4 shadow-glow sm:p-6"
            >
              <div className="flex items-center justify-between border-b border-border pb-4">
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full bg-brand-coral" />
                  <span className="h-3 w-3 rounded-full bg-brand-yellow" />
                  <span className="h-3 w-3 rounded-full bg-brand-mint" />
                  <span className="ml-3 text-xs font-semibold text-muted-foreground">
                    PostCraft Studio — Workspace Preview
                  </span>
                </div>
                <Badge variant="mint">All-in-one Creative Suite</Badge>
              </div>

              <div className="mt-5 grid gap-5 lg:grid-cols-3">
                <div className="rounded-2xl border border-border/80 bg-brand-bg/70 p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-brand-ink">
                    <FileText className="h-4 w-4 text-brand-purple" />
                    AI Post Writer
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Hook → Narrative → Takeaway → CTA with instant tone &amp; length controls.
                  </p>
                  <div className="mt-4 space-y-2 rounded-xl bg-white p-3 text-xs text-brand-ink shadow-sm">
                    <p className="font-bold text-brand-purple">Hook:</p>
                    <p>Most teams add complexity before measuring where latency actually lives.</p>
                    <p className="pt-1 font-bold text-brand-mint">Key Takeaway:</p>
                    <p>Profile one bottleneck end-to-end before caching everything.</p>
                  </div>
                </div>

                <div className="rounded-2xl border border-border/80 bg-brand-bg/70 p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-brand-ink">
                    <Layers className="h-4 w-4 text-brand-coral" />
                    Carousel Maker
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Editable slide canvas with brand fonts, shapes, and PDF/PNG export.
                  </p>
                  <div className="gradient-brand mt-4 flex min-h-[126px] flex-col justify-between rounded-xl p-4 text-white shadow-sm">
                    <span className="text-[10px] font-semibold uppercase tracking-wider opacity-85">
                      Slide 01 / 05
                    </span>
                    <p className="font-display text-base font-bold leading-snug">
                      5 API Security Checks Before You Ship to Production
                    </p>
                    <span className="text-[11px] opacity-90">@yourhandle</span>
                  </div>
                </div>

                <div className="rounded-2xl border border-border/80 bg-brand-bg/70 p-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-brand-ink">
                    <CalendarDays className="h-4 w-4 text-brand-yellow" />
                    Content Planner
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">
                    Track drafts, scheduled slots, and weekly publishing goals effortlessly.
                  </p>
                  <div className="mt-4 space-y-2">
                    <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs shadow-sm">
                      <span className="font-semibold">Tue · System Design Note</span>
                      <Badge variant="mint">Scheduled</Badge>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-white px-3 py-2 text-xs shadow-sm">
                      <span className="font-semibold">Thu · Security Checklist</span>
                      <Badge variant="yellow">Draft</Badge>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Creative Features Grid */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="coral">{c.toolkitBadge || 'Creative Toolkit'}</Badge>
              <h2 className="mt-3 font-display text-3xl font-extrabold text-brand-ink sm:text-4xl">
                {c.toolkitHeadline || 'Everything You Need From Idea to Published Post'}
              </h2>
              <p className="mt-3 text-muted-foreground">
                {c.toolkitSubtitle ||
                  'Built for students, developers, cybersecurity pros, founders, freelancers, and corporate teams.'}
              </p>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature, idx) => {
                const Icon = getFeatureIcon(feature.iconKey);
                const colorClass = CARD_COLOR_CLASSES[idx % CARD_COLOR_CLASSES.length];
                return (
                  <Card
                    key={`${feature.title}-${idx}`}
                    className="transition-all hover:border-brand-lavender/70 hover:shadow-card"
                  >
                    <CardHeader>
                      <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${colorClass}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      {feature.tag && (
                        <span className="pt-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          {feature.tag}
                        </span>
                      )}
                      <CardTitle className="text-lg">{feature.title}</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm leading-relaxed text-muted-foreground">{feature.description}</p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* How It Works */}
        {steps.length > 0 && (
          <section className="border-y border-border/70 bg-white py-16 sm:py-20">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="mx-auto max-w-2xl text-center">
                <Badge variant="mint">{c.howItWorksBadge || 'How It Works'}</Badge>
                <h2 className="mt-3 font-display text-3xl font-extrabold text-brand-ink sm:text-4xl">
                  {c.howItWorksHeadline || 'A Calm 3-Step Workflow'}
                </h2>
              </div>

              <div className="mt-12 grid gap-6 md:grid-cols-3">
                {steps.map((item, idx) => (
                  <div
                    key={`${item.step}-${idx}`}
                    className={`rounded-2xl border p-6 ${STEP_ACCENT_CLASSES[idx % STEP_ACCENT_CLASSES.length]}`}
                  >
                    <span className="font-display text-3xl font-extrabold text-brand-purple">{item.step}</span>
                    <h3 className="mt-3 font-display text-lg font-bold text-brand-ink">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* Pricing */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <Badge variant="yellow">{c.pricingBadge || 'Simple Pricing'}</Badge>
              <h2 className="mt-3 font-display text-3xl font-extrabold text-brand-ink sm:text-4xl">
                {c.pricingHeadline || 'Start Free. Upgrade When You Grow.'}
              </h2>
              <p className="mt-3 text-muted-foreground">
                {c.pricingSubtitle ||
                  'Transparent monthly credit allowances with Razorpay and optional Stripe support.'}
              </p>
            </div>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {plans.map((plan) => {
                const isPopular = plan.code === 'PRO';
                return (
                  <Card
                    key={plan.code}
                    className={isPopular ? 'relative border-2 border-brand-purple shadow-glow' : 'border-border'}
                  >
                    <CardHeader>
                      {isPopular && (
                        <Badge variant="purple" className="mb-2 w-fit">
                          Most Popular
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
                      <ul className="space-y-2.5 text-sm text-brand-ink/85">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-mint" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                      <Link href="/register" className="block pt-2">
                        <Button variant={isPopular ? 'default' : 'outline'} className="w-full">
                          {plan.priceInr === 0 ? 'Start Free' : `Choose ${plan.name}`}
                        </Button>
                      </Link>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Sample Testimonials */}
        {testimonials.length > 0 && (
          <section className="border-y border-border/70 bg-white py-16">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <div className="mx-auto max-w-2xl text-center">
                <Badge variant="neutral">{c.testimonialsBadge || 'Sample Preview Content'}</Badge>
                <h2 className="mt-3 font-display text-3xl font-extrabold text-brand-ink">
                  {c.testimonialsHeadline || 'Designed for Every Modern Professional'}
                </h2>
                <p className="mt-2 text-xs text-muted-foreground">
                  {c.testimonialsNote ||
                    'Note: Below are clearly labeled sample personas illustrating target creator workflows during active development.'}
                </p>
              </div>

              <div className="mt-10 grid gap-6 md:grid-cols-3">
                {testimonials.map((item, idx) => (
                  <Card key={`${item.name}-${idx}`} className="bg-brand-bg/50">
                    <CardContent className="pt-6">
                      <p className="text-sm leading-relaxed text-brand-ink/90">&ldquo;{item.quote}&rdquo;</p>
                      <div className="mt-4 border-t border-border pt-3">
                        <p className="text-sm font-bold text-brand-ink">{item.name}</p>
                        <p className="text-xs text-muted-foreground">{item.role}</p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* FAQ */}
        {faqs.length > 0 && (
          <section className="py-16 sm:py-20">
            <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
              <div className="text-center">
                <Badge variant="purple">{c.faqBadge || 'FAQ'}</Badge>
                <h2 className="mt-3 font-display text-3xl font-extrabold text-brand-ink">
                  {c.faqHeadline || 'Frequently Asked Questions'}
                </h2>
              </div>

              <div className="mt-10 grid gap-4">
                {faqs.map((item, idx) => (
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
          </section>
        )}

        {Array.isArray(c.sections) && c.sections.length > 0 && (
          <section className="mx-auto max-w-4xl px-4 pb-16 sm:px-6 lg:px-8">
            <PageExtraSections sections={c.sections} />
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
