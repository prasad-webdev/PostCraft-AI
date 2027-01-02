'use client';

import * as React from 'react';
import { Bell, CalendarDays, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog } from '@/components/ui/dialog';
import { Input, Label, Textarea } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { apiRequest } from '@/lib/api';
import { PublishLinkedInButton } from '@/components/linkedin/publish-linkedin-button';

interface LinkedPostData {
  id: string;
  title: string;
  hook?: string | null;
  content?: string;
  keyTakeaway?: string | null;
  cta?: string | null;
  hashtags?: string[];
}

interface CalendarEntry {
  id: string;
  title: string;
  notes: string | null;
  category: string;
  scheduledFor: string;
  status: 'DRAFT' | 'SCHEDULED' | 'PUBLISHED' | 'CANCELLED';
  reminderAt: string | null;
  postId?: string | null;
  post?: LinkedPostData | null;
}

type SavedPostOption = LinkedPostData;

function assemblePostText(post?: LinkedPostData | null): string {
  if (!post) return '';
  const tags = post.hashtags?.length
    ? post.hashtags.map((h) => (h.startsWith('#') ? h : `#${h}`)).join(' ')
    : '';
  return [post.hook, post.content, post.keyTakeaway, post.cta, tags]
    .filter((v): v is string => Boolean(v && v.trim()))
    .join('\n\n');
}

