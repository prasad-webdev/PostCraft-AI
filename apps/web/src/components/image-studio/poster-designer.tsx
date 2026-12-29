'use client';

import * as React from 'react';
import { Download, Palette, Save, Sparkles } from 'lucide-react';
import { IMAGE_DIMENSIONS } from '@postcraft/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Label, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { ApiClientError, apiRequest } from '@/lib/api';

type PosterThemeKey = 'violet-mesh' | 'mint-slate' | 'coral-sunset' | 'midnight-pro' | 'clean-editorial';

interface PosterTheme {
  key: PosterThemeKey;
  label: string;
  bgStart: string;
  bgEnd: string;
  accent: string;
  textColor: string;
  mutedColor: string;
  badgeBg: string;
  badgeText: string;
  dark: boolean;
}

const POSTER_THEMES: PosterTheme[] = [
  {
    key: 'violet-mesh',
    label: 'PostCraft Violet',
    bgStart: '#24213A',
    bgEnd: '#4A34A8',
    accent: '#A78BFA',
    textColor: '#FFFFFF',
    mutedColor: '#D6CEFF',
    badgeBg: 'rgba(167, 139, 250, 0.22)',
    badgeText: '#F4F1FF',
    dark: true,
  },
  {
    key: 'mint-slate',
    label: 'Mint & Slate',
    bgStart: '#132A2E',
    bgEnd: '#1E4E52',
    accent: '#29C7AC',
    textColor: '#FFFFFF',
    mutedColor: '#B8EFE5',
    badgeBg: 'rgba(41, 199, 172, 0.2)',
    badgeText: '#B8EFE5',
    dark: true,
  },
  {
    key: 'coral-sunset',
    label: 'Coral Gradient',
    bgStart: '#7657E8',
    bgEnd: '#FF6B8A',
    accent: '#FFB84D',
    textColor: '#FFFFFF',
    mutedColor: '#FFE8EE',
    badgeBg: 'rgba(255, 255, 255, 0.2)',
    badgeText: '#FFFFFF',
    dark: true,
  },
  {
    key: 'midnight-pro',
    label: 'Executive Dark',
    bgStart: '#0F172A',
    bgEnd: '#1E293B',
    accent: '#FFB84D',
    textColor: '#F8FAFC',
    mutedColor: '#CBD5E1',
    badgeBg: 'rgba(255, 184, 77, 0.18)',
    badgeText: '#FFD99B',
    dark: true,
  },
  {
    key: 'clean-editorial',
    label: 'Clean Editorial',
    bgStart: '#FFFFFF',
    bgEnd: '#F4F1FE',
    accent: '#7657E8',
    textColor: '#24213A',
    mutedColor: '#5B5675',
    badgeBg: 'rgba(118, 87, 232, 0.12)',
    badgeText: '#5F3FD4',
    dark: false,
  },
];

function wrapCanvasLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = words[0];

    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
        if (lines.length >= maxLines) break;
      }
    }
    if (lines.length < maxLines) {
      lines.push(current);
    }
    if (lines.length >= maxLines) break;
  }

  return lines.slice(0, maxLines);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function PosterDesigner({ onSaved }: { onSaved: () => Promise<void> | void }) {
  const { toast } = useToast();
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);

  const [title, setTitle] = React.useState('Engineering Leadership Visual');
  const [badgeText, setBadgeText] = React.useState('PLAYBOOK · SYSTEM DESIGN');
  const [headline, setHeadline] = React.useState(
    '5 Architecture Decisions That Cut Our API Latency by 62%',
  );
  const [subtext, setSubtext] = React.useState(
    'A practical breakdown of caching, connection pooling, and async queues in production.',
  );
  const [authorLabel, setAuthorLabel] = React.useState('PostCraft AI · LinkedIn Insights');
  const [aspectRatio, setAspectRatio] = React.useState<(typeof IMAGE_DIMENSIONS)[number]['ratio']>('1:1');
  const [themeKey, setThemeKey] = React.useState<PosterThemeKey>('violet-mesh');
  const [customAccent, setCustomAccent] = React.useState('#7657E8');
  const [useBrandAccent, setUseBrandAccent] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    apiRequest<{ brandName?: string; primaryColor?: string }>('/brand-studio')
      .then((brand) => {
        if (!active || !brand) return;
        if (brand.brandName) {
          setAuthorLabel(brand.brandName);
        }
        if (brand.primaryColor && /^#[0-9A-Fa-f]{6}$/.test(brand.primaryColor)) {
          setCustomAccent(brand.primaryColor);
        }
      })
      .catch(() => {
        // Optional enhancement; keep defaults if Brand Studio is not configured
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedDims = React.useMemo(
    () => IMAGE_DIMENSIONS.find((d) => d.ratio === aspectRatio) ?? IMAGE_DIMENSIONS[0],
    [aspectRatio],
  );

  const activeTheme = React.useMemo(() => {
    const base = POSTER_THEMES.find((t) => t.key === themeKey) ?? POSTER_THEMES[0];
    return useBrandAccent ? { ...base, accent: customAccent } : base;
  }, [themeKey, useBrandAccent, customAccent]);

  const renderPosterToCanvas = React.useCallback(
    (targetCanvas: HTMLCanvasElement, width: number, height: number) => {
      targetCanvas.width = width;
      targetCanvas.height = height;
      const ctx = targetCanvas.getContext('2d');
      if (!ctx) return;

      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, activeTheme.bgStart);
      grad.addColorStop(1, activeTheme.bgEnd);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // Subtle decorative ambient circles
      ctx.save();
      ctx.globalAlpha = activeTheme.dark ? 0.16 : 0.12;
      ctx.fillStyle = activeTheme.accent;
      ctx.beginPath();
      ctx.arc(width * 0.88, height * 0.14, Math.min(width, height) * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(width * 0.12, height * 0.88, Math.min(width, height) * 0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Subtle border frame
      const pad = Math.round(Math.min(width, height) * 0.08);
      ctx.strokeStyle = activeTheme.dark ? 'rgba(255,255,255,0.14)' : 'rgba(36,33,58,0.1)';
      ctx.lineWidth = 2;
      drawRoundedRect(ctx, pad * 0.5, pad * 0.5, width - pad, height - pad, 28);
      ctx.stroke();

      const contentX = pad;
      const contentWidth = width - pad * 2;
      const isCompactHeight = height < 700;

      // Top category pill
      let cursorY = pad + (isCompactHeight ? 8 : 24);
      const pillText = (badgeText.trim() || 'LINKEDIN INSIGHTS').toUpperCase();
      const pillFontSize = isCompactHeight ? 20 : 24;
      ctx.font = `700 ${pillFontSize}px Inter, system-ui, sans-serif`;
      const pillWidth = Math.min(contentWidth, ctx.measureText(pillText).width + 44);
      const pillHeight = isCompactHeight ? 42 : 48;

      ctx.fillStyle = activeTheme.badgeBg;
      drawRoundedRect(ctx, contentX, cursorY, pillWidth, pillHeight, pillHeight / 2);
      ctx.fill();

      ctx.fillStyle = activeTheme.badgeText;
      ctx.textBaseline = 'middle';
      ctx.fillText(pillText, contentX + 22, cursorY + pillHeight / 2 + 1, contentWidth - 44);

      // Accent rule
      cursorY += pillHeight + (isCompactHeight ? 24 : 42);
      ctx.fillStyle = activeTheme.accent;
      drawRoundedRect(ctx, contentX, cursorY, 84, 7, 4);
      ctx.fill();

      // Headline
      cursorY += isCompactHeight ? 28 : 42;
      const headlineSize = isCompactHeight ? 54 : width >= 1080 && height >= 1600 ? 74 : 66;
      const headlineLineHeight = Math.round(headlineSize * 1.18);
      ctx.font = `800 ${headlineSize}px Inter, system-ui, sans-serif`;
      ctx.fillStyle = activeTheme.textColor;
      ctx.textBaseline = 'top';
      const headlineLines = wrapCanvasLines(
        ctx,
        headline.trim() || 'Your LinkedIn Poster Headline',
        contentWidth,
        isCompactHeight ? 3 : 5,
      );

      for (const line of headlineLines) {
        ctx.fillText(line, contentX, cursorY, contentWidth);
        cursorY += headlineLineHeight;
      }

      // Subtext
      if (subtext.trim()) {
        cursorY += isCompactHeight ? 18 : 28;
        const subSize = isCompactHeight ? 26 : 32;
        const subLineHeight = Math.round(subSize * 1.38);
        ctx.font = `500 ${subSize}px Inter, system-ui, sans-serif`;
        ctx.fillStyle = activeTheme.mutedColor;
        const subLines = wrapCanvasLines(ctx, subtext.trim(), contentWidth, isCompactHeight ? 2 : 4);
        for (const line of subLines) {
          ctx.fillText(line, contentX, cursorY, contentWidth);
          cursorY += subLineHeight;
        }
      }

      // Footer bar
      const footerY = height - pad - 36;
      ctx.strokeStyle = activeTheme.dark ? 'rgba(255,255,255,0.16)' : 'rgba(36,33,58,0.12)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(contentX, footerY - 22);
      ctx.lineTo(width - contentX, footerY - 22);
      ctx.stroke();

      ctx.fillStyle = activeTheme.accent;
      ctx.beginPath();
      ctx.arc(contentX + 12, footerY + 10, 10, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = activeTheme.textColor;
      ctx.font = '700 26px Inter, system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(authorLabel.trim() || 'PostCraft AI', contentX + 36, footerY + 11, contentWidth * 0.65);

      ctx.fillStyle = activeTheme.mutedColor;
      ctx.font = '600 22px Inter, system-ui, sans-serif';
      const rightLabel = `${width}×${height}`;
      const rightWidth = ctx.measureText(rightLabel).width;
      ctx.fillText(rightLabel, width - contentX - rightWidth, footerY + 11);
    },
    [activeTheme, badgeText, headline, subtext, authorLabel],
  );

  React.useEffect(() => {
    if (!canvasRef.current) return;
    renderPosterToCanvas(canvasRef.current, selectedDims.width, selectedDims.height);
  }, [renderPosterToCanvas, selectedDims]);

  const generateDataUrl = () => {
    const offscreen = document.createElement('canvas');
    renderPosterToCanvas(offscreen, selectedDims.width, selectedDims.height);
    return offscreen.toDataURL('image/png');
  };

  const handleDownload = () => {
    const dataUrl = generateDataUrl();
    const link = document.createElement('a');
    link.href = dataUrl;
    link.download = `${(title || 'postcraft-poster').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    link.click();
    toast({ variant: 'success', title: 'Poster PNG downloaded' });
  };

  const handleSaveToLibrary = async () => {
    if (headline.trim().length < 2) {
      toast({ variant: 'error', title: 'Headline required', description: 'Add a poster headline first.' });
      return;
    }
    setSaving(true);
    try {
      const dataUrl = generateDataUrl();
      await apiRequest('/image-studio/poster', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim() || headline.trim().slice(0, 60),
          headline: headline.trim(),
          aspectRatio,
          style: activeTheme.label,
          dataUrl,
        }),
      });
      await onSaved();
      toast({
        variant: 'success',
        title: 'Branded poster saved to Library!',
        description: '0 credits used.',
      });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Save failed',
        description: err instanceof ApiClientError ? err.message : 'Unable to save poster.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <Card className="lg:col-span-5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Palette className="h-4 w-4 text-brand-purple" />
            Branded Poster Designer
          </CardTitle>
          <CardDescription>
            Instant LinkedIn quote cards &amp; announcement banners — 0 credits, no external AI key required.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="poster-title">Library Title</Label>
            <Input
              id="poster-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Q1 Product Milestone Card"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="poster-badge">Top Tag / Kicker</Label>
              <Input
                id="poster-badge"
                value={badgeText}
                onChange={(e) => setBadgeText(e.target.value)}
                placeholder="PLAYBOOK"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="poster-size">Dimensions</Label>
              <select
                id="poster-size"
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

          <div className="space-y-1.5">
            <Label htmlFor="poster-headline">Main Headline *</Label>
            <Textarea
              id="poster-headline"
              className="min-h-[82px]"
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="Write a crisp, scannable headline..."
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="poster-subtext">Supporting Takeaway (Optional)</Label>
            <Textarea
              id="poster-subtext"
              className="min-h-[70px]"
              value={subtext}
              onChange={(e) => setSubtext(e.target.value)}
              placeholder="Add 1–2 concise lines of context..."
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="poster-author">Brand / Author Footer</Label>
            <Input
              id="poster-author"
              value={authorLabel}
              onChange={(e) => setAuthorLabel(e.target.value)}
              placeholder="Your Name or Brand"
            />
          </div>

          <div className="space-y-2">
            <Label>Color Theme</Label>
            <div className="grid grid-cols-5 gap-2">
              {POSTER_THEMES.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  title={t.label}
                  onClick={() => {
                    setThemeKey(t.key);
                    setUseBrandAccent(false);
                  }}
                  className={`flex h-9 items-center justify-center rounded-xl border transition-all ${
                    themeKey === t.key ? 'ring-2 ring-brand-purple ring-offset-2' : 'border-border'
                  }`}
                  style={{ background: `linear-gradient(135deg, ${t.bgStart}, ${t.bgEnd})` }}
                >
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: t.accent }} />
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 pt-1 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={useBrandAccent}
                onChange={(e) => setUseBrandAccent(e.target.checked)}
                className="rounded border-input accent-brand-purple"
              />
              <span>Override accent color:</span>
              <input
                type="color"
                value={customAccent}
                onChange={(e) => {
                  setCustomAccent(e.target.value);
                  setUseBrandAccent(true);
                }}
                className="h-5 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <Button type="button" variant="outline" onClick={handleDownload}>
              <Download className="h-4 w-4" /> Download PNG
            </Button>
            <Button type="button" isLoading={saving} onClick={handleSaveToLibrary}>
              <Save className="h-4 w-4" /> Save (Free)
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card className="lg:col-span-7">
        <CardHeader>
          <CardTitle className="flex items-center justify-between text-base">
            <span className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-brand-mint" />
              Live {selectedDims.width}×{selectedDims.height} Preview
            </span>
            <span className="text-xs font-medium text-muted-foreground">{activeTheme.label}</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center rounded-b-2xl bg-brand-bg/60 p-6">
          <canvas
            ref={canvasRef}
            className="max-h-[520px] max-w-full rounded-2xl border border-border shadow-md"
            style={{ width: 'auto', height: 'auto' }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
