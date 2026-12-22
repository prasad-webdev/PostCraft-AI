'use client';

import { Navbar } from '@/components/marketing/navbar';
import { Footer } from '@/components/marketing/footer';
import { Badge } from '@/components/ui/badge';
import { usePublicPage } from '@/lib/site-pages';

export default function PrivacyPolicyPage() {
  const { page } = usePublicPage('privacy');
  const sections = page?.content?.sections ?? [];

  return (
    <div className="min-h-screen bg-brand-bg">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        {page?.badge && <Badge variant="purple">{page.badge}</Badge>}
        <h1 className="mt-4 font-display text-4xl font-extrabold text-brand-ink">
          {page?.headline || 'Privacy Policy'}
        </h1>
        {page?.subtitle && <p className="mt-2 text-sm text-muted-foreground">{page.subtitle}</p>}

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-brand-ink/85">
          {sections.map((sec, idx) => (
            <section key={`${sec.heading}-${idx}`}>
              <h2 className="font-display text-lg font-bold text-brand-ink">{sec.heading}</h2>
              <p className="mt-1.5 whitespace-pre-line">{sec.body}</p>
            </section>
          ))}
        </div>
      </main>
      <Footer />
    </div>
  );
}
