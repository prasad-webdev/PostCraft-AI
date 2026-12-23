import Link from 'next/link';
import { ArrowLeft, Sparkles } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function ModuleRoadmapView({
  title,
  phase,
  description,
  capabilities,
}: {
  title: string;
  phase: string;
  description: string;
  capabilities: string[];
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Badge variant="purple">{phase}</Badge>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-brand-ink">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{description}</p>
        </div>
        <Link href="/dashboard">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Dashboard
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-brand-purple" />
            Scheduled Implementation Scope
          </CardTitle>
          <CardDescription>
            Database tables and workspace navigation are initialized. Full API and interactive UI arrive in {phase}.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-2 sm:grid-cols-2">
            {capabilities.map((cap) => (
              <li
                key={cap}
                className="rounded-xl border border-border/70 bg-brand-bg/60 px-3.5 py-2.5 text-sm font-medium text-brand-ink"
              >
                {cap}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
