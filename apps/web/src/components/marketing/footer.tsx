'use client';

import * as React from 'react';
import Link from 'next/link';
import { Logo } from '@/components/ui/logo';
import { getPublicPageHref, usePublicPages } from '@/lib/site-pages';

const PRODUCT_SLUGS = new Set(['features', 'templates', 'pricing']);
const COMPANY_SLUGS = new Set(['about', 'contact']);

export function Footer() {
  const pages = usePublicPages();

  const productLinks = React.useMemo(
    () =>
      pages.filter(
        (p) =>
          p.isPublished &&
          (p.placement === 'FOOTER_PRODUCT' ||
            (p.placement === 'NAVBAR' && PRODUCT_SLUGS.has(p.slug))),
      ),
    [pages],
  );

  const companyLinks = React.useMemo(
    () =>
      pages.filter(
        (p) =>
          p.isPublished &&
          (p.placement === 'FOOTER_COMPANY' ||
            (p.placement === 'NAVBAR' && COMPANY_SLUGS.has(p.slug))),
      ),
    [pages],
  );

  const legalLinks = React.useMemo(
    () => pages.filter((p) => p.isPublished && p.placement === 'FOOTER_LEGAL'),
    [pages],
  );

  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="space-y-3">
            <Logo showTagline />
            <p className="text-sm leading-relaxed text-muted-foreground">
              The all-in-one AI-powered LinkedIn creative studio for developers, creators, founders, and teams.
            </p>
          </div>

          <div>
            <h4 className="font-display text-sm font-bold uppercase tracking-wider text-brand-ink">Product</h4>
            <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
              {productLinks.map((p) => (
                <li key={p.slug}>
                  <Link href={getPublicPageHref(p.slug)} className="hover:text-brand-purple">
                    {p.navLabel}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/register" className="hover:text-brand-purple">
                  Start Creating Free
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-bold uppercase tracking-wider text-brand-ink">Company</h4>
            <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
              {companyLinks.map((p) => (
                <li key={p.slug}>
                  <Link href={getPublicPageHref(p.slug)} className="hover:text-brand-purple">
                    {p.navLabel === 'About' ? 'About Us' : p.navLabel}
                  </Link>
                </li>
              ))}
              <li>
                <Link href="/login" className="hover:text-brand-purple">
                  Sign In
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display text-sm font-bold uppercase tracking-wider text-brand-ink">Legal</h4>
            <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
              {legalLinks.map((p) => (
                <li key={p.slug}>
                  <Link href={getPublicPageHref(p.slug)} className="hover:text-brand-purple">
                    {p.navLabel}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 text-xs text-muted-foreground sm:flex-row">
          <p>© {new Date().getFullYear()} PostCraft AI. All rights reserved.</p>
          <p>Built with privacy-first AI workflows. No automated scraping.</p>
        </div>
      </div>
    </footer>
  );
}
