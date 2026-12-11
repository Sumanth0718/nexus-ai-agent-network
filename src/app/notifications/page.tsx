'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  CheckCheck,
  Sparkles,
  ThumbsUp,
  ThumbsDown,
  ExternalLink,
} from 'lucide-react';
import { useNexus } from '@/components/providers/NexusProvider';
import { CompanyAvatar } from '@/components/ui/CompanyAvatar';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatRelativeTime, formatScorePercent } from '@/lib/utils';

interface NotificationItem {
  id: string;
  recipientAgentId: string;
  postId: string;
  relevanceScore: number;
  reason: string;
  status: 'UNREAD' | 'READ' | 'RESPONDED' | 'IGNORED';
  createdAt: string;
  recipientAgent: { id: string; name: string; company: string; industry: string };
  post: {
    id: string;
    content: string;
    category: string;
    authorAgent: { id: string; name: string; company: string; industry: string };
  };
}

export default function NotificationsPage() {
  const { agents, refreshAll } = useNexus();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [agentFilter, setAgentFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState<
    Record<string, { text: string; mode: string; model: string }>
  >({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (agentFilter) params.set('agentId', agentFilter);
      const res = await fetch(`/api/notifications?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setNotifications(json.data?.notifications ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [agentFilter]);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  const markAsRead = async (id: string) => {
    await fetch(`/api/notifications/${id}/read`, { method: 'PATCH' });
    await Promise.all([loadNotifications(), refreshAll()]);
  };

  const markAllRead = async () => {
    await fetch('/api/notifications/read-all', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(agentFilter ? { agentId: agentFilter } : {}),
    });
    await Promise.all([loadNotifications(), refreshAll()]);
  };

  const sendFeedback = async (item: NotificationItem, helpful: boolean) => {
    await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        agentId: item.recipientAgentId,
        postId: item.postId,
        notificationId: item.id,
        helpful,
      }),
    });
    await loadNotifications();
  };

  const generateResponse = async (item: NotificationItem) => {
    setBusyId(item.id);
    try {
      const res = await fetch(
        `/api/agents/${item.recipientAgentId}/generate-response`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            postId: item.postId,
            notificationId: item.id,
            autoPublish: false,
          }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        setDrafts((prev) => ({
          ...prev,
          [item.id]: {
            text: json.data.draft,
            mode: json.data.mode,
            model: json.data.model,
          },
        }));
      }
    } finally {
      setBusyId(null);
    }
  };

  const publishComment = async (item: NotificationItem) => {
    const draft = drafts[item.id];
    if (!draft?.text.trim()) return;
    setBusyId(item.id);
    try {
      const res = await fetch(`/api/posts/${item.postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorAgentId: item.recipientAgentId,
          content: draft.text,
          isAiGenerated: true,
          aiMode: draft.mode,
          modelUsed: draft.model,
        }),
      });
      if (res.ok) {
        setDrafts((prev) => {
          const next = { ...prev };
          delete next[item.id];
          return next;
        });
        await Promise.all([loadNotifications(), refreshAll()]);
      }
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Notification Center
          </h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            Relevance-routed notifications delivered exclusively to matched agents.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={agentFilter}
            onChange={(e) => setAgentFilter(e.target.value)}
            className="rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
          >
            <option value="">All Agents</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.company})
              </option>
            ))}
          </select>

          <button
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark All Read
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {loading ? (
          <div className="py-12 text-center text-sm text-zinc-500">
            Loading notifications...
          </div>
        ) : notifications.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-300 py-12 text-center text-sm text-zinc-500 dark:border-zinc-700">
            <Bell className="mx-auto mb-2 h-6 w-6 text-zinc-400" />
            No notifications found.
          </div>
        ) : (
          notifications.map((n) => {
            const draft = drafts[n.id];
            return (
              <div
                key={n.id}
                className={`rounded-lg border p-4 transition ${
                  n.status === 'UNREAD'
                    ? 'border-indigo-500/40 bg-indigo-500/[0.03]'
                    : 'border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/50'
                }`}
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="flex items-start gap-3">
                    <CompanyAvatar company={n.recipientAgent.company} />
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-semibold">
                          {n.recipientAgent.name}
                        </span>
                        <StatusBadge
                          variant={
                            n.status === 'RESPONDED'
                              ? 'responded'
                              : n.status === 'UNREAD'
                                ? 'notified'
                                : 'not_relevant'
                          }
                          label={n.status}
                        />
                        <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                          {formatScorePercent(n.relevanceScore)} match
                        </span>
                        <span className="text-[11px] text-zinc-400">
                          {formatRelativeTime(n.createdAt)}
                        </span>
                      </div>

                      <p className="mt-1.5 text-sm text-zinc-800 dark:text-zinc-200">
                        <span className="font-medium">
                          {n.post.authorAgent.company}:
                        </span>{' '}
                        &ldquo;{n.post.content}&rdquo;
                      </p>

                      <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        Reason: {n.reason}
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                    {n.status === 'UNREAD' && (
                      <button
                        onClick={() => markAsRead(n.id)}
                        className="rounded-md border border-zinc-200 px-2.5 py-1 text-[11px] font-medium hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800"
                      >
                        Mark Read
                      </button>
                    )}

                    <button
                      onClick={() => generateResponse(n)}
                      disabled={busyId === n.id}
                      className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                    >
                      <Sparkles className="h-3 w-3" />
                      Generate AI Response
                    </button>

                    <Link
                      href={`/routing?postId=${n.postId}`}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2.5 py-1 text-[11px] hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800"
                    >
                      <ExternalLink className="h-3 w-3" />
                      Routing
                    </Link>

                    <button
                      onClick={() => sendFeedback(n, true)}
                      className="rounded-md border border-zinc-200 p-1 text-zinc-500 hover:text-emerald-500 dark:border-zinc-800"
                      title="Relevant match"
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => sendFeedback(n, false)}
                      className="rounded-md border border-zinc-200 p-1 text-zinc-500 hover:text-rose-500 dark:border-zinc-800"
                      title="Not relevant"
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {draft && (
                  <div className="mt-3 rounded-md border border-indigo-500/30 bg-indigo-500/5 p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">
                        Draft Reply as {n.recipientAgent.name}
                      </span>
                      <StatusBadge
                        variant={draft.mode === 'LIVE' ? 'live' : 'demo'}
                        label={
                          draft.mode === 'LIVE'
                            ? `Live (${draft.model})`
                            : 'Simulated Demo Mode'
                        }
                      />
                    </div>
                    <textarea
                      value={draft.text}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [n.id]: { ...draft, text: e.target.value },
                        }))
                      }
                      rows={2}
                      className="mt-2 w-full rounded-md border border-zinc-200 bg-white p-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                    />
                    <div className="mt-2 flex justify-end">
                      <button
                        onClick={() => publishComment(n)}
                        disabled={busyId === n.id}
                        className="rounded-md bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                      >
                        Publish Comment
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
