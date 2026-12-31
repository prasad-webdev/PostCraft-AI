'use client';

import * as React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Eye,
  FileDown,
  ImagePlus,
  Layers,
  Plus,
  Redo2,
  Save,
  Shapes,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { CarouselDto, CarouselElement, CarouselSlideDto, CarouselThemeConfig } from '@postcraft/shared';
import { useAuth } from '@/components/providers/auth-provider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input, Label, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { ApiClientError, apiRequest } from '@/lib/api';
import { exportCarouselAsPdf, exportSlideAsPng } from '@/lib/carousel-export';
import { CAROUSEL_TEMPLATES } from '@/lib/carousel-templates';

const FONT_OPTIONS = ['Plus Jakarta Sans', 'Outfit', 'Georgia', 'Courier New'];
const COLOR_SWATCHES = ['#7657E8', '#A78BFA', '#FF6B8A', '#FFB84D', '#29C7AC', '#24213A', '#FFFFFF', '#F8F7FC'];
const ICON_SYMBOLS: Record<NonNullable<CarouselElement['iconName']>, string> = {
  sparkles: '✦',
  shield: '🛡',
  code: '</>',
  rocket: '▲',
  check: '✓',
  layers: '❖',
};

function getContrastShapeColor(backgroundHex: string | undefined, primaryHex: string, accentHex: string): string {
  const bg = (backgroundHex || '#FFFFFF').toUpperCase();
  if (bg === '#FFFFFF' || bg === '#F8F7FC') {
    return primaryHex || '#7657E8';
  }
  if (bg === primaryHex.toUpperCase()) {
    return accentHex || '#FFB84D';
  }
  return '#FFFFFF';
}

