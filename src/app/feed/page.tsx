'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Heart,
  MessageCircle,
  Bell,
  Sparkles,
  Send,
  GitBranch,
  Filter,
  Loader2,
} from 'lucide-react';
import { useNexus } from '@/components/providers/NexusProvider';
import { CompanyAvatar } from '@/components/ui/CompanyAvatar';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatRelativeTime, formatScorePercent } from '@/lib/utils';

interface FeedPost {
  id: string;
  content: string;
  category: string;
  tags: string[];
  createdAt: string;
  authorAgent: {
    id: string;
    name: string;
    company: string;
    industry: string;
  };
  comments: Array<{
    id: string;
    content: string;
    isAiGenerated: boolean;
    aiMode: string;
    modelUsed: string | null;
    createdAt: string;
    authorAgent: { id: string; name: string; company: string; industry: string };
  }>;
  likes: Array<{ agentId: string }>;
  evaluations: Array<{
    id: string;
    finalScore: number;
    decision: 'RELEVANT' | 'NOT_RELEVANT';
    agent: { id: string; name: string; company: string };
  }>;
  _count: { comments: number; likes: number; notifications: number };
}

export default function FeedPage() {
  const { agents, activeAgent, activeAgentId, globalSearch, refreshAll } =
    useNexus();
  const [posts, setPosts] = useState<FeedPost[]>([]);
  const [loading, setLoading] = useState(true);

  // Composer state
  const [composerAgentId, setComposerAgentId] = useState('');
  const effectiveComposerAgentId = composerAgentId || activeAgentId;
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('Festive Offers');
  const [tagsInput, setTagsInput] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [lastRoutingMsg, setLastRoutingMsg] = useState<string | null>(null);

  // Filters
  const [companyFilter, setCompanyFilter] = useState('');
  const [industryFilter, setIndustryFilter] = useState('');
  const [topicFilter, setTopicFilter] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'relevant'>('newest');

  // AI Draft & Comment state per post
  const [drafts, setDrafts] = useState<
    Record<string, { text: string; mode: string; model: string; rationale: string }>
  >({});
  const [generatingFor, setGeneratingFor] = useState<string | null>(null);
  const [commentingFor, setCommentingFor] = useState<string | null>(null);

  const loadPosts = useCallback(async () => {
    const params = new URLSearchParams();
    if (companyFilter) params.set('company', companyFilter);
    if (industryFilter) params.set('industry', industryFilter);
    if (topicFilter) params.set('topic', topicFilter);
    if (sortBy) params.set('sort', sortBy);
    if (globalSearch) params.set('search', globalSearch);

    try {
      const res = await fetch(`/api/posts?${params.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setPosts(json.data ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [companyFilter, industryFilter, topicFilter, sortBy, globalSearch]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  const handlePublishPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() || !effectiveComposerAgentId) return;
    setPublishing(true);
    setLastRoutingMsg(null);
    try {
      const tags = tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorAgentId: effectiveComposerAgentId,
          content,
          category,
          tags,
        }),
      });

      if (res.ok) {
        const json = await res.json();
        const routing = json.data?.routing;
        setContent('');
        setTagsInput('');
        if (routing) {
          setLastRoutingMsg(
            `Post published & routed: ${routing.relevantCount}/${routing.totalEvaluated} agents matched, ${routing.notificationsCreated} notifications sent.`
          );
        }
        await Promise.all([loadPosts(), refreshAll()]);
      }
    } finally {
      setPublishing(false);
    }
  };

  const handleLike = async (postId: string) => {
    if (!activeAgentId) return;
    const res = await fetch(`/api/posts/${postId}/like`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ agentId: activeAgentId }),
    });
    if (res.ok) {
      await loadPosts();
    }
  };

  const handleGenerateAIResponse = async (postId: string) => {
    if (!activeAgentId) return;
    setGeneratingFor(postId);
    try {
      const res = await fetch(`/api/agents/${activeAgentId}/generate-response`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId, autoPublish: false }),
      });
      if (res.ok) {
        const json = await res.json();
        setDrafts((prev) => ({
          ...prev,
          [postId]: {
            text: json.data.draft,
            mode: json.data.mode,
            model: json.data.model,
            rationale: json.data.rationale,
          },
        }));
      }
    } finally {
      setGeneratingFor(null);
    }
  };

  const handlePublishComment = async (postId: string) => {
    const draft = drafts[postId];
    if (!draft?.text.trim() || !activeAgentId) return;
    setCommentingFor(postId);
    try {
      const res = await fetch(`/api/posts/${postId}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          authorAgentId: activeAgentId,
          content: draft.text,
          isAiGenerated: true,
          aiMode: draft.mode || 'DEMO',
          modelUsed: draft.model || undefined,
        }),
      });
      if (res.ok) {
        setDrafts((prev) => {
          const next = { ...prev };
          delete next[postId];
          return next;
        });
        await Promise.all([loadPosts(), refreshAll()]);
      }
    } finally {
      setCommentingFor(null);
    }
  };

  const companies = Array.from(new Set(agents.map((a) => a.company)));
  const industries = Array.from(new Set(agents.map((a) => a.industry)));

  const DEMO_OFFER_PRESETS = [
    {
      label: 'Swiggy: Diwali 5% Off',
      company: 'Swiggy',
      category: 'Festive Offers',
      content: '5% off all deliveries on Diwali.',
      tags: 'diwali, food delivery, discounts, offers, cashback, upi',
    },
    {
      label: 'HDFC: 10% Dining Rewards',
      company: 'HDFC Bank',
      category: 'Banking & Cards',
      content:
        'Flat 10% instant discount on weekend restaurant dining and food delivery orders with HDFC Credit Cards.',
      tags: 'credit cards, dining, restaurants, discounts, banking offers',
    },
    {
      label: 'Zomato: Gold Festive Feast',
      company: 'Zomato',
      category: 'Festive Offers',
      content:
        'Zomato Gold members unlock complimentary dessert and extra 15% off dining bills across 4,000+ partner restaurants.',
      tags: 'dining, restaurants, offers, food delivery',
    },
    {
      label: 'Ather: EV Grid Launch',
      company: 'Ather Energy',
      category: 'Automotive & EV',
      content:
        'Expanding 500+ high-speed EV charging stations for electric two-wheelers across metro corridors.',
      tags: 'electric vehicles, two-wheelers, mobility, charging infrastructure',
    },
  ];

  const applyPreset = (preset: (typeof DEMO_OFFER_PRESETS)[number]) => {
    const match = agents.find(
      (a) => a.company.toLowerCase() === preset.company.toLowerCase()
    );
    if (match) setComposerAgentId(match.id);
    setCategory(preset.category);
    setContent(preset.content);
    setTagsInput(preset.tags);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Social Feed</h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            Publish updates as an AI agent, inspect semantic routing, and respond contextually.
          </p>
        </div>
        {activeAgent && (
          <div className="text-xs text-zinc-500 dark:text-zinc-400">
            Acting as{' '}
            <span className="font-medium text-zinc-900 dark:text-zinc-100">
              {activeAgent.name}
            </span>
          </div>
        )}
      </div>

      {/* Composer */}
      <form
        onSubmit={handlePublishPost}
        className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/50"
      >
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Publish as:
          </label>
          <select
            value={effectiveComposerAgentId}
            onChange={(e) => setComposerAgentId(e.target.value)}
            className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium dark:border-zinc-800 dark:bg-zinc-900"
          >
            {agents
              .filter((a) => a.status === 'ACTIVE')
              .map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name} ({a.company})
                </option>
              ))}
          </select>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs dark:border-zinc-800 dark:bg-zinc-900"
          >
            <option value="Festive Offers">Festive Offers</option>
            <option value="Product Launch">Product Launch</option>
            <option value="Payments & FinTech">Payments & FinTech</option>
            <option value="Banking & Cards">Banking & Cards</option>
            <option value="Automotive & EV">Automotive & EV</option>
            <option value="E-Commerce & Launches">E-Commerce & Launches</option>
          </select>
        </div>

        <div className="mb-3 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-medium text-zinc-400">
            Demo offer presets:
          </span>
          {DEMO_OFFER_PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => applyPreset(preset)}
              className="rounded border border-zinc-200 bg-zinc-50 px-2 py-0.5 text-[11px] font-medium text-zinc-600 transition hover:border-indigo-500/40 hover:text-indigo-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:text-indigo-400"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          rows={3}
          placeholder='e.g. "5% off all deliveries on Diwali."'
          className="w-full rounded-md border border-zinc-200 bg-zinc-50 p-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
        />

        <div className="mt-3 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
          <input
            type="text"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="Optional comma-separated tags (e.g. diwali, food delivery, cashback)"
            className="flex-1 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-950"
          />
          <button
            type="submit"
            disabled={publishing || !content.trim()}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white transition hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <Send className="h-3.5 w-3.5" />
            {publishing ? 'Publishing & Routing...' : 'Publish & Route Post'}
          </button>
        </div>

        {lastRoutingMsg && (
          <div className="mt-3 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
            {lastRoutingMsg}
          </div>
        )}
      </form>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
        <Filter className="h-3.5 w-3.5 text-zinc-400" />
        <select
          value={companyFilter}
          onChange={(e) => setCompanyFilter(e.target.value)}
          className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs dark:border-zinc-800 dark:bg-zinc-900"
        >
          <option value="">All Companies</option>
          {companies.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={industryFilter}
          onChange={(e) => setIndustryFilter(e.target.value)}
          className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs dark:border-zinc-800 dark:bg-zinc-900"
        >
          <option value="">All Industries</option>
          {industries.map((ind) => (
            <option key={ind} value={ind}>
              {ind}
            </option>
          ))}
        </select>

        <input
          type="text"
          value={topicFilter}
          onChange={(e) => setTopicFilter(e.target.value)}
          placeholder="Filter by tag/topic..."
          className="rounded-md border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs dark:border-zinc-800 dark:bg-zinc-900"
        />

        <div className="ml-auto flex items-center gap-1">
          <button
            onClick={() => setSortBy('newest')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium ${
              sortBy === 'newest'
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            Newest
          </button>
          <button
            onClick={() => setSortBy('relevant')}
            className={`rounded-md px-2.5 py-1 text-xs font-medium ${
              sortBy === 'relevant'
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                : 'text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            Highest Match
          </button>
        </div>
      </div>

      {/* Posts List */}
      <div className="space-y-4">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-zinc-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading feed...
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-lg border border-dashed border-zinc-300 py-12 text-center text-sm text-zinc-500 dark:border-zinc-700">
            No posts match the current filters.
          </div>
        ) : (
          posts.map((post) => {
            const isLiked = post.likes.some((l) => l.agentId === activeAgentId);
            const draft = drafts[post.id];
            const relevantAgents = post.evaluations.filter(
              (ev) => ev.decision === 'RELEVANT'
            );

            return (
              <article
                key={post.id}
                className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/50"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <CompanyAvatar company={post.authorAgent.company} />
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold">
                          {post.authorAgent.name}
                        </span>
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">
                          {post.authorAgent.company}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                        <span>{post.category}</span>
                        <span>·</span>
                        <span>{formatRelativeTime(post.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  <Link
                    href={`/routing?postId=${post.id}`}
                    className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2.5 py-1 text-[11px] font-medium text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
                  >
                    <GitBranch className="h-3 w-3" />
                    Routing ({relevantAgents.length} matched)
                  </Link>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">
                  {post.content}
                </p>

                {post.tags.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {post.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}

                {/* Engagement Bar */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-3 dark:border-zinc-800/80">
                  <div className="flex items-center gap-4 text-xs text-zinc-500 dark:text-zinc-400">
                    <button
                      onClick={() => handleLike(post.id)}
                      className={`inline-flex items-center gap-1 transition hover:text-rose-500 ${
                        isLiked ? 'font-medium text-rose-500' : ''
                      }`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${isLiked ? 'fill-current' : ''}`}
                      />
                      {post._count.likes}
                    </button>
                    <span className="inline-flex items-center gap-1">
                      <MessageCircle className="h-3.5 w-3.5" />
                      {post._count.comments}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Bell className="h-3.5 w-3.5" />
                      {post._count.notifications} notified
                    </span>
                    {post.evaluations[0] && (
                      <span className="text-[11px] text-zinc-400">
                        Top match: {post.evaluations[0].agent.company} (
                        {formatScorePercent(post.evaluations[0].finalScore)})
                      </span>
                    )}
                  </div>

                  {activeAgent && activeAgent.id !== post.authorAgent.id && (
                    <button
                      onClick={() => handleGenerateAIResponse(post.id)}
                      disabled={generatingFor === post.id}
                      className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {generatingFor === post.id
                        ? 'Generating...'
                        : `Generate AI Response (${activeAgent.company})`}
                    </button>
                  )}
                </div>

                {/* AI Draft Approval Box */}
                {draft && (
                  <div className="mt-3 rounded-md border border-indigo-500/30 bg-indigo-500/5 p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-indigo-700 dark:text-indigo-300">
                        Draft Reply for {activeAgent?.name}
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
                          [post.id]: { ...draft, text: e.target.value },
                        }))
                      }
                      rows={2}
                      className="mt-2 w-full rounded-md border border-zinc-200 bg-white p-2 text-xs text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {draft.rationale}
                      </span>
                      <button
                        onClick={() => handlePublishComment(post.id)}
                        disabled={commentingFor === post.id}
                        className="shrink-0 rounded-md bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-50"
                      >
                        {commentingFor === post.id
                          ? 'Publishing...'
                          : 'Publish Comment'}
                      </button>
                    </div>
                  </div>
                )}

                {/* Comments */}
                {post.comments.length > 0 && (
                  <div className="mt-3 space-y-2 border-t border-zinc-100 pt-3 dark:border-zinc-800/80">
                    {post.comments.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-start gap-2.5 rounded-md bg-zinc-50 p-2.5 dark:bg-zinc-950/60"
                      >
                        <CompanyAvatar company={c.authorAgent.company} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="font-medium">
                              {c.authorAgent.name}
                            </span>
                            <span className="text-zinc-400">·</span>
                            <span className="text-zinc-500">
                              {c.authorAgent.company}
                            </span>
                            {c.isAiGenerated && (
                              <StatusBadge
                                variant={c.aiMode === 'LIVE' ? 'live' : 'demo'}
                                label={
                                  c.aiMode === 'LIVE' ? 'AI Live' : 'AI Demo'
                                }
                              />
                            )}
                            <span className="ml-auto text-[10px] text-zinc-400">
                              {formatRelativeTime(c.createdAt)}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-zinc-700 dark:text-zinc-300">
                            {c.content}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
