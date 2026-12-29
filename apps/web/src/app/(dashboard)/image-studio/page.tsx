'use client';

import * as React from 'react';
import {
  AlertTriangle,
  Download,
  ImageIcon,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
  Wand2,
} from 'lucide-react';
import { IMAGE_DIMENSIONS, IMAGE_STYLES } from '@postcraft/shared';
import { useAuth } from '@/components/providers/auth-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, Label, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { ApiClientError, apiRequest } from '@/lib/api';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PosterDesigner } from '@/components/image-studio/poster-designer';

interface ImageRecord {
  id: string;
  title: string;
  prompt: string;
  style: string;
  aspectRatio: string;
  width: number;
  height: number;
  storageUrl: string;
  provider: string;
  createdAt: string;
}

interface ImageStudioStatus {
  configured: boolean;
  provider: string;
  storageProvider: string;
  queueConnected: boolean;
}

interface JobStatusResponse {
  jobId: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';
  errorMessage?: string | null;
  image?: ImageRecord | null;
}

export default function ImageStudioPage() {
  const { refreshUser } = useAuth();
  const { toast } = useToast();

  const [status, setStatus] = React.useState<ImageStudioStatus | null>(null);
  const [images, setImages] = React.useState<ImageRecord[]>([]);
  const [prompt, setPrompt] = React.useState('');
  const [title, setTitle] = React.useState('');
  const [style, setStyle] = React.useState<(typeof IMAGE_STYLES)[number]>('Professional');
  const [aspectRatio, setAspectRatio] = React.useState<(typeof IMAGE_DIMENSIONS)[number]['ratio']>('1:1');
  const [referencePreview, setReferencePreview] = React.useState<string | null>(null);
  const [activeJob, setActiveJob] = React.useState<JobStatusResponse | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  const loadStudio = React.useCallback(async () => {
    try {
      const [st, list] = await Promise.all([
        apiRequest<ImageStudioStatus>('/image-studio/status'),
        apiRequest<ImageRecord[]>('/image-studio'),
      ]);
      setStatus(st);
      setImages(list);
    } catch {
      // Handled gracefully
    }
  }, []);

  React.useEffect(() => {
    loadStudio();
  }, [loadStudio]);

  React.useEffect(() => {
    if (!activeJob || (activeJob.status !== 'PENDING' && activeJob.status !== 'PROCESSING')) {
      return;
    }

    const timer = setInterval(async () => {
      try {
        const next = await apiRequest<JobStatusResponse>(`/image-studio/jobs/${activeJob.jobId}`);
        setActiveJob(next);
        if (next.status === 'COMPLETED') {
          await Promise.all([loadStudio(), refreshUser()]);
          toast({ variant: 'success', title: 'Image generated & saved to library!' });
        } else if (next.status === 'REFUNDED' || next.status === 'FAILED') {
          await refreshUser();
          toast({
            variant: 'error',
            title: 'Image generation failed',
            description: next.errorMessage || 'Your 5 credits were automatically refunded.',
          });
        }
      } catch {
        clearInterval(timer);
      }
    }, 2000);

    return () => clearInterval(timer);
  }, [activeJob, loadStudio, refreshUser, toast]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      toast({ variant: 'error', title: 'Unsupported file', description: 'Upload PNG, JPEG, or WebP.' });
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast({ variant: 'error', title: 'File too large', description: 'Maximum image size is 8 MB.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : null;
      if (!dataUrl) return;
      setReferencePreview(dataUrl);
      try {
        await apiRequest('/upload/image-base64', {
          method: 'POST',
          body: JSON.stringify({ dataUrl, filename: file.name }),
        });
        toast({ variant: 'success', title: 'Reference image uploaded' });
      } catch (err) {
        toast({
          variant: 'error',
          title: 'Upload failed',
          description: err instanceof ApiClientError ? err.message : 'Unable to upload reference.',
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const triggerGeneration = async (endpoint: 'generate' | 'variations' | 'edit') => {
    if (prompt.trim().length < 4) {
      toast({ variant: 'error', title: 'Prompt required', description: 'Describe the visual you want to create.' });
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ jobId: string; status: JobStatusResponse['status'] }>(
        `/image-studio/${endpoint}`,
        {
          method: 'POST',
          body: JSON.stringify({
            prompt,
            title: title || undefined,
            style,
            aspectRatio,
            referenceImageDataUrl: endpoint === 'edit' ? referencePreview ?? undefined : undefined,
          }),
        },
      );
      setActiveJob({ jobId: res.jobId, status: res.status });
      await refreshUser();
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Cannot start image job',
        description: err instanceof ApiClientError ? err.message : 'Image generation failed.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/image-studio/${id}`, { method: 'DELETE' });
      await loadStudio();
      toast({ variant: 'info', title: 'Image removed' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Delete failed',
        description: err instanceof ApiClientError ? err.message : 'Unable to delete image.',
      });
    }
  };

  const isJobRunning = activeJob?.status === 'PENDING' || activeJob?.status === 'PROCESSING';

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <Badge variant="coral">AI Image Studio</Badge>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-brand-ink">
            Create Branded LinkedIn Visuals
          </h1>
          <p className="text-sm text-muted-foreground">
            Create instant 0-credit branded LinkedIn quote cards or generate custom AI visuals (5 credits, auto-refunded on failure) via {status?.storageProvider || 'storage'}.
          </p>
        </div>
        {status && (
          <Badge variant={status.queueConnected ? 'mint' : 'neutral'}>
            {status.queueConnected ? 'BullMQ Worker Online' : 'Async Worker Mode'}
          </Badge>
        )}
      </div>

      <Tabs defaultValue="poster">
        <TabsList>
          <TabsTrigger value="poster">Branded Poster (Free)</TabsTrigger>
          <TabsTrigger value="ai">AI Image Generator (5 Credits)</TabsTrigger>
        </TabsList>

        <TabsContent value="poster">
          <PosterDesigner onSaved={loadStudio} />
        </TabsContent>

        <TabsContent value="ai" className="space-y-6">
          {status && !status.configured && (
            <div className="flex items-start gap-3 rounded-2xl border border-brand-yellow/60 bg-brand-yellow/15 px-4 py-3 text-sm text-brand-ink">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#9c6300]" />
              <div>
                <p className="font-bold">OpenAI Images API Key Required</p>
                <p className="text-xs text-muted-foreground">
                  Add <code className="font-mono font-semibold">OPENAI_API_KEY</code> to your server{' '}
                  <code className="font-mono">.env</code> file (and optional{' '}
                  <code className="font-mono">CLOUDINARY_*</code> or S3 keys for cloud storage) to generate real AI
                  images. Use the <strong>Branded Poster (Free)</strong> tab anytime with 0 credits.
                </p>
              </div>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-12">
        {/* Controls */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Wand2 className="h-4 w-4 text-brand-coral" />
              Visual Prompt &amp; Settings
            </CardTitle>
            <CardDescription>Choose from 10 styles and 4 LinkedIn dimensions</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="img-title">Asset Title</Label>
              <Input
                id="img-title"
                placeholder="e.g. API Security Architecture Cover"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="img-prompt">Image Prompt *</Label>
              <Textarea
                id="img-prompt"
                className="min-h-[95px]"
                placeholder="Describe the scene, subject, lighting, and visual mood..."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="img-style">Style</Label>
                <select
                  id="img-style"
                  value={style}
                  onChange={(e) => setStyle(e.target.value as (typeof IMAGE_STYLES)[number])}
                  className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm"
                >
                  {IMAGE_STYLES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="img-size">Dimensions</Label>
                <select
                  id="img-size"
                  value={aspectRatio}
                  onChange={(e) =>
                    setAspectRatio(e.target.value as (typeof IMAGE_DIMENSIONS)[number]['ratio'])
                  }
                  className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm"
                >
                  {IMAGE_DIMENSIONS.map((d) => (
                    <option key={d.ratio} value={d.ratio}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Reference Image (Optional for Upload / Edit)</Label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-brand-lavender bg-brand-bg/60 px-4 py-3 text-xs font-semibold text-brand-purple hover:bg-brand-purple/5">
                <Upload className="h-4 w-4" />
                <span>Upload PNG, JPEG, or WebP (max 8 MB)</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleFileUpload} />
              </label>
              {referencePreview && (
                <div className="flex items-center gap-3 rounded-xl border border-border p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={referencePreview} alt="Reference upload" className="h-12 w-12 rounded-lg object-cover" />
                  <span className="flex-1 text-xs text-muted-foreground">Reference ready</span>
                  <Button size="sm" variant="ghost" onClick={() => setReferencePreview(null)}>
                    Remove
                  </Button>
                </div>
              )}
            </div>

            <div className="space-y-2 pt-1">
              <Button
                className="w-full"
                isLoading={submitting || isJobRunning}
                onClick={() => triggerGeneration('generate')}
              >
                <Sparkles className="h-4 w-4" />
                Generate Image (5 Credits)
              </Button>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={submitting || isJobRunning}
                  onClick={() => triggerGeneration('variations')}
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Variations
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={submitting || isJobRunning}
                  onClick={() => triggerGeneration('edit')}
                >
                  Edit With Prompt
                </Button>
              </div>
            </div>

            {activeJob && (
              <div className="rounded-xl border border-border bg-brand-bg p-3 text-xs">
                <div className="flex items-center justify-between font-bold">
                  <span>Job Status: {activeJob.status}</span>
                  {isJobRunning && <Loader2 className="h-4 w-4 animate-spin text-brand-purple" />}
                </div>
                {activeJob.errorMessage && (
                  <div className="mt-2 space-y-2 text-[#b92344]">
                    <p>{activeJob.errorMessage}</p>
                    <Button size="sm" variant="outline" onClick={() => triggerGeneration('generate')}>
                      Retry Generation
                    </Button>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* AI Studio Info Panel */}
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>AI Generation Workflow</CardTitle>
            <CardDescription>Queued background image generation with automatic credit protection</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              1. Enter your scene description, choose one of 10 curated visual styles, and select a LinkedIn-optimized
              aspect ratio.
            </p>
            <p>
              2. Optionally upload a PNG/JPEG/WebP reference image to generate prompt-guided edits.
            </p>
            <p>
              3. All completed AI visuals and Branded Posters appear in your Saved Visuals gallery below and sync to My
              Library.
            </p>
          </CardContent>
        </Card>
      </div>
        </TabsContent>
      </Tabs>

      {/* Shared Saved Visuals Gallery */}
      <Card>
        <CardHeader>
          <CardTitle>Saved Visuals ({images.length})</CardTitle>
          <CardDescription>Generated AI visuals and Branded Posters owned by your workspace</CardDescription>
        </CardHeader>
        <CardContent>
          {images.length === 0 ? (
            <EmptyState
              icon={ImageIcon}
              title="No saved visuals yet"
              description="Design a Branded Poster above or generate an AI visual to build your library."
            />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {images.map((img) => (
                <div key={img.id} className="overflow-hidden rounded-2xl border border-border bg-white">
                  <div className="aspect-square bg-brand-bg">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.storageUrl} alt={img.title} className="h-full w-full object-cover" />
                  </div>
                  <div className="space-y-2 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-bold text-brand-ink">{img.title}</p>
                      <Badge variant="purple">{img.aspectRatio}</Badge>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {img.style} · {img.width}×{img.height}
                    </p>
                    <div className="flex gap-2 pt-1">
                      <a href={img.storageUrl} download={`${img.title}.png`} className="flex-1">
                        <Button size="sm" variant="outline" className="w-full">
                          <Download className="h-3.5 w-3.5" /> Download
                        </Button>
                      </a>
                      <Button size="sm" variant="ghost" onClick={() => handleDelete(img.id)}>
                        <Trash2 className="h-4 w-4 text-brand-coral" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
