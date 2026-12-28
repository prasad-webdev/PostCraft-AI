'use client';

import * as React from 'react';
import {
  AlertCircle,
  Bold,
  Check,
  Code2,
  Copy,
  Download,
  Eraser,
  Heading,
  Italic,
  List,
  ListOrdered,
  Save,
  Sparkles,
} from 'lucide-react';
import {
  applyUnicodeStyle,
  formatAsBulletList,
  formatAsHeading,
  formatAsNumberedList,
  getTextStats,
  normalizeParagraphSpacing,
  stripUnicodeFormatting,
  UnicodeStyle,
} from '@postcraft/shared';
import { PublishLinkedInButton } from '@/components/linkedin/publish-linkedin-button';
import { useAuth } from '@/components/providers/auth-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { LinkedInPostPreview } from '@/components/writer/linkedin-preview';
import { ApiClientError, apiRequest } from '@/lib/api';

const QUICK_EMOJIS = ['💡', '🚀', '✅', '⚡', '🔐', '📌', '👉', '🧠', '🛠️', '📊'];

export default function FormatterPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  const [title, setTitle] = React.useState('Formatted LinkedIn Post');
  const [text, setText] = React.useState(
    '3 habits that improved our API reliability:\n\nMeasure latency before optimizing\nWrite clear error messages for callers\nKeep timeouts and retries explicit',
  );
  const [copied, setCopied] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const stats = React.useMemo(() => getTextStats(text), [text]);
  const plainFallback = React.useMemo(() => stripUnicodeFormatting(text), [text]);

  React.useEffect(() => {
    const handoff = sessionStorage.getItem('postcraft_handoff_draft');
    if (handoff) {
      setText(handoff);
      sessionStorage.removeItem('postcraft_handoff_draft');
    }
  }, []);

  const transformSelectionOrAll = (transformer: (segment: string) => string) => {
    const el = textareaRef.current;
    if (!el) {
      setText((prev) => transformer(prev));
      return;
    }

    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    if (start === end) {
      setText((prev) => transformer(prev));
      return;
    }

    const before = text.slice(0, start);
    const selected = text.slice(start, end);
    const after = text.slice(end);
    const transformed = transformer(selected);
    const next = `${before}${transformed}${after}`;
    setText(next);

    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start, start + transformed.length);
    });
  };

  const applyStyle = (style: UnicodeStyle) => {
    transformSelectionOrAll((seg) => applyUnicodeStyle(seg, style));
  };

  const insertEmoji = (emoji: string) => {
    const el = textareaRef.current;
    if (!el) {
      setText((prev) => `${prev}${emoji}`);
      return;
    }
    const start = el.selectionStart ?? text.length;
    const end = el.selectionEnd ?? text.length;
    const next = `${text.slice(0, start)}${emoji} ${text.slice(end)}`;
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + emoji.length + 1;
      el.setSelectionRange(pos, pos);
    });
  };

  const handleCopy = async (value: string, label: string) => {
    if (!value.trim()) return;
    await navigator.clipboard.writeText(value);
    setCopied(true);
    toast({ variant: 'success', title: `Copied ${label}` });
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadTxt = () => {
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${(title || 'linkedin-post').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleSave = async () => {
    if (!text.trim()) {
      toast({ variant: 'error', title: 'Nothing to save', description: 'Enter some text first.' });
      return;
    }
    setSaving(true);
    try {
      await apiRequest('/formatter/save', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim() || 'Formatted LinkedIn Post',
          formattedText: text,
        }),
      });
      toast({ variant: 'success', title: 'Saved to My Library & Posts' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Save failed',
        description: err instanceof ApiClientError ? err.message : 'Unable to save formatted post.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <Badge variant="mint">LinkedIn Text Formatter</Badge>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-brand-ink">
            Style &amp; Format LinkedIn Posts Cleanly
          </h1>
          <p className="text-sm text-muted-foreground">
            Highlight text to format a selection, or click any tool to format the entire draft.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={handleDownloadTxt}>
            <Download className="h-4 w-4" /> Download TXT
          </Button>
          <Button variant="secondary" size="sm" isLoading={saving} onClick={handleSave}>
            <Save className="h-4 w-4" /> Save to Library
          </Button>
          <Button size="sm" onClick={() => handleCopy(text, 'formatted text')}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            Copy Formatted
          </Button>
          <PublishLinkedInButton text={text} />
        </div>
      </div>

      {/* Accessibility Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-brand-lavender/50 bg-brand-purple/5 px-4 py-3 text-xs text-brand-ink">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-purple" />
        <p>
          <strong>Accessibility &amp; Compatibility Notice:</strong> Unicode bold, italic, and monospace characters
          map to mathematical alphanumeric symbols. Screen readers may pronounce them letter-by-letter and some older
          Android/iOS fonts render fallback glyphs. Use sparingly on headings and keep the plain-text fallback handy.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Formatter Editor */}
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <div className="space-y-1.5">
              <Label htmlFor="fmt-title">Post Title</Label>
              <Input id="fmt-title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-border bg-brand-bg p-2">
              <Button type="button" size="sm" variant="outline" onClick={() => applyStyle('bold')}>
                <Bold className="h-3.5 w-3.5" /> Bold
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => applyStyle('italic')}>
                <Italic className="h-3.5 w-3.5" /> Italic
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => applyStyle('boldItalic')}>
                <Bold className="h-3.5 w-3.5" />+<Italic className="h-3.5 w-3.5" />
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => applyStyle('monospace')}>
                <Code2 className="h-3.5 w-3.5" /> Mono
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => transformSelectionOrAll(formatAsHeading)}
              >
                <Heading className="h-3.5 w-3.5" /> Heading
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => transformSelectionOrAll((s) => formatAsBulletList(s, '•'))}
              >
                <List className="h-3.5 w-3.5" /> Bullets
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => transformSelectionOrAll(formatAsNumberedList)}
              >
                <ListOrdered className="h-3.5 w-3.5" /> Numbered
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setText((prev) => normalizeParagraphSpacing(prev))}
              >
                <Sparkles className="h-3.5 w-3.5" /> Spacing
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => transformSelectionOrAll(stripUnicodeFormatting)}
              >
                <Eraser className="h-3.5 w-3.5" /> Clear Style
              </Button>
            </div>

            {/* Emoji Quick Bar */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-muted-foreground">Emojis:</span>
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => insertEmoji(emoji)}
                  className="rounded-lg border border-border bg-white px-2 py-1 text-sm hover:border-brand-purple"
                >
                  {emoji}
                </button>
              ))}
            </div>

            <Textarea
              ref={textareaRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="min-h-[260px] text-sm leading-relaxed"
              placeholder="Paste or type your LinkedIn post here..."
            />

            {/* Counters */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-brand-bg px-4 py-2.5 text-xs font-semibold text-brand-ink">
              <span>
                Characters:{' '}
                <strong className={stats.characters > 3000 ? 'text-brand-coral' : 'text-brand-purple'}>
                  {stats.characters}
                </strong>{' '}
                / 3,000
              </span>
              <span>
                Words: <strong>{stats.words}</strong>
              </span>
              <span>
                Lines: <strong>{stats.lines}</strong>
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Right: LinkedIn Live Preview & Plain-Text Fallback */}
        <div className="space-y-6 lg:col-span-5">
          <div>
            <h2 className="mb-2.5 font-display text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Live LinkedIn Preview
            </h2>
            <LinkedInPostPreview
              authorName={user?.fullName || 'PostCraft Creator'}
              authorHeadline={user?.headline}
              text={text}
            />
          </div>

          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">Plain-Text Fallback</CardTitle>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => handleCopy(plainFallback, 'plain text fallback')}
                >
                  <Copy className="h-3.5 w-3.5" /> Copy Plain
                </Button>
              </div>
              <CardDescription className="text-xs">
                Clean ASCII version with all Unicode symbols stripped for maximum accessibility.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded-xl bg-brand-bg p-3 font-sans text-xs text-brand-ink">
                {plainFallback || 'Plain text preview will appear here.'}
              </pre>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
