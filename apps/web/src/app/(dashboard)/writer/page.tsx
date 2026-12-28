'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  BarChart3,
  Check,
  Copy,
  Hash,
  History,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Type,
  Wand2,
} from 'lucide-react';
import {
  GeneratedPostStructure,
  POST_TONES,
  PostDto,
} from '@postcraft/shared';
import { PublishLinkedInButton } from '@/components/linkedin/publish-linkedin-button';
import { useAuth } from '@/components/providers/auth-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Textarea } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/toast';
import { LinkedInPostPreview } from '@/components/writer/linkedin-preview';
import { ApiClientError, apiRequest } from '@/lib/api';

interface AIStatus {
  textConfigured: boolean;
  activeTextProvider: string;
}

export default function WriterPage() {
  const router = useRouter();
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();

  const [aiStatus, setAiStatus] = React.useState<AIStatus | null>(null);
  const [topic, setTopic] = React.useState('');
  const [audience, setAudience] = React.useState('');
  const [tone, setTone] = React.useState<(typeof POST_TONES)[number]>('Professional');
  const [length, setLength] = React.useState<'SHORT' | 'MEDIUM' | 'LONG'>('MEDIUM');
  const [language, setLanguage] = React.useState('English');
  const [instructions, setInstructions] = React.useState('');
  const [writingSample, setWritingSample] = React.useState('');
  const [variationsCount, setVariationsCount] = React.useState<1 | 3>(1);
  const [useBrandProfile, setUseBrandProfile] = React.useState(true);

  const [variations, setVariations] = React.useState<GeneratedPostStructure[]>([]);
  const [hooksList, setHooksList] = React.useState<string[]>([]);

  const [activePostId, setActivePostId] = React.useState<string | null>(null);
  const [title, setTitle] = React.useState('Untitled LinkedIn Post');
  const [hook, setHook] = React.useState('');
  const [mainContent, setMainContent] = React.useState('');
  const [keyTakeaway, setKeyTakeaway] = React.useState('');
  const [cta, setCta] = React.useState('');
  const [hashtagsText, setHashtagsText] = React.useState('');

  const [savedPosts, setSavedPosts] = React.useState<PostDto[]>([]);
  const [generating, setGenerating] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const loadWorkspaceData = React.useCallback(async () => {
    try {
      const [status, posts] = await Promise.all([
        apiRequest<AIStatus>('/ai-writer/status'),
        apiRequest<PostDto[]>('/posts'),
      ]);
      setAiStatus(status);
      setSavedPosts(posts);
    } catch {
      // Errors handled gracefully
    }
  }, []);

  React.useEffect(() => {
    loadWorkspaceData();
  }, [loadWorkspaceData]);

  const parsedHashtags = React.useMemo(
    () =>
      hashtagsText
        .split(/[\s,]+/)
        .map((h) => h.trim())
        .filter(Boolean)
        .map((h) => (h.startsWith('#') ? h : `#${h}`)),
    [hashtagsText],
  );

  const fullPostPreview = React.useMemo(() => {
    return [hook, mainContent, keyTakeaway, cta, parsedHashtags.join(' ')]
      .map((s) => s.trim())
      .filter(Boolean)
      .join('\n\n');
  }, [hook, mainContent, keyTakeaway, cta, parsedHashtags]);

  const applyGeneratedStructure = (item: GeneratedPostStructure) => {
    setHook(item.hook || '');
    setMainContent(item.mainContent || item.fullPost || '');
    setKeyTakeaway(item.keyTakeaway || '');
    setCta(item.cta || '');
    setHashtagsText((item.hashtags || []).join(' '));
    if (topic.trim()) {
      setTitle(topic.trim().slice(0, 80));
    }
  };

  const handleGenerate = async () => {
    if (topic.trim().length < 3) {
      toast({ variant: 'error', title: 'Topic required', description: 'Enter at least 3 characters for your topic.' });
      return;
    }
    setGenerating(true);
    try {
      const res = await apiRequest<{
        result: { variations: GeneratedPostStructure[] };
        creditsRemaining: number;
      }>('/ai-writer/generate', {
        method: 'POST',
        body: JSON.stringify({
          topic,
          audience: audience || undefined,
          tone,
          length,
          language,
          instructions: instructions || undefined,
          writingSample: writingSample || undefined,
          variations: variationsCount,
          useBrandProfile,
        }),
      });
      const list = res.result.variations || [];
      setVariations(list);
      if (list[0]) applyGeneratedStructure(list[0]);
      await refreshUser();
      toast({
        variant: 'success',
        title: `Generated ${list.length} post variation(s)`,
        description: `Credits remaining: ${res.creditsRemaining}`,
      });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'AI Generation unavailable',
        description: err instanceof ApiClientError ? err.message : 'Could not generate post.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleRewrite = async (
    mode:
      | 'REWRITE'
      | 'IMPROVE_GRAMMAR'
      | 'SHORTEN'
      | 'EXPAND'
      | 'REGENERATE_HOOK'
      | 'REGENERATE_BODY'
      | 'REGENERATE_CTA',
  ) => {
    if (mainContent.trim().length < 5) {
      toast({ variant: 'error', title: 'Draft needed', description: 'Add at least a short draft before transforming.' });
      return;
    }
    setGenerating(true);
    try {
      const res = await apiRequest<{ result: GeneratedPostStructure; creditsRemaining: number }>(
        '/ai-writer/rewrite',
        {
          method: 'POST',
          body: JSON.stringify({
            mode,
            hook: hook || undefined,
            content: mainContent,
            cta: cta || undefined,
            tone,
            instructions: instructions || undefined,
          }),
        },
      );
      applyGeneratedStructure(res.result);
      await refreshUser();
      toast({ variant: 'success', title: 'Post updated', description: `Credits remaining: ${res.creditsRemaining}` });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Rewrite failed',
        description: err instanceof ApiClientError ? err.message : 'Unable to transform post.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateHooks = async () => {
    if (topic.trim().length < 3) {
      toast({ variant: 'error', title: 'Topic required', description: 'Enter a topic to generate hooks.' });
      return;
    }
    setGenerating(true);
    try {
      const res = await apiRequest<{ result: { hooks: string[] }; creditsRemaining: number }>(
        '/ai-writer/hooks',
        {
          method: 'POST',
          body: JSON.stringify({ topic, audience: audience || undefined, tone }),
        },
      );
      setHooksList(res.result.hooks || []);
      await refreshUser();
      toast({ variant: 'success', title: 'Hooks generated', description: 'Click any hook below to apply it.' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Hook generation unavailable',
        description: err instanceof ApiClientError ? err.message : 'Failed to generate hooks.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateHashtags = async () => {
    const queryTopic = topic.trim() || title.trim();
    if (queryTopic.length < 3) {
      toast({ variant: 'error', title: 'Topic required', description: 'Provide a topic or title first.' });
      return;
    }
    setGenerating(true);
    try {
      const res = await apiRequest<{ result: { hashtags: string[] }; creditsRemaining: number }>(
        '/ai-writer/hashtags',
        {
          method: 'POST',
          body: JSON.stringify({ topic: queryTopic, content: mainContent || undefined, count: 6 }),
        },
      );
      setHashtagsText((res.result.hashtags || []).join(' '));
      await refreshUser();
      toast({ variant: 'success', title: 'Hashtags added' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Hashtag generation unavailable',
        description: err instanceof ApiClientError ? err.message : 'Failed to generate hashtags.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleSavePost = async (asNewVersion = false) => {
    if (!mainContent.trim()) {
      toast({ variant: 'error', title: 'Content required', description: 'Write or generate post content before saving.' });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: title.trim() || 'Untitled LinkedIn Post',
        topic: topic.trim() || undefined,
        hook: hook.trim() || undefined,
        content: mainContent,
        keyTakeaway: keyTakeaway.trim() || undefined,
        cta: cta.trim() || undefined,
        hashtags: parsedHashtags,
        tone,
        audience: audience.trim() || undefined,
        language,
      };

      const saved = activePostId
        ? await apiRequest<PostDto>(`/posts/${activePostId}`, {
            method: 'PATCH',
            body: JSON.stringify({
              ...payload,
              saveVersion: asNewVersion,
              changeNote: asNewVersion ? 'Manual revision' : undefined,
            }),
          })
        : await apiRequest<PostDto>('/posts', {
            method: 'POST',
            body: JSON.stringify(payload),
          });

      setActivePostId(saved.id);
      await loadWorkspaceData();
      toast({ variant: 'success', title: asNewVersion ? 'New version saved' : 'Draft saved to database' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Save failed',
        description: err instanceof ApiClientError ? err.message : 'Could not save draft.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleLoadPost = (post: PostDto) => {
    setActivePostId(post.id);
    setTitle(post.title);
    setTopic(post.topic || '');
    setHook(post.hook || '');
    setMainContent(post.content);
    setKeyTakeaway(post.keyTakeaway || '');
    setCta(post.cta || '');
    setHashtagsText((post.hashtags || []).join(' '));
    if (post.tone && (POST_TONES as readonly string[]).includes(post.tone)) {
      setTone(post.tone as (typeof POST_TONES)[number]);
    }
    setAudience(post.audience || '');
    setLanguage(post.language || 'English');
  };

  const handleDeletePost = async (id: string) => {
    try {
      await apiRequest(`/posts/${id}`, { method: 'DELETE' });
      if (activePostId === id) {
        setActivePostId(null);
      }
      await loadWorkspaceData();
      toast({ variant: 'info', title: 'Draft deleted' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Delete failed',
        description: err instanceof ApiClientError ? err.message : 'Unable to delete draft.',
      });
    }
  };

  const handleRestoreVersion = async (postId: string, versionId: string) => {
    try {
      const updated = await apiRequest<PostDto>(`/posts/${postId}/restore/${versionId}`, {
        method: 'POST',
      });
      handleLoadPost(updated);
      await loadWorkspaceData();
      toast({ variant: 'success', title: 'Version restored' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Restore failed',
        description: err instanceof ApiClientError ? err.message : 'Could not restore version.',
      });
    }
  };

  const handleCopy = async () => {
    if (!fullPostPreview) return;
    await navigator.clipboard.writeText(fullPostPreview);
    setCopied(true);
    toast({ variant: 'success', title: 'Copied full LinkedIn post' });
    setTimeout(() => setCopied(false), 2000);
  };

  const handoffTo = (path: '/formatter' | '/analyzer') => {
    if (!fullPostPreview) {
      toast({ variant: 'error', title: 'Draft is empty', description: 'Write or generate a post first.' });
      return;
    }
    sessionStorage.setItem('postcraft_handoff_draft', fullPostPreview);
    router.push(path);
  };

  const applyStarterFramework = (kind: 'tech' | 'security' | 'build') => {
    if (kind === 'tech') {
      setTitle('Technical Trade-Off Breakdown');
      setHook('One architectural choice that simplified our backend latency debugging:');
      setMainContent(
        'When an endpoint slows down, guessing rarely helps.\n\nHere are 3 checks we run before caching anything:\n• Measure database query plans first\n• Check external API timeouts and retries\n• Profile payload serialization size',
      );
      setKeyTakeaway('Key takeaway: Measure the slowest hop end-to-end before adding complexity.');
      setCta('How does your team triage production API bottlenecks?');
      setHashtagsText('#SoftwareEngineering #Backend #SystemDesign');
    } else if (kind === 'security') {
      setTitle('API Security Hardening Checklist');
      setHook('Three practical API security checks worth running before every release:');
      setMainContent(
        '1. Strip unexpected fields with strict DTO validation.\n2. Enforce per-user resource ownership on every read, update, and delete.\n3. Verify webhook signatures with timing-safe comparisons on raw request bodies.',
      );
      setKeyTakeaway('Key takeaway: Small boundary checks prevent most avoidable vulnerabilities.');
      setCta('Which pre-release security check do you never skip?');
      setHashtagsText('#Cybersecurity #AppSec #APISecurity');
    } else {
      setTitle('Weekly Build Log');
      setHook('What we shipped and learned while refining our developer workflow this week:');
      setMainContent(
        'Focus: Removing manual steps between drafting and publishing.\n\nWhat changed:\n• Connected structured drafts directly to our formatter\n• Simplified calendar scheduling\n• Added clearer error feedback',
      );
      setKeyTakeaway('Key takeaway: Smaller friction removals compound quickly across weekly work.');
      setCta('What workflow improvement saved you time recently?');
      setHashtagsText('#BuildInPublic #ProductEngineering #Productivity');
    }
  };

  const activeSavedPost = savedPosts.find((p) => p.id === activePostId);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <Badge variant="purple">AI Post Writer</Badge>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-brand-ink">
            Write, Refine &amp; Save LinkedIn Posts
          </h1>
          <p className="text-sm text-muted-foreground">
            Generates structured posts without fabricating personal experiences or statistics.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setActivePostId(null);
              setTitle('Untitled LinkedIn Post');
              setHook('');
              setMainContent('');
              setKeyTakeaway('');
              setCta('');
              setHashtagsText('');
            }}
          >
            <Plus className="h-4 w-4" /> New Draft
          </Button>
          <Button variant="secondary" size="sm" isLoading={saving} onClick={() => handleSavePost(false)}>
            <Save className="h-4 w-4" /> Save Draft
          </Button>
          {activePostId && (
            <Button size="sm" isLoading={saving} onClick={() => handleSavePost(true)}>
              <History className="h-4 w-4" /> Save Revision
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => handoffTo('/formatter')}>
            <Type className="h-4 w-4" /> Format
          </Button>
          <Button variant="outline" size="sm" onClick={() => handoffTo('/analyzer')}>
            <BarChart3 className="h-4 w-4" /> Analyze
          </Button>
          <PublishLinkedInButton
            text={fullPostPreview}
            postId={activePostId}
            onPublished={loadWorkspaceData}
          />
        </div>
      </div>

      {aiStatus && !aiStatus.textConfigured && (
        <div className="flex items-start gap-3 rounded-2xl border border-brand-yellow/60 bg-brand-yellow/15 px-4 py-3 text-sm text-brand-ink">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#9c6300]" />
          <div>
            <p className="font-bold">AI Provider API Key Not Configured</p>
            <p className="text-xs text-muted-foreground">
              Add <code className="font-mono font-semibold">GEMINI_API_KEY</code> or{' '}
              <code className="font-mono font-semibold">OPENAI_API_KEY</code> to your server{' '}
              <code className="font-mono">.env</code> file to enable AI generation. You can still write, preview, and
              save versioned drafts to PostgreSQL manually.
            </p>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: AI Controls */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wand2 className="h-4 w-4 text-brand-purple" />
              Post Brief &amp; Controls
            </CardTitle>
            <CardDescription>1 credit per AI generation or rewrite</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="topic">Topic or Core Idea *</Label>
              <Textarea
                id="topic"
                className="min-h-[84px]"
                placeholder="e.g. Practical API rate-limiting patterns I learned while building Node.js services"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tone">Tone</Label>
                <select
                  id="tone"
                  value={tone}
                  onChange={(e) => setTone(e.target.value as (typeof POST_TONES)[number])}
                  className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-brand-ink focus:outline-none focus:ring-2 focus:ring-brand-purple"
                >
                  {POST_TONES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="length">Length</Label>
                <select
                  id="length"
                  value={length}
                  onChange={(e) => setLength(e.target.value as 'SHORT' | 'MEDIUM' | 'LONG')}
                  className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm text-brand-ink focus:outline-none focus:ring-2 focus:ring-brand-purple"
                >
                  <option value="SHORT">Short (80–130 words)</option>
                  <option value="MEDIUM">Medium (140–220 words)</option>
                  <option value="LONG">Long (240–360 words)</option>
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="audience">Target Audience</Label>
                <Input
                  id="audience"
                  placeholder="e.g. Developers, Founders"
                  value={audience}
                  onChange={(e) => setAudience(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="language">Language</Label>
                <Input
                  id="language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="instructions">Writing Instructions</Label>
              <Input
                id="instructions"
                placeholder="e.g. Keep paragraphs under 2 lines"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sample">Optional Writing Sample</Label>
              <Textarea
                id="sample"
                className="min-h-[70px]"
                placeholder="Paste a short sample of your writing style..."
                value={writingSample}
                onChange={(e) => setWritingSample(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 font-semibold text-brand-ink">
                <input
                  type="checkbox"
                  checked={useBrandProfile}
                  onChange={(e) => setUseBrandProfile(e.target.checked)}
                  className="rounded border-border text-brand-purple"
                />
                Use Brand Studio Profile
              </label>

              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-muted-foreground">Variations:</span>
                <button
                  type="button"
                  onClick={() => setVariationsCount(1)}
                  className={`rounded-lg px-2 py-1 font-bold ${
                    variationsCount === 1 ? 'bg-brand-purple text-white' : 'bg-muted text-brand-ink'
                  }`}
                >
                  1
                </button>
                <button
                  type="button"
                  onClick={() => setVariationsCount(3)}
                  className={`rounded-lg px-2 py-1 font-bold ${
                    variationsCount === 3 ? 'bg-brand-purple text-white' : 'bg-muted text-brand-ink'
                  }`}
                >
                  3
                </button>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <Button className="w-full" isLoading={generating} onClick={handleGenerate}>
                <Sparkles className="h-4 w-4" />
                Generate LinkedIn Post
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="sm" isLoading={generating} onClick={handleGenerateHooks}>
                  Generate Hooks
                </Button>
                <Button variant="outline" size="sm" isLoading={generating} onClick={handleGenerateHashtags}>
                  <Hash className="h-3.5 w-3.5" /> Hashtags
                </Button>
              </div>
            </div>

            {hooksList.length > 0 && (
              <div className="space-y-2 border-t border-border pt-3">
                <p className="text-xs font-bold uppercase text-muted-foreground">Hook Ideas (Click to Apply)</p>
                {hooksList.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHook(h)}
                    className="block w-full rounded-xl border border-border bg-brand-bg/60 p-2.5 text-left text-xs text-brand-ink hover:border-brand-purple"
                  >
                    {h}
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Structured Editor, Live Preview & Drafts */}
        <div className="space-y-6 lg:col-span-8">
          {variations.length > 1 && (
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-white p-3">
              <span className="text-xs font-bold text-muted-foreground">Variations:</span>
              {variations.map((v, idx) => (
                <Button
                  key={idx}
                  size="sm"
                  variant="secondary"
                  onClick={() => applyGeneratedStructure(v)}
                >
                  Variation {idx + 1}
                </Button>
              ))}
            </div>
          )}

          <Tabs defaultValue="editor">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <TabsList>
                <TabsTrigger value="editor">Structured Editor</TabsTrigger>
                <TabsTrigger value="preview">LinkedIn Live Preview</TabsTrigger>
                <TabsTrigger value="saved">Saved Drafts ({savedPosts.length})</TabsTrigger>
              </TabsList>

              <Button variant="outline" size="sm" onClick={handleCopy} disabled={!fullPostPreview}>
                {copied ? <Check className="h-4 w-4 text-brand-mint" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied' : 'Copy Full Post'}
              </Button>
            </div>

            <TabsContent value="editor">
              <Card>
                <CardContent className="space-y-4 pt-6">
                  {/* AI Transformation Bar */}
                  <div className="flex flex-wrap gap-1.5 border-b border-border pb-4">
                    {(
                      [
                        ['REWRITE', 'Rewrite'],
                        ['IMPROVE_GRAMMAR', 'Fix Grammar'],
                        ['SHORTEN', 'Shorten'],
                        ['EXPAND', 'Expand'],
                        ['REGENERATE_HOOK', 'New Hook'],
                        ['REGENERATE_BODY', 'New Body'],
                        ['REGENERATE_CTA', 'New CTA'],
                      ] as const
                    ).map(([mode, label]) => (
                      <Button
                        key={mode}
                        size="sm"
                        variant="ghost"
                        disabled={generating}
                        onClick={() => handleRewrite(mode)}
                      >
                        <RefreshCw className="h-3 w-3" />
                        {label}
                      </Button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-muted-foreground">Quick Frameworks:</span>
                    <button
                      type="button"
                      onClick={() => applyStarterFramework('tech')}
                      className="rounded-lg bg-brand-purple/10 px-2.5 py-1 font-semibold text-brand-purple hover:bg-brand-purple/20"
                    >
                      Tech Breakdown
                    </button>
                    <button
                      type="button"
                      onClick={() => applyStarterFramework('security')}
                      className="rounded-lg bg-brand-coral/10 px-2.5 py-1 font-semibold text-[#c92a4c] hover:bg-brand-coral/20"
                    >
                      Security Checklist
                    </button>
                    <button
                      type="button"
                      onClick={() => applyStarterFramework('build')}
                      className="rounded-lg bg-brand-mint/15 px-2.5 py-1 font-semibold text-[#138570] hover:bg-brand-mint/25"
                    >
                      Build Log
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="post-title">Draft Title (internal)</Label>
                    <Input id="post-title" value={title} onChange={(e) => setTitle(e.target.value)} />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="post-hook">Hook</Label>
                    <Textarea
                      id="post-hook"
                      className="min-h-[64px]"
                      placeholder="1-2 lines that earn the reader's attention..."
                      value={hook}
                      onChange={(e) => setHook(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="post-body">Main Content</Label>
                    <Textarea
                      id="post-body"
                      className="min-h-[190px]"
                      placeholder="Write or generate the core narrative..."
                      value={mainContent}
                      onChange={(e) => setMainContent(e.target.value)}
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="post-takeaway">Key Takeaway</Label>
                      <Textarea
                        id="post-takeaway"
                        className="min-h-[70px]"
                        placeholder="One crisp takeaway..."
                        value={keyTakeaway}
                        onChange={(e) => setKeyTakeaway(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="post-cta">Call to Action (CTA)</Label>
                      <Textarea
                        id="post-cta"
                        className="min-h-[70px]"
                        placeholder="Question or next step for readers..."
                        value={cta}
                        onChange={(e) => setCta(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="post-hashtags">Hashtags</Label>
                    <Input
                      id="post-hashtags"
                      placeholder="#SoftwareEngineering #Backend #TypeScript"
                      value={hashtagsText}
                      onChange={(e) => setHashtagsText(e.target.value)}
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="preview">
              <div className="grid gap-6 lg:grid-cols-2">
                <LinkedInPostPreview
                  authorName={user?.fullName || 'PostCraft Creator'}
                  authorHeadline={user?.headline}
                  text={fullPostPreview}
                />
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Post Metrics</CardTitle>
                    <CardDescription>Live character &amp; readability overview</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Characters (LinkedIn limit 3,000)</span>
                      <span className="font-bold">{fullPostPreview.length} / 3000</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Words</span>
                      <span className="font-bold">
                        {fullPostPreview ? fullPostPreview.split(/\s+/).filter(Boolean).length : 0}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Hashtags</span>
                      <span className="font-bold">{parsedHashtags.length}</span>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="saved">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Saved Drafts &amp; Version History</CardTitle>
                  <CardDescription>Persisted in PostgreSQL per authenticated user</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {savedPosts.length === 0 ? (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                      No saved drafts yet. Click &ldquo;Save Draft&rdquo; to store your first post.
                    </p>
                  ) : (
                    savedPosts.map((p) => (
                      <div
                        key={p.id}
                        className="flex flex-col justify-between gap-3 rounded-xl border border-border p-3.5 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-brand-ink">{p.title}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {p.status} · {p.versions?.length ?? 1} version(s) · Updated{' '}
                            {new Date(p.updatedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button size="sm" variant="secondary" onClick={() => handleLoadPost(p)}>
                            Load
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => handleDeletePost(p.id)}>
                            <Trash2 className="h-4 w-4 text-brand-coral" />
                          </Button>
                        </div>
                      </div>
                    ))
                  )}

                  {activeSavedPost && activeSavedPost.versions && activeSavedPost.versions.length > 0 && (
                    <div className="mt-4 border-t border-border pt-4">
                      <p className="mb-2 text-xs font-bold uppercase text-muted-foreground">
                        Versions for &ldquo;{activeSavedPost.title}&rdquo;
                      </p>
                      <div className="space-y-2">
                        {activeSavedPost.versions.map((ver) => (
                          <div
                            key={ver.id}
                            className="flex items-center justify-between rounded-lg bg-brand-bg px-3 py-2 text-xs"
                          >
                            <span>
                              <strong>v{ver.versionNumber}</strong> — {ver.changeNote || 'Revision'} (
                              {new Date(ver.createdAt).toLocaleString()})
                            </span>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleRestoreVersion(activeSavedPost.id, ver.id)}
                            >
                              Restore
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
