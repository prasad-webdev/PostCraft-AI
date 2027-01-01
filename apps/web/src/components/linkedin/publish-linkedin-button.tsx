'use client';

import * as React from 'react';
import Link from 'next/link';
import { CheckCircle2, ExternalLink, Send, Settings } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Label } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { ApiClientError, apiRequest } from '@/lib/api';

interface LinkedInStatus {
  configured: boolean;
  connected: boolean;
  expired: boolean;
  connection: {
    displayName: string;
    profileEmail: string | null;
  } | null;
}

export function PublishLinkedInButton({
  text,
  postId,
  onPublished,
}: {
  text: string;
  postId?: string | null;
  onPublished?: () => void;
}) {
  const { toast } = useToast();
  const [open, setOpen] = React.useState(false);
  const [status, setStatus] = React.useState<LinkedInStatus | null>(null);
  const [visibility, setVisibility] = React.useState<'PUBLIC' | 'CONNECTIONS'>('PUBLIC');
  const [publishing, setPublishing] = React.useState(false);

  const loadStatus = React.useCallback(async () => {
    try {
      const s = await apiRequest<LinkedInStatus>('/linkedin/status');
      setStatus(s);
    } catch {
      // Handled gracefully
    }
  }, []);

  const handleOpen = async () => {
    if (!text.trim()) {
      toast({ variant: 'error', title: 'Empty post', description: 'Write or generate post text before publishing.' });
      return;
    }
    await loadStatus();
    setOpen(true);
  };

  const handleConnect = async () => {
    try {
      const res = await apiRequest<{ authUrl: string }>('/linkedin/connect-url');
      window.location.href = res.authUrl;
    } catch (err) {
      toast({
        variant: 'error',
        title: 'LinkedIn App not configured',
        description: err instanceof ApiClientError ? err.message : 'Check Settings for setup steps.',
      });
    }
  };

  const handlePublish = async () => {
    setPublishing(true);
    try {
      const res = await apiRequest<{ published: boolean; linkedinPostUrn: string | null }>(
        '/linkedin/publish',
        {
          method: 'POST',
          body: JSON.stringify({
            text,
            postId: postId || undefined,
            visibility,
          }),
        },
      );
      setOpen(false);
      onPublished?.();
      toast({
        variant: 'success',
        title: 'Published directly to LinkedIn!',
        description: res.linkedinPostUrn ? `Post URN: ${res.linkedinPostUrn}` : 'Your post is now live on LinkedIn.',
      });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'LinkedIn publish failed',
        description: err instanceof ApiClientError ? err.message : 'Unable to publish to LinkedIn.',
      });
    } finally {
      setPublishing(false);
    }
  };

  return (
    <>
      <Button size="sm" variant="mint" onClick={handleOpen}>
        <Send className="h-3.5 w-3.5" />
        Publish to LinkedIn
      </Button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Publish Directly to LinkedIn"
        description="Uses your linked LinkedIn OAuth account via official LinkedIn Posts API."
      >
        {!status ? (
          <p className="py-4 text-sm text-muted-foreground">Checking LinkedIn connection...</p>
        ) : !status.connected ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-brand-bg p-4 text-sm">
              <p className="font-bold text-brand-ink">
                {status.expired ? 'LinkedIn Session Expired' : 'No LinkedIn Account Linked Yet'}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {status.configured
                  ? 'Connect your LinkedIn account once via official OAuth 2.0 to publish posts directly from PostCraft AI.'
                  : 'Set LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET from a LinkedIn Developer App (with Share on LinkedIn / w_member_social permission) in .env.'}
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Link href="/settings">
                <Button variant="outline" size="sm">
                  <Settings className="h-4 w-4" /> Open Settings
                </Button>
              </Link>
              {status.configured && (
                <Button size="sm" onClick={handleConnect}>
                  <ExternalLink className="h-4 w-4" /> Connect LinkedIn Now
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between rounded-xl border border-brand-mint/40 bg-brand-mint/10 px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 font-semibold text-[#106d5c]">
                <CheckCircle2 className="h-4 w-4 text-brand-mint" />
                <span>Connected as {status.connection?.displayName}</span>
              </div>
              <Badge variant="mint">Ready</Badge>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="li-visibility">Post Visibility</Label>
              <select
                id="li-visibility"
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as 'PUBLIC' | 'CONNECTIONS')}
                className="h-10 w-full rounded-xl border border-input bg-white px-3 text-sm"
              >
                <option value="PUBLIC">Anyone on LinkedIn (Public)</option>
                <option value="CONNECTIONS">Connections Only</option>
              </select>
            </div>

            <div className="space-y-1">
              <Label>Post Preview ({text.length} / 3,000 chars)</Label>
              <pre className="max-h-44 overflow-y-auto whitespace-pre-wrap rounded-xl border border-border bg-brand-bg p-3 font-sans text-xs text-brand-ink">
                {text}
              </pre>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button isLoading={publishing} onClick={handlePublish} disabled={text.length > 3000}>
                <Send className="h-4 w-4" /> Publish Now
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </>
  );
}
