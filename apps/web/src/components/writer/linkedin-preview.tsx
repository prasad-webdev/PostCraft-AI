'use client';

import * as React from 'react';
import { Globe, MessageSquare, Repeat2, Send, ThumbsUp } from 'lucide-react';
import { Card } from '@/components/ui/card';

export function LinkedInPostPreview({
  authorName,
  authorHeadline,
  text,
}: {
  authorName: string;
  authorHeadline?: string | null;
  text: string;
}) {
  const [expanded, setExpanded] = React.useState(false);
  const trimmed = text.trim();
  const shouldTruncate = !expanded && trimmed.length > 260;
  const displayText = shouldTruncate ? `${trimmed.slice(0, 260)}...` : trimmed;

  return (
    <Card className="overflow-hidden border border-border/90 bg-white">
      <div className="p-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full gradient-brand text-sm font-bold text-white">
            {authorName.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-brand-ink">{authorName}</p>
            <p className="truncate text-xs text-muted-foreground">
              {authorHeadline || 'PostCraft AI Creator'}
            </p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
              <span>Now</span>
              <span>·</span>
              <Globe className="h-3 w-3" />
            </p>
          </div>
        </div>

        <div className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-brand-ink">
          {displayText || (
            <span className="italic text-muted-foreground">
              Your LinkedIn post preview will appear here as you write or generate content...
            </span>
          )}
          {shouldTruncate && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="ml-1 text-xs font-semibold text-muted-foreground hover:text-brand-purple"
            >
              see more
            </button>
          )}
          {expanded && trimmed.length > 260 && (
            <button
              type="button"
              onClick={() => setExpanded(false)}
              className="mt-2 block text-xs font-semibold text-brand-purple hover:underline"
            >
              Show less
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-4 border-t border-border/70 px-2 py-1.5 text-xs font-semibold text-muted-foreground">
        <div className="flex items-center justify-center gap-1.5 py-1.5">
          <ThumbsUp className="h-3.5 w-3.5" /> Like
        </div>
        <div className="flex items-center justify-center gap-1.5 py-1.5">
          <MessageSquare className="h-3.5 w-3.5" /> Comment
        </div>
        <div className="flex items-center justify-center gap-1.5 py-1.5">
          <Repeat2 className="h-3.5 w-3.5" /> Repost
        </div>
        <div className="flex items-center justify-center gap-1.5 py-1.5">
          <Send className="h-3.5 w-3.5" /> Send
        </div>
      </div>
    </Card>
  );
}
