'use client';

import * as React from 'react';
import {
  Archive,
  Copy,
  FolderPlus,
  FolderKanban,
  Search,
  Star,
  Tag,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { ApiClientError, apiRequest } from '@/lib/api';
import { PublishLinkedInButton } from '@/components/linkedin/publish-linkedin-button';

interface LibraryItem {
  id: string;
  resourceType: 'POST' | 'IMAGE' | 'CAROUSEL';
  title: string;
  subtitle: string;
  preview: string;
  fullPost: string;
  folderId: string | null;
  isFavorite: boolean;
  isArchived: boolean;
  tags: Array<{ id: string; name: string; color: string }>;
  updatedAt: string;
}

interface Folder {
  id: string;
  name: string;
  color: string;
}

interface TagItem {
  id: string;
  name: string;
  color: string;
}

export default function LibraryPage() {
  const { toast } = useToast();
  const [items, setItems] = React.useState<LibraryItem[]>([]);
  const [folders, setFolders] = React.useState<Folder[]>([]);
  const [tags, setTags] = React.useState<TagItem[]>([]);

  const [search, setSearch] = React.useState('');
  const [typeFilter, setTypeFilter] = React.useState('');
  const [folderFilter, setFolderFilter] = React.useState('');
  const [tagFilter, setTagFilter] = React.useState('');
  const [favoriteOnly, setFavoriteOnly] = React.useState(false);
  const [archived, setArchived] = React.useState(false);
  const [sort, setSort] = React.useState<'newest' | 'oldest' | 'title'>('newest');

  const [newFolderName, setNewFolderName] = React.useState('');
  const [newTagName, setNewTagName] = React.useState('');

  const loadLibrary = React.useCallback(async () => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (typeFilter) params.set('type', typeFilter);
    if (folderFilter) params.set('folderId', folderFilter);
    if (tagFilter) params.set('tagId', tagFilter);
    if (favoriteOnly) params.set('favoriteOnly', 'true');
    if (archived) params.set('archived', 'true');
    params.set('sort', sort);

    try {
      const data = await apiRequest<{ items: LibraryItem[]; folders: Folder[]; tags: TagItem[] }>(
        `/library?${params.toString()}`,
      );
      setItems(data.items);
      setFolders(data.folders);
      setTags(data.tags);
    } catch {
      // Handled gracefully
    }
  }, [search, typeFilter, folderFilter, tagFilter, favoriteOnly, archived, sort]);

  React.useEffect(() => {
    loadLibrary();
  }, [loadLibrary]);

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    await apiRequest('/library/folders', {
      method: 'POST',
      body: JSON.stringify({ name: newFolderName.trim() }),
    });
    setNewFolderName('');
    loadLibrary();
    toast({ variant: 'success', title: 'Folder created' });
  };

  const handleCreateTag = async () => {
    if (!newTagName.trim()) return;
    await apiRequest('/library/tags', {
      method: 'POST',
      body: JSON.stringify({ name: newTagName.trim() }),
    });
    setNewTagName('');
    loadLibrary();
    toast({ variant: 'success', title: 'Tag created' });
  };

  const toggleFlag = async (item: LibraryItem, patch: { isFavorite?: boolean; isArchived?: boolean; folderId?: string | null }) => {
    await apiRequest(`/library/${item.resourceType}/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    loadLibrary();
  };

  const handleDuplicate = async (item: LibraryItem) => {
    try {
      await apiRequest(`/library/${item.resourceType}/${item.id}/duplicate`, { method: 'POST' });
      loadLibrary();
      toast({ variant: 'success', title: 'Duplicated item' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Cannot duplicate',
        description: err instanceof ApiClientError ? err.message : 'Operation unavailable.',
      });
    }
  };

  const handleDelete = async (item: LibraryItem) => {
    const endpoint =
      item.resourceType === 'POST'
        ? `/posts/${item.id}`
        : item.resourceType === 'IMAGE'
          ? `/image-studio/${item.id}`
          : `/carousels/${item.id}`;
    await apiRequest(endpoint, { method: 'DELETE' });
    loadLibrary();
    toast({ variant: 'info', title: 'Item deleted permanently' });
  };

  const handleAssignTag = async (item: LibraryItem, tagId: string) => {
    if (!tagId) return;
    await apiRequest('/library/tags/assign', {
      method: 'POST',
      body: JSON.stringify({ tagId, resourceType: item.resourceType, resourceId: item.id }),
    });
    loadLibrary();
    toast({ variant: 'success', title: 'Tag assigned' });
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div>
        <Badge variant="purple">My Library</Badge>
        <h1 className="mt-2 font-display text-2xl font-extrabold text-brand-ink">
          Organize Posts, Visuals &amp; Carousels
        </h1>
        <p className="text-sm text-muted-foreground">
          Private content library isolated to your account with folders, tags, favorites, and archives.
        </p>
      </div>

      {/* Filters & Folder/Tag Creation */}
      <div className="grid gap-4 lg:grid-cols-12">
        <Card className="lg:col-span-8">
          <CardContent className="grid gap-3 pt-5 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search titles or content..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="h-11 rounded-xl border border-input bg-white px-3 text-sm"
            >
              <option value="">All Types</option>
              <option value="POST">Posts</option>
              <option value="IMAGE">Images</option>
              <option value="CAROUSEL">Carousels</option>
            </select>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as 'newest' | 'oldest' | 'title')}
              className="h-11 rounded-xl border border-input bg-white px-3 text-sm"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="title">Title (A–Z)</option>
            </select>

            <select
              value={folderFilter}
              onChange={(e) => setFolderFilter(e.target.value)}
              className="h-10 rounded-xl border border-input bg-white px-3 text-xs"
            >
              <option value="">All Folders</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>

            <select
              value={tagFilter}
              onChange={(e) => setTagFilter(e.target.value)}
              className="h-10 rounded-xl border border-input bg-white px-3 text-xs"
            >
              <option value="">All Tags</option>
              {tags.map((t) => (
                <option key={t.id} value={t.id}>
                  #{t.name}
                </option>
              ))}
            </select>

            <Button
              size="sm"
              variant={favoriteOnly ? 'default' : 'outline'}
              onClick={() => setFavoriteOnly((v) => !v)}
            >
              <Star className="h-3.5 w-3.5" /> Favorites
            </Button>

            <Button
              size="sm"
              variant={archived ? 'coral' : 'outline'}
              onClick={() => setArchived((v) => !v)}
            >
              <Archive className="h-3.5 w-3.5" /> {archived ? 'Viewing Archive' : 'Active Items'}
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardContent className="space-y-2.5 pt-5">
            <div className="flex gap-2">
              <Input
                placeholder="New folder name"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
              />
              <Button size="sm" onClick={handleCreateFolder}>
                <FolderPlus className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex gap-2">
              <Input
                placeholder="New tag name"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
              />
              <Button size="sm" variant="secondary" onClick={handleCreateTag}>
                <Tag className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Results Grid */}
      {items.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No matching library items"
          description="Create posts, images, or carousels, or adjust your search and folder filters."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <Card key={`${item.resourceType}-${item.id}`} className="flex flex-col justify-between">
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant={item.resourceType === 'IMAGE' ? 'coral' : item.resourceType === 'CAROUSEL' ? 'yellow' : 'purple'}>
                    {item.resourceType}
                  </Badge>
                  <button
                    type="button"
                    onClick={() => toggleFlag(item, { isFavorite: !item.isFavorite })}
                    aria-label="Toggle favorite"
                  >
                    <Star
                      className={`h-4 w-4 ${
                        item.isFavorite ? 'fill-brand-yellow text-brand-yellow' : 'text-muted-foreground'
                      }`}
                    />
                  </button>
                </div>
                <CardTitle className="pt-2 text-base">{item.title}</CardTitle>
                <CardDescription className="text-xs">{item.subtitle}</CardDescription>
              </CardHeader>

              <CardContent className="space-y-3">
                {item.resourceType === 'IMAGE' ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.preview} alt={item.title} className="h-32 w-full rounded-xl object-cover" />
                ) : (
                  <p className="line-clamp-3 text-xs text-muted-foreground">{item.preview}</p>
                )}

                {item.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {item.tags.map((t) => (
                      <Badge key={t.id} variant="neutral">
                        #{t.name}
                      </Badge>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={item.folderId || ''}
                    onChange={(e) => toggleFlag(item, { folderId: e.target.value || null })}
                    className="h-8 rounded-lg border border-input bg-white px-2 text-xs"
                  >
                    <option value="">No Folder</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value=""
                    onChange={(e) => handleAssignTag(item, e.target.value)}
                    className="h-8 rounded-lg border border-input bg-white px-2 text-xs"
                  >
                    <option value="">+ Add Tag</option>
                    {tags.map((t) => (
                      <option key={t.id} value={t.id}>
                        #{t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {item.resourceType === 'POST' && item.fullPost && (
                      <PublishLinkedInButton
                        text={item.fullPost}
                        postId={item.id}
                        onPublished={loadLibrary}
                      />
                    )}
                    {item.resourceType !== 'IMAGE' && (
                      <Button size="sm" variant="ghost" onClick={() => handleDuplicate(item)}>
                        <Copy className="h-3.5 w-3.5" /> Duplicate
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => toggleFlag(item, { isArchived: !item.isArchived })}
                    >
                      <Archive className="h-3.5 w-3.5" /> {item.isArchived ? 'Restore' : 'Archive'}
                    </Button>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => handleDelete(item)}>
                    <Trash2 className="h-3.5 w-3.5 text-brand-coral" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