export default function PlannerPage() {
  const { toast } = useToast();
  const [entries, setEntries] = React.useState<CalendarEntry[]>([]);
  const [savedPosts, setSavedPosts] = React.useState<SavedPostOption[]>([]);
  const [viewMode, setViewMode] = React.useState<'month' | 'week'>('month');
  const [cursorDate, setCursorDate] = React.useState(() => new Date());
  const [dragEntryId, setDragEntryId] = React.useState<string | null>(null);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingEntry, setEditingEntry] = React.useState<CalendarEntry | null>(null);
  const [title, setTitle] = React.useState('');
  const [category, setCategory] = React.useState('Engineering');
  const [status, setStatus] = React.useState<CalendarEntry['status']>('SCHEDULED');
  const [dateStr, setDateStr] = React.useState(() => new Date().toISOString().slice(0, 16));
  const [reminderStr, setReminderStr] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [postId, setPostId] = React.useState('');

  const loadEntries = React.useCallback(async () => {
    try {
      const [list, posts] = await Promise.all([
        apiRequest<CalendarEntry[]>('/planner'),
        apiRequest<SavedPostOption[]>('/posts'),
      ]);
      setEntries(list);
      setSavedPosts(posts);
    } catch {
      // Handled gracefully
    }
  }, []);

  React.useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const calendarDays = React.useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();

    if (viewMode === 'week') {
      const start = new Date(cursorDate);
      start.setDate(cursorDate.getDate() - cursorDate.getDay());
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return d;
      });
    }

    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const startDate = new Date(year, month, 1 - startOffset);
    return Array.from({ length: 35 }, (_, i) => {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      return d;
    });
  }, [cursorDate, viewMode]);

  const openCreateModal = (day?: Date) => {
    setEditingEntry(null);
    setTitle('');
    setCategory('General');
    setStatus('SCHEDULED');
    const base = day ? new Date(day) : new Date();
    base.setHours(10, 0, 0, 0);
    setDateStr(base.toISOString().slice(0, 16));
    setReminderStr('');
    setNotes('');
    setPostId('');
    setModalOpen(true);
  };

  const openEditModal = (entry: CalendarEntry) => {
    setEditingEntry(entry);
    setTitle(entry.title);
    setCategory(entry.category);
    setStatus(entry.status);
    setDateStr(new Date(entry.scheduledFor).toISOString().slice(0, 16));
    setReminderStr(entry.reminderAt ? new Date(entry.reminderAt).toISOString().slice(0, 16) : '');
    setNotes(entry.notes || '');
    setPostId(entry.postId || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      title,
      category,
      status,
      scheduledFor: new Date(dateStr).toISOString(),
      reminderAt: reminderStr ? new Date(reminderStr).toISOString() : undefined,
      notes: notes || undefined,
      postId: postId || undefined,
    };

    if (editingEntry) {
      await apiRequest(`/planner/${editingEntry.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      toast({ variant: 'success', title: 'Planner entry updated' });
    } else {
      await apiRequest('/planner', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      toast({ variant: 'success', title: 'Added to Content Planner' });
    }
    setModalOpen(false);
    loadEntries();
  };

  const handleDropOnDay = async (day: Date) => {
    if (!dragEntryId) return;
    const entry = entries.find((e) => e.id === dragEntryId);
    setDragEntryId(null);
    if (!entry) return;

    const oldDate = new Date(entry.scheduledFor);
    const nextDate = new Date(day);
    nextDate.setHours(oldDate.getHours(), oldDate.getMinutes(), 0, 0);

    await apiRequest(`/planner/${entry.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ scheduledFor: nextDate.toISOString() }),
    });
    toast({ variant: 'success', title: `Moved "${entry.title}" to ${day.toLocaleDateString()}` });
    loadEntries();
  };

  const handleDelete = async (id: string) => {
    await apiRequest(`/planner/${id}`, { method: 'DELETE' });
    setModalOpen(false);
    loadEntries();
    toast({ variant: 'info', title: 'Calendar entry removed' });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <Badge variant="purple">Content Planner</Badge>
          <h1 className="mt-2 font-display text-2xl font-extrabold text-brand-ink">
            Schedule &amp; Organize Publishing
          </h1>
          <p className="text-sm text-muted-foreground">
            Drag and drop entries across days. Reminders &amp; manual publishing workflow (zero LinkedIn scraping).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={viewMode === 'month' ? 'default' : 'outline'}
            onClick={() => setViewMode('month')}
          >
            Monthly
          </Button>
          <Button
            size="sm"
            variant={viewMode === 'week' ? 'default' : 'outline'}
            onClick={() => setViewMode('week')}
          >
            Weekly
          </Button>
          <Button size="sm" onClick={() => openCreateModal()}>
            <Plus className="h-4 w-4" /> New Entry
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <CalendarDays className="h-5 w-5 text-brand-purple" />
            {cursorDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </CardTitle>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const d = new Date(cursorDate);
                d.setDate(d.getDate() + (viewMode === 'week' ? -7 : -30));
                setCursorDate(d);
              }}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button size="sm" variant="outline" onClick={() => setCursorDate(new Date())}>
              Today
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const d = new Date(cursorDate);
                d.setDate(d.getDate() + (viewMode === 'week' ? 7 : 30));
                setCursorDate(d);
              }}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          <div className="grid grid-cols-7 gap-2 text-center text-xs font-bold text-muted-foreground pb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
            {calendarDays.map((day) => {
              const dayKey = day.toDateString();
              const dayEntries = entries.filter(
                (e) => new Date(e.scheduledFor).toDateString() === dayKey,
              );
              const isToday = dayKey === new Date().toDateString();

              return (
                <div
                  key={day.toISOString()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOnDay(day)}
                  onClick={() => openCreateModal(day)}
                  className={`min-h-[108px] cursor-pointer rounded-xl border p-2 transition-colors ${
                    isToday
                      ? 'border-2 border-brand-purple bg-brand-purple/5'
                      : 'border-border bg-white hover:border-brand-lavender'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>{day.getDate()}</span>
                    <span className="text-[10px] text-muted-foreground sm:hidden">
                      {day.toLocaleDateString(undefined, { weekday: 'short' })}
                    </span>
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {dayEntries.map((entry) => (
                      <div
                        key={entry.id}
                        draggable
                        onDragStart={(e) => {
                          e.stopPropagation();
                          setDragEntryId(entry.id);
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditModal(entry);
                        }}
                        className="rounded-lg bg-brand-purple/12 px-2 py-1 text-[11px] font-semibold text-brand-ink hover:bg-brand-purple/20"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate">{entry.title}</span>
                          {entry.reminderAt && <Bell className="h-2.5 w-2.5 shrink-0 text-brand-coral" />}
                        </div>
                        <span className="block text-[10px] text-brand-purple">{entry.status}</span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      <Dialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editingEntry ? 'Edit Scheduled Content' : 'Schedule Content Entry'}
      >
        <form onSubmit={handleSave} className="space-y-3.5">
          <div className="space-y-1">
            <Label htmlFor="pl-title">Title *</Label>
            <Input id="pl-title" required value={title} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="pl-cat">Category</Label>
              <Input id="pl-cat" value={category} onChange={(e) => setCategory(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pl-status">Status</Label>
              <select
                id="pl-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as CalendarEntry['status'])}
                className="h-11 w-full rounded-xl border border-input bg-white px-3 text-sm"
              >
                <option value="DRAFT">Draft</option>
                <option value="SCHEDULED">Scheduled</option>
                <option value="PUBLISHED">Published</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label htmlFor="pl-date">Scheduled Date &amp; Time</Label>
              <Input
                id="pl-date"
                type="datetime-local"
                required
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pl-rem">Reminder (Optional)</Label>
              <Input
                id="pl-rem"
                type="datetime-local"
                value={reminderStr}
                onChange={(e) => setReminderStr(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="pl-post">Link Saved Post Draft (Optional)</Label>
            <select
              id="pl-post"
              value={postId}
              onChange={(e) => {
                setPostId(e.target.value);
                if (!title && e.target.value) {
                  const found = savedPosts.find((p) => p.id === e.target.value);
                  if (found) setTitle(found.title);
                }
              }}
              className="h-11 w-full rounded-xl border border-input bg-white px-3 text-sm"
            >
              <option value="">None</option>
              {savedPosts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="pl-notes">Notes</Label>
            <Textarea id="pl-notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            {editingEntry ? (
              <Button type="button" variant="destructive" size="sm" onClick={() => handleDelete(editingEntry.id)}>
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </Button>
            ) : (
              <span />
            )}
            <div className="flex flex-wrap items-center gap-2">
              {(() => {
                const selectedPost =
                  savedPosts.find((p) => p.id === postId) || editingEntry?.post || null;
                const postText = assemblePostText(selectedPost);
                if (!postText) return null;
                return (
                  <PublishLinkedInButton
                    text={postText}
                    postId={selectedPost?.id ?? null}
                    onPublished={async () => {
                      setStatus('PUBLISHED');
                      if (editingEntry) {
                        await apiRequest(`/planner/${editingEntry.id}`, {
                          method: 'PATCH',
                          body: JSON.stringify({ status: 'PUBLISHED' }),
                        }).catch(() => undefined);
                        await loadEntries();
                      }
                    }}
                  />
                );
              })()}
              <Button type="submit">{editingEntry ? 'Save Changes' : 'Create Entry'}</Button>
            </div>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
