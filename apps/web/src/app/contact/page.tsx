'use client';

import * as React from 'react';
import { Mail, MessageSquare } from 'lucide-react';
import { Navbar } from '@/components/marketing/navbar';
import { Footer } from '@/components/marketing/footer';
import { PageExtraSections } from '@/components/marketing/public-page-view';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { usePublicPage } from '@/lib/site-pages';

export default function ContactPage() {
  const { toast } = useToast();
  const { page } = usePublicPage('contact');
  const [name, setName] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [message, setMessage] = React.useState('');

  const supportEmail = page?.content?.supportEmail || 'support@postcraft.ai';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    toast({
      variant: 'info',
      title: 'Contact form ready',
      description: `Support inquiry capture will connect to email ticketing in deployment. Reach us at ${supportEmail}.`,
    });
    setName('');
    setEmail('');
    setMessage('');
  };

  return (
    <div className="min-h-screen bg-brand-bg">
      <Navbar />
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="text-center">
          {page?.badge && <Badge variant="coral">{page.badge}</Badge>}
          <h1 className="mt-4 font-display text-4xl font-extrabold text-brand-ink">
            {page?.headline || 'Contact PostCraft AI'}
          </h1>
          {page?.subtitle && <p className="mt-2 text-muted-foreground">{page.subtitle}</p>}
        </div>

        <Card className="mt-10">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-brand-purple" />
              {page?.content?.formTitle || 'Send a Message'}
            </CardTitle>
            <CardDescription className="flex items-center gap-1.5">
              <Mail className="h-4 w-4" /> {supportEmail}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="contact-name">Full Name</Label>
                <Input
                  id="contact-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact-email">Email Address</Label>
                <Input
                  id="contact-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="contact-message">Message</Label>
                <Textarea
                  id="contact-message"
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Tell us how we can help..."
                />
              </div>
              <Button type="submit" className="w-full">
                {page?.ctaLabel || 'Send Message'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <PageExtraSections sections={page?.content?.sections} faqs={page?.content?.faqs} />
      </main>
      <Footer />
    </div>
  );
}