function NumericInput({
  label,
  value,
  min = 0,
  max = 1350,
  onCommit,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = React.useState(String(Math.round(value)));
  const focusedRef = React.useRef(false);

  React.useEffect(() => {
    if (!focusedRef.current) {
      setDraft(String(Math.round(value)));
    }
  }, [value]);

  const clamp = (n: number) => Math.max(min, Math.min(max, Math.round(n)));

  return (
    <div className="space-y-1">
      <Label className="text-[11px] text-muted-foreground">{label}</Label>
      <Input
        type="number"
        min={min}
        max={max}
        className="h-9 px-2.5 text-sm"
        value={draft}
        onFocus={() => {
          focusedRef.current = true;
        }}
        onChange={(e) => {
          const raw = e.target.value;
          setDraft(raw);
          if (raw.trim() === '') return;
          const parsed = Number(raw);
          if (!Number.isNaN(parsed)) {
            onCommit(clamp(parsed));
          }
        }}
        onBlur={() => {
          focusedRef.current = false;
          const parsed = Number(draft);
          if (draft.trim() === '' || Number.isNaN(parsed)) {
            setDraft(String(Math.round(value)));
          } else {
            const clamped = clamp(parsed);
            setDraft(String(clamped));
            if (clamped !== Math.round(value)) {
              onCommit(clamped);
            }
          }
        }}
      />
    </div>
  );
}

function cloneSlides(slides: CarouselSlideDto[]): CarouselSlideDto[] {
  return JSON.parse(JSON.stringify(slides)) as CarouselSlideDto[];
}

export default function CarouselMakerPage() {
  const { refreshUser } = useAuth();
  const { toast } = useToast();

  const starter = CAROUSEL_TEMPLATES[0];
  const [carousels, setCarousels] = React.useState<CarouselDto[]>([]);
  const [activeCarouselId, setActiveCarouselId] = React.useState<string | null>(null);
  const [title, setTitle] = React.useState(starter.name);
  const [themeConfig, setThemeConfig] = React.useState<CarouselThemeConfig>(starter.theme);
  const [slides, setSlides] = React.useState<CarouselSlideDto[]>(cloneSlides(starter.slides));
  const [activeSlideIdx, setActiveSlideIdx] = React.useState(0);
  const [selectedElId, setSelectedElId] = React.useState<string | null>(null);

  // Undo/Redo stacks
  const [history, setHistory] = React.useState<CarouselSlideDto[][]>([]);
  const [redoStack, setRedoStack] = React.useState<CarouselSlideDto[][]>([]);

  const [zoom, setZoom] = React.useState(0.42);
  const [aiTopic, setAiTopic] = React.useState('');
  const [aiSlidesCount, setAiSlidesCount] = React.useState(5);
  const [generating, setGenerating] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [autosaveStatus, setAutosaveStatus] = React.useState<'idle' | 'saving' | 'saved'>('idle');
  const [previewOpen, setPreviewOpen] = React.useState(false);
  const [dragIdx, setDragIdx] = React.useState<number | null>(null);
  const elDragRef = React.useRef<{
    mode: 'move' | 'resize';
    elId: string;
    slideIdx: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    snapshot: CarouselSlideDto[];
    moved: boolean;
  } | null>(null);

  const loadCarousels = React.useCallback(async () => {
    try {
      const list = await apiRequest<CarouselDto[]>('/carousels');
      setCarousels(list);
    } catch {
      // Ignored gracefully
    }
  }, []);

  React.useEffect(() => {
    loadCarousels();
  }, [loadCarousels]);

  const commitSlides = React.useCallback(
    (nextSlides: CarouselSlideDto[]) => {
      setHistory((h) => [...h.slice(-19), cloneSlides(slides)]);
      setRedoStack([]);
      setSlides(nextSlides.map((s, idx) => ({ ...s, slideIndex: idx })));
    },
    [slides],
  );

  // Debounced autosave when editing an already-persisted carousel
  React.useEffect(() => {
    if (!activeCarouselId) return;
    setAutosaveStatus('saving');
    const timer = setTimeout(async () => {
      try {
        await apiRequest(`/carousels/${activeCarouselId}`, {
          method: 'PATCH',
          body: JSON.stringify({ title, themeConfig, slides }),
        });
        setAutosaveStatus('saved');
      } catch {
        setAutosaveStatus('idle');
      }
    }, 1800);
    return () => clearTimeout(timer);
  }, [activeCarouselId, title, themeConfig, slides]);

  const activeSlide = slides[activeSlideIdx] ?? slides[0];
  const selectedElement = activeSlide?.elements.find((el) => el.id === selectedElId) ?? null;

  const handleUndo = React.useCallback(() => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setRedoStack((r) => [...r, cloneSlides(slides)]);
    setHistory((h) => h.slice(0, -1));
    setSlides(prev);
  }, [history, slides]);

  const handleRedo = React.useCallback(() => {
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    setHistory((h) => [...h, cloneSlides(slides)]);
    setRedoStack((r) => r.slice(0, -1));
    setSlides(next);
  }, [redoStack, slides]);

  const updateActiveSlide = React.useCallback(
    (updater: (slide: CarouselSlideDto) => CarouselSlideDto) => {
      const next = slides.map((s, idx) => (idx === activeSlideIdx ? updater(s) : s));
      commitSlides(next);
    },
    [slides, activeSlideIdx, commitSlides],
  );

  const updateSelectedElement = (patch: Partial<CarouselElement>) => {
    if (!selectedElId) return;
    updateActiveSlide((slide) => ({
      ...slide,
      elements: slide.elements.map((el) => (el.id === selectedElId ? { ...el, ...patch } : el)),
    }));
  };

  const addElement = (type: CarouselElement['type'], shapeKind: 'rect' | 'circle' | 'pill' = 'rect') => {
    const id = `el-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const stagger = ((activeSlide?.elements.length ?? 0) % 5) * 32;
    let newEl: CarouselElement;
    if (type === 'text') {
      newEl = {
        id,
        type: 'text',
        x: 100 + stagger,
        y: 380 + stagger,
        width: 820,
        height: 160,
        text: 'Double-click or edit text on the right',
        fontSize: 40,
        fontFamily: themeConfig.fontFamily,
        fontWeight: 'bold',
        color: activeSlide?.backgroundColor === '#7657E8' || activeSlide?.backgroundColor === '#24213A' ? '#FFFFFF' : '#24213A',
        align: 'left',
      };
    } else if (type === 'shape') {
      const contrastFill = getContrastShapeColor(
        activeSlide?.backgroundColor,
        themeConfig.primaryColor,
        themeConfig.accentColor,
      );
      newEl = {
        id,
        type: 'shape',
        shapeKind,
        x: 140 + stagger,
        y: 740 + stagger,
        width: shapeKind === 'circle' ? 240 : 360,
        height: shapeKind === 'circle' ? 240 : shapeKind === 'pill' ? 96 : 180,
        fillColor: contrastFill,
        opacity: 0.9,
      };
    } else if (type === 'icon') {
      const contrastIcon = getContrastShapeColor(
        activeSlide?.backgroundColor,
        themeConfig.primaryColor,
        themeConfig.accentColor,
      );
      newEl = {
        id,
        type: 'icon',
        iconName: 'sparkles',
        x: 80 + stagger,
        y: 980,
        width: 110,
        height: 110,
        fillColor: contrastIcon,
        color: contrastIcon,
      };
    } else {
      newEl = {
        id,
        type: 'image',
        x: 140,
        y: 300,
        width: 800,
        height: 500,
        imageUrl: '',
      };
    }

    updateActiveSlide((slide) => ({
      ...slide,
      elements: [...slide.elements, newEl],
    }));
    setSelectedElId(id);
  };

  const reorderSelectedElement = (direction: 'front' | 'back') => {
    if (!selectedElId || !activeSlide) return;
    const idx = activeSlide.elements.findIndex((el) => el.id === selectedElId);
    if (idx === -1) return;
    updateActiveSlide((slide) => {
      const next = [...slide.elements];
      const [item] = next.splice(idx, 1);
      if (direction === 'front') next.push(item);
      else next.unshift(item);
      return { ...slide, elements: next };
    });
  };

  const handleDeleteElement = React.useCallback(() => {
    if (!selectedElId) return;
    updateActiveSlide((slide) => ({
      ...slide,
      elements: slide.elements.filter((el) => el.id !== selectedElId),
    }));
    setSelectedElId(null);
  }, [selectedElId, updateActiveSlide]);

  React.useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const drag = elDragRef.current;
      if (!drag) return;
      const dx = Math.round((e.clientX - drag.startX) / zoom);
      const dy = Math.round((e.clientY - drag.startY) / zoom);
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        drag.moved = true;
      }
      setSlides((prev) =>
        prev.map((slide, sIdx) => {
          if (sIdx !== drag.slideIdx) return slide;
          return {
            ...slide,
            elements: slide.elements.map((el) => {
              if (el.id !== drag.elId) return el;
              if (drag.mode === 'resize') {
                const maxW = Math.max(24, 1080 - el.x);
                const maxH = Math.max(24, 1350 - el.y);
                return {
                  ...el,
                  width: Math.max(24, Math.min(maxW, drag.origW + dx)),
                  height: Math.max(24, Math.min(maxH, drag.origH + dy)),
                };
              }
              const maxX = Math.max(0, 1080 - Math.min(el.width, 1080));
              const maxY = Math.max(0, 1350 - Math.min(el.height, 1350));
              return {
                ...el,
                x: Math.max(0, Math.min(maxX, drag.origX + dx)),
                y: Math.max(0, Math.min(maxY, drag.origY + dy)),
              };
            }),
          };
        }),
      );
    };

    const onPointerUp = () => {
      const drag = elDragRef.current;
      if (!drag) return;
      elDragRef.current = null;
      if (drag.moved) {
        setHistory((h) => [...h.slice(-19), drag.snapshot]);
        setRedoStack([]);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [zoom]);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        target?.isContentEditable
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedElId) {
        e.preventDefault();
        handleDeleteElement();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleDeleteElement, selectedElId]);

  const handleAddSlide = () => {
    const newSlide: CarouselSlideDto = {
      slideIndex: slides.length,
      layoutType: 'CONTENT',
      backgroundColor: '#FFFFFF',
      elements: [
        {
          id: `el-head-${Date.now()}`,
          type: 'text',
          x: 80,
          y: 260,
          width: 920,
          height: 200,
          text: `Slide ${slides.length + 1} Headline`,
          fontSize: 52,
          fontFamily: themeConfig.fontFamily,
          fontWeight: 'bold',
          color: '#24213A',
          align: 'left',
        },
        {
          id: `el-body-${Date.now()}`,
          type: 'text',
          x: 80,
          y: 500,
          width: 920,
          height: 360,
          text: 'Add key insights, steps, or examples here.',
          fontSize: 34,
          fontFamily: themeConfig.fontFamily,
          fontWeight: 'normal',
          color: '#4A4668',
          align: 'left',
        },
      ],
    };
    commitSlides([...slides, newSlide]);
    setActiveSlideIdx(slides.length);
  };

  const handleDuplicateSlide = (idx: number) => {
    const copy = cloneSlides([slides[idx]])[0];
    copy.elements = copy.elements.map((el) => ({ ...el, id: `${el.id}-copy-${Date.now()}` }));
    const next = [...slides.slice(0, idx + 1), copy, ...slides.slice(idx + 1)];
    commitSlides(next);
    setActiveSlideIdx(idx + 1);
  };

  const handleDeleteSlide = (idx: number) => {
    if (slides.length <= 1) {
      toast({ variant: 'error', title: 'At least 1 slide is required' });
      return;
    }
    const next = slides.filter((_, i) => i !== idx);
    commitSlides(next);
    setActiveSlideIdx(Math.max(0, Math.min(activeSlideIdx, next.length - 1)));
  };

  const moveSlide = (from: number, to: number) => {
    if (to < 0 || to >= slides.length || from === to) return;
    const next = [...slides];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    commitSlides(next);
    setActiveSlideIdx(to);
  };

  const handleGenerateAiCarousel = async () => {
    if (aiTopic.trim().length < 3) {
      toast({ variant: 'error', title: 'Topic required', description: 'Enter a topic to generate slides.' });
      return;
    }
    setGenerating(true);
    try {
      const res = await apiRequest<{ carousel: CarouselDto; creditsRemaining: number }>(
        '/carousels/generate',
        {
          method: 'POST',
          body: JSON.stringify({ topic: aiTopic, slideCount: aiSlidesCount }),
        },
      );
      setActiveCarouselId(res.carousel.id);
      setTitle(res.carousel.title);
      setThemeConfig(res.carousel.themeConfig);
      setSlides(res.carousel.slides);
      setActiveSlideIdx(0);
      setHistory([]);
      setRedoStack([]);
      await Promise.all([loadCarousels(), refreshUser()]);
      toast({
        variant: 'success',
        title: `Generated ${res.carousel.slides.length} editable slides`,
        description: `Credits remaining: ${res.creditsRemaining}`,
      });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'AI Carousel unavailable',
        description: err instanceof ApiClientError ? err.message : 'Unable to generate carousel.',
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const saved = activeCarouselId
        ? await apiRequest<CarouselDto>(`/carousels/${activeCarouselId}`, {
            method: 'PATCH',
            body: JSON.stringify({ title, themeConfig, slides }),
          })
        : await apiRequest<CarouselDto>('/carousels', {
            method: 'POST',
            body: JSON.stringify({ title, themeConfig, aspectRatio: '4:5', slides }),
          });
      setActiveCarouselId(saved.id);
      setAutosaveStatus('saved');
      await loadCarousels();
      toast({ variant: 'success', title: 'Carousel saved to PostgreSQL' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Save failed',
        description: err instanceof ApiClientError ? err.message : 'Could not save carousel.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExportPng = async () => {
    if (!activeSlide) return;
    await exportSlideAsPng(
      activeSlide,
      `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-slide-${activeSlideIdx + 1}`,
    );
    toast({ variant: 'success', title: `Exported Slide ${activeSlideIdx + 1} PNG (1080×1350)` });
  };

  const handleExportPdf = async () => {
    await exportCarouselAsPdf(
      slides,
      `${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-carousel`,
    );
    toast({ variant: 'success', title: `Exported ${slides.length}-page PDF carousel` });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Header & Top Actions */}
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="yellow">Carousel Maker</Badge>
            {autosaveStatus === 'saving' && <span className="text-xs text-muted-foreground">Autosaving...</span>}
            {autosaveStatus === 'saved' && <span className="text-xs font-semibold text-brand-mint">Autosaved</span>}
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-extrabold text-brand-ink">
            Structured LinkedIn Slide Studio
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={handleUndo}
            disabled={history.length === 0}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="h-4 w-4" /> Undo
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleRedo}
            disabled={redoStack.length === 0}
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="h-4 w-4" /> Redo
          </Button>
          <Button size="sm" variant="outline" onClick={() => setPreviewOpen(true)}>
            <Eye className="h-4 w-4" /> Preview
          </Button>
          <Button size="sm" variant="secondary" isLoading={saving} onClick={handleSave}>
            <Save className="h-4 w-4" /> Save
          </Button>
          <Button size="sm" variant="outline" onClick={handleExportPng}>
            <Download className="h-4 w-4" /> PNG
          </Button>
          <Button size="sm" onClick={handleExportPdf}>
            <FileDown className="h-4 w-4" /> Export PDF
          </Button>
        </div>
      </div>

      {/* AI Generator + Saved Decks Bar */}
      <Card>
        <CardContent className="flex flex-col gap-3 pt-5 lg:flex-row lg:items-end">
          <div className="flex-1 space-y-1">
            <Label htmlFor="ai-carousel-topic">Generate 5–10 Editable Slides From Topic (5 Credits)</Label>
            <Input
              id="ai-carousel-topic"
              placeholder="e.g. Zero-Trust Checklist for Junior Cloud Engineers"
              value={aiTopic}
              onChange={(e) => setAiTopic(e.target.value)}
            />
          </div>
          <div className="w-full space-y-1 sm:w-28">
            <Label htmlFor="slide-count">Slides</Label>
            <select
              id="slide-count"
              value={aiSlidesCount}
              onChange={(e) => setAiSlidesCount(Number(e.target.value))}
              className="h-11 w-full rounded-xl border border-input bg-white px-3 text-sm"
            >
              {[5, 6, 7, 8, 9, 10].map((n) => (
                <option key={n} value={n}>
                  {n} slides
                </option>
              ))}
            </select>
          </div>
          <Button isLoading={generating} onClick={handleGenerateAiCarousel}>
            <Sparkles className="h-4 w-4" /> Generate Deck
          </Button>

          {carousels.length > 0 && (
            <div className="w-full space-y-1 lg:w-56">
              <Label htmlFor="load-deck">Load Saved Deck</Label>
              <select
                id="load-deck"
                value={activeCarouselId || ''}
                onChange={(e) => {
                  const found = carousels.find((c) => c.id === e.target.value);
                  if (found) {
                    setActiveCarouselId(found.id);
                    setTitle(found.title);
                    setThemeConfig(found.themeConfig);
                    setSlides(found.slides);
                    setActiveSlideIdx(0);
                    setSelectedElId(null);
                    setHistory([]);
                    setRedoStack([]);
                  }
                }}
                className="h-11 w-full rounded-xl border border-input bg-white px-3 text-sm"
              >
                <option value="">Select saved carousel...</option>
                {carousels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Main 3-Column Canva-style Studio */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Slide Thumbnails */}
        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="flex items-center gap-2 text-sm">
              <Layers className="h-4 w-4 text-brand-purple" />
              Slides ({slides.length})
            </CardTitle>
            <Button size="sm" variant="secondary" onClick={handleAddSlide}>
              <Plus className="h-3.5 w-3.5" /> Add
            </Button>
          </CardHeader>
          <CardContent className="max-h-[540px] space-y-2.5 overflow-y-auto">
            {slides.map((slide, idx) => (
              <div
                key={idx}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null) moveSlide(dragIdx, idx);
                  setDragIdx(null);
                }}
                onClick={() => {
                  setActiveSlideIdx(idx);
                  setSelectedElId(null);
                }}
                className={`cursor-pointer rounded-xl border p-2.5 transition-all ${
                  idx === activeSlideIdx
                    ? 'border-2 border-brand-purple bg-brand-purple/5'
                    : 'border-border hover:border-brand-lavender'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold">
                  <span>Slide {idx + 1}</span>
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => moveSlide(idx, idx - 1)}
                      className="rounded p-0.5 hover:bg-muted"
                      aria-label="Move slide up"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveSlide(idx, idx + 1)}
                      className="rounded p-0.5 hover:bg-muted"
                      aria-label="Move slide down"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDuplicateSlide(idx)}
                      className="rounded p-0.5 hover:bg-muted"
                      aria-label="Duplicate slide"
                    >
                      <Copy className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteSlide(idx)}
                      className="rounded p-0.5 text-brand-coral hover:bg-muted"
                      aria-label="Delete slide"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
                <div
                  className="mt-2 truncate rounded-lg border border-border/60 px-2.5 py-2 text-[11px]"
                  style={{ backgroundColor: slide.backgroundColor }}
                >
                  {slide.elements.find((e) => e.type === 'text')?.text || 'Empty slide'}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Center: Interactive Slide Canvas */}
        <div className="space-y-3 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-white px-3 py-2">
            <div className="flex flex-wrap items-center gap-1">
              <Button size="sm" variant="ghost" onClick={() => addElement('text')}>
                <Type className="h-3.5 w-3.5" /> Text
              </Button>
              <Button size="sm" variant="ghost" onClick={() => addElement('shape', 'rect')} title="Insert Rectangle">
                <Shapes className="h-3.5 w-3.5" /> Shape
              </Button>
              <Button size="sm" variant="ghost" onClick={() => addElement('shape', 'circle')} title="Insert Circle">
                ● Circle
              </Button>
              <Button size="sm" variant="ghost" onClick={() => addElement('icon')}>
                <Sparkles className="h-3.5 w-3.5" /> Icon
              </Button>
              <Button size="sm" variant="ghost" onClick={() => addElement('image')}>
                <ImagePlus className="h-3.5 w-3.5" /> Image
              </Button>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              <button
                type="button"
                onClick={handleUndo}
                disabled={history.length === 0}
                title="Undo (Ctrl+Z)"
                aria-label="Undo"
                className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 hover:bg-muted disabled:opacity-40"
              >
                <Undo2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Undo</span>
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStack.length === 0}
                title="Redo (Ctrl+Y)"
                aria-label="Redo"
                className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 hover:bg-muted disabled:opacity-40"
              >
                <Redo2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Redo</span>
              </button>
              <span className="mx-0.5 h-4 w-px bg-border" />
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.28, Number((z - 0.05).toFixed(2))))}
                className="rounded p-1 hover:bg-muted"
                aria-label="Zoom out"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span>{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(0.65, Number((z + 0.05).toFixed(2))))}
                className="rounded p-1 hover:bg-muted"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-center overflow-auto rounded-2xl border border-border bg-[#eceaf7] p-4">
            {activeSlide && (
              <div
                className="relative shrink-0 overflow-hidden rounded-xl shadow-glow"
                style={{
                  width: 1080 * zoom,
                  height: 1350 * zoom,
                  backgroundColor: activeSlide.backgroundColor,
                }}
                onClick={() => setSelectedElId(null)}
              >
                {activeSlide.elements.map((el) => {
                  const isSelected = el.id === selectedElId;
                  return (
                    <div
                      key={el.id}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setSelectedElId(el.id);
                        elDragRef.current = {
                          mode: 'move',
                          elId: el.id,
                          slideIdx: activeSlideIdx,
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: el.x,
                          origY: el.y,
                          origW: el.width,
                          origH: el.height,
                          snapshot: cloneSlides(slides),
                          moved: false,
                        };
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedElId(el.id);
                      }}
                      className={`absolute cursor-move touch-none select-none ${
                        isSelected ? 'ring-2 ring-brand-coral ring-offset-1' : 'hover:ring-1 hover:ring-brand-purple/50'
                      }`}
                      style={{
                        left: el.x * zoom,
                        top: el.y * zoom,
                        width: el.width * zoom,
                        height: el.height * zoom,
                      }}
                    >
                      {el.type === 'shape' && (
                        <div
                          className="h-full w-full"
                          style={{
                            backgroundColor: el.fillColor || '#7657E8',
                            opacity: el.opacity ?? 1,
                            borderRadius:
                              el.shapeKind === 'circle'
                                ? '9999px'
                                : el.shapeKind === 'pill'
                                  ? '9999px'
                                  : `${20 * zoom}px`,
                          }}
                        />
                      )}
                      {el.type === 'text' && (
                        <div
                          className="h-full w-full whitespace-pre-wrap break-words"
                          style={{
                            fontSize: (el.fontSize || 34) * zoom,
                            fontFamily: el.fontFamily || themeConfig.fontFamily,
                            fontWeight: el.fontWeight === 'bold' ? 700 : 400,
                            color: el.color || '#24213A',
                            textAlign: el.align || 'left',
                            lineHeight: 1.35,
                          }}
                        >
                          {el.text}
                        </div>
                      )}
                      {el.type === 'icon' && (
                        <div
                          className="flex h-full w-full items-center justify-center rounded-xl font-bold"
                          style={{
                            backgroundColor: `${el.fillColor || '#7657E8'}24`,
                            color: el.color || '#7657E8',
                            fontSize: Math.max(12, el.height * 0.45 * zoom),
                          }}
                        >
                          {ICON_SYMBOLS[el.iconName || 'sparkles'] || '✦'}
                        </div>
                      )}
                      {el.type === 'image' && (
                        el.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={el.imageUrl} alt="Slide visual" className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center border border-dashed border-brand-purple text-xs text-brand-purple">
                            Set Image URL →
                          </div>
                        )
                      )}
                      {isSelected && (
                        <div
                          title="Drag to resize"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            elDragRef.current = {
                              mode: 'resize',
                              elId: el.id,
                              slideIdx: activeSlideIdx,
                              startX: e.clientX,
                              startY: e.clientY,
                              origX: el.x,
                              origY: el.y,
                              origW: el.width,
                              origH: el.height,
                              snapshot: cloneSlides(slides),
                              moved: false,
                            };
                          }}
                          className="absolute -bottom-1.5 -right-1.5 h-3.5 w-3.5 cursor-nwse-resize rounded-sm border-2 border-white bg-brand-coral shadow"
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Properties Inspector */}
        <Card className="lg:col-span-4">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm">Deck &amp; Element Inspector</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="deck-title">Carousel Title</Label>
              <Input id="deck-title" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>

            {activeSlide && (
              <div className="space-y-2 border-t border-border pt-3">
                <Label>Slide Background</Label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateActiveSlide((s) => ({ ...s, backgroundColor: hex }))}
                      className={`h-6 w-6 rounded-full border ${
                        activeSlide.backgroundColor === hex ? 'ring-2 ring-brand-purple ring-offset-1' : ''
                      }`}
                      style={{ backgroundColor: hex }}
                      aria-label={`Set slide background ${hex}`}
                    />
                  ))}
                  <input
                    type="color"
                    value={activeSlide.backgroundColor}
                    onChange={(e) => updateActiveSlide((s) => ({ ...s, backgroundColor: e.target.value }))}
                    className="h-7 w-9 cursor-pointer rounded border border-border"
                    aria-label="Custom background color"
                  />
                </div>
              </div>
            )}

            {selectedElement ? (
              <div className="space-y-3 border-t border-border pt-3">
                <div className="flex items-center justify-between">
                  <Badge variant="purple">{selectedElement.type.toUpperCase()} ELEMENT</Badge>
                  <Button size="sm" variant="ghost" onClick={handleDeleteElement}>
                    <Trash2 className="h-3.5 w-3.5 text-brand-coral" /> Remove
                  </Button>
                </div>

                {selectedElement.type === 'text' && (
                  <>
                    <div className="space-y-1">
                      <Label>Text Content</Label>
                      <Textarea
                        className="min-h-[84px]"
                        value={selectedElement.text || ''}
                        onChange={(e) => updateSelectedElement({ text: e.target.value })}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label>Font</Label>
                        <select
                          value={selectedElement.fontFamily || themeConfig.fontFamily}
                          onChange={(e) => updateSelectedElement({ fontFamily: e.target.value })}
                          className="h-9 w-full rounded-lg border border-input bg-white px-2 text-xs"
                        >
                          {FONT_OPTIONS.map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1">
                        <NumericInput
                          key={`${selectedElement.id}-fontSize`}
                          label="Size (px)"
                          value={selectedElement.fontSize || 34}
                          min={12}
                          max={160}
                          onCommit={(val) => updateSelectedElement({ fontSize: val })}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          variant={selectedElement.fontWeight === 'bold' ? 'default' : 'outline'}
                          onClick={() =>
                            updateSelectedElement({
                              fontWeight: selectedElement.fontWeight === 'bold' ? 'normal' : 'bold',
                            })
                          }
                        >
                          Bold
                        </Button>
                        {(['left', 'center', 'right'] as const).map((al) => (
                          <Button
                            key={al}
                            size="sm"
                            variant={selectedElement.align === al ? 'secondary' : 'outline'}
                            onClick={() => updateSelectedElement({ align: al })}
                          >
                            {al[0].toUpperCase()}
                          </Button>
                        ))}
                      </div>
                      <input
                        type="color"
                        value={selectedElement.color || '#24213A'}
                        onChange={(e) => updateSelectedElement({ color: e.target.value })}
                        className="h-8 w-10 cursor-pointer rounded border border-border"
                        aria-label="Text color"
                      />
                    </div>
                  </>
                )}

                {selectedElement.type === 'shape' && (
                  <div className="space-y-3">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label>Shape Kind</Label>
                        <select
                          value={selectedElement.shapeKind || 'rect'}
                          onChange={(e) =>
                            updateSelectedElement({ shapeKind: e.target.value as 'rect' | 'circle' | 'pill' })
                          }
                          className="h-9 w-full rounded-lg border border-input bg-white px-2 text-xs"
                        >
                          <option value="rect">Rectangle</option>
                          <option value="pill">Pill</option>
                          <option value="circle">Circle</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <Label>Fill Color</Label>
                        <input
                          type="color"
                          value={selectedElement.fillColor || '#7657E8'}
                          onChange={(e) => updateSelectedElement({ fillColor: e.target.value })}
                          className="h-9 w-full cursor-pointer rounded border border-border"
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {COLOR_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateSelectedElement({ fillColor: hex })}
                          className={`h-5 w-5 rounded-full border ${
                            selectedElement.fillColor === hex ? 'ring-2 ring-brand-purple ring-offset-1' : ''
                          }`}
                          style={{ backgroundColor: hex }}
                          aria-label={`Set shape color ${hex}`}
                        />
                      ))}
                    </div>
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <Label>Opacity</Label>
                        <span className="font-mono text-muted-foreground">
                          {Math.round((selectedElement.opacity ?? 1) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={100}
                        step={5}
                        value={Math.round((selectedElement.opacity ?? 1) * 100)}
                        onChange={(e) => updateSelectedElement({ opacity: Number(e.target.value) / 100 })}
                        className="w-full accent-brand-purple"
                      />
                    </div>
                  </div>
                )}

                {selectedElement.type === 'icon' && (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label>Icon Symbol</Label>
                      <select
                        value={selectedElement.iconName || 'sparkles'}
                        onChange={(e) =>
                          updateSelectedElement({
                            iconName: e.target.value as NonNullable<CarouselElement['iconName']>,
                          })
                        }
                        className="h-9 w-full rounded-lg border border-input bg-white px-2 text-xs"
                      >
                        <option value="sparkles">✦ Sparkles</option>
                        <option value="shield">🛡 Shield</option>
                        <option value="code">&lt;/&gt; Code</option>
                        <option value="rocket">▲ Rocket</option>
                        <option value="check">✓ Check</option>
                        <option value="layers">❖ Layers</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>Icon Color</Label>
                      <input
                        type="color"
                        value={selectedElement.color || '#7657E8'}
                        onChange={(e) =>
                          updateSelectedElement({ color: e.target.value, fillColor: e.target.value })
                        }
                        className="h-9 w-full cursor-pointer rounded border border-border"
                      />
                    </div>
                  </div>
                )}

                {selectedElement.type === 'image' && (
                  <div className="space-y-1">
                    <Label>Image URL</Label>
                    <Input
                      placeholder="https://... or /api/v1/upload/files/..."
                      value={selectedElement.imageUrl || ''}
                      onChange={(e) => updateSelectedElement({ imageUrl: e.target.value })}
                    />
                  </div>
                )}

                <div className="flex items-center gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => reorderSelectedElement('front')}
                  >
                    Bring Front
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => reorderSelectedElement('back')}
                  >
                    Send Back
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <NumericInput
                    key={`${selectedElement.id}-x`}
                    label="X (px)"
                    value={selectedElement.x}
                    min={0}
                    max={1056}
                    onCommit={(val) => updateSelectedElement({ x: val })}
                  />
                  <NumericInput
                    key={`${selectedElement.id}-y`}
                    label="Y (px)"
                    value={selectedElement.y}
                    min={0}
                    max={1326}
                    onCommit={(val) => updateSelectedElement({ y: val })}
                  />
                  <NumericInput
                    key={`${selectedElement.id}-w`}
                    label="Width (px)"
                    value={selectedElement.width}
                    min={24}
                    max={1080}
                    onCommit={(val) => updateSelectedElement({ width: val })}
                  />
                  <NumericInput
                    key={`${selectedElement.id}-h`}
                    label="Height (px)"
                    value={selectedElement.height}
                    min={24}
                    max={1350}
                    onCommit={(val) => updateSelectedElement({ height: val })}
                  />
                </div>
              </div>
            ) : (
              <p className="border-t border-border pt-4 text-xs text-muted-foreground">
                Click any text, shape, icon, or image on the slide canvas to edit its properties.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Preview Deck Modal */}
      <Dialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={`${title} — Slide Preview`}
        description="Swipe through slides before exporting to PDF or PNG"
        className="max-w-3xl"
      >
        <div className="grid max-h-[65vh] gap-4 overflow-y-auto sm:grid-cols-2">
          {slides.map((s, i) => (
            <div
              key={i}
              className="rounded-xl border border-border p-4 shadow-sm"
              style={{ backgroundColor: s.backgroundColor }}
            >
              <span className="text-[10px] font-bold uppercase opacity-70">Slide {i + 1}</span>
              <div className="mt-2 space-y-2">
                {s.elements
                  .filter((e) => e.type === 'text')
                  .map((e) => (
                    <p key={e.id} className="text-xs font-medium" style={{ color: e.color || '#24213A' }}>
                      {e.text}
                    </p>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </Dialog>
    </div>
  );
}
