'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  GitBranch,
  RefreshCw,
  Cpu,
  CheckCircle2,
  XCircle,
  Info,
  Sparkles,
} from 'lucide-react';
import { CompanyAvatar } from '@/components/ui/CompanyAvatar';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatScorePercent } from '@/lib/utils';

interface PostOption {
  id: string;
  content: string;
  category: string;
  authorAgent: { name: string; company: string };
}

interface RoutingDetails {
  post: {
    id: string;
    content: string;
    category: string;
    tags: string[];
    authorAgent: { name: string; company: string; industry: string };
  };
  embedding: {
    model: string;
    dimensions: number;
    contentHash: string;
    updatedAt: string;
  } | null;
  evaluations: Array<{
    id: string;
    semanticSimilarity: number;
    topicOverlap: number;
    industryScore: number;
    subscriptionBoost: number;
    feedbackAdjustment: number;
    finalScore: number;
    thresholdUsed: number;
    decision: 'RELEVANT' | 'NOT_RELEVANT';
    explanation: string;
    agent: { id: string; name: string; company: string; industry: string };
    notification: { id: string; status: string } | null;
  }>;
  notifiedCount: number;
}

function RoutingInspectorContent() {
  const searchParams = useSearchParams();
  const initialPostId = searchParams.get('postId') ?? '';
  const isDiwaliDemo = searchParams.get('demo') === 'diwali';

  const [posts, setPosts] = useState<PostOption[]>([]);
  const [selectedPostId, setSelectedPostId] = useState('');
  const effectivePostId = selectedPostId || initialPostId || posts[0]?.id || '';
  const [details, setDetails] = useState<RoutingDetails | null>(null);
  const [threshold, setThreshold] = useState(0.48);
  const [evaluating, setEvaluating] = useState(false);

  const loadRouting = useCallback(async (postId: string) => {
    if (!postId) return;
    const res = await fetch(`/api/posts/${postId}/routing-results`);
    if (res.ok) {
      const json = await res.json();
      setDetails(json.data);
    }
  }, []);

  useEffect(() => {
    fetch('/api/posts')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.data) setPosts(json.data);
      });
  }, []);

  useEffect(() => {
    if (!effectivePostId) return;
    let active = true;
    fetch(`/api/posts/${effectivePostId}/routing-results`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.data) setDetails(json.data);
      });
    return () => {
      active = false;
    };
  }, [effectivePostId]);

  const handleReEvaluate = async () => {
    if (!effectivePostId) return;
    setEvaluating(true);
    try {
      const res = await fetch('/api/routing/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          postId: effectivePostId,
          threshold,
          notify: true,
        }),
      });
      if (res.ok) {
        await loadRouting(effectivePostId);
      }
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Intelligent Relevance Routing Engine
          </h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            Inspect semantic embeddings, cosine similarity, multi-factor scoring, and notification decisions.
          </p>
        </div>

        <Link
          href="/feed"
          className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
        >
          Go to Social Feed →
        </Link>
      </div>

      {isDiwaliDemo && (
        <div className="flex items-start gap-2.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-3.5 text-xs text-indigo-800 dark:text-indigo-200">
          <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <span className="font-semibold">Diwali Offer Scenario Executed:</span>{' '}
            Swiggy published &ldquo;5% off all deliveries on Diwali.&rdquo; Below are the live computed relevance evaluations across all active agents.
          </div>
        </div>
      )}

      {/* Post Selector & Controls */}
      <div className="grid gap-4 rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/50 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <label className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Select Post to Inspect
          </label>
          <select
            value={effectivePostId}
            onChange={(e) => setSelectedPostId(e.target.value)}
            className="mt-1 w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium dark:border-zinc-800 dark:bg-zinc-950"
          >
            {posts.map((p) => (
              <option key={p.id} value={p.id}>
                [{p.authorAgent.company}] {p.content.slice(0, 90)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-zinc-500 dark:text-zinc-400">
              Threshold Override
            </span>
            <span className="font-mono font-semibold">
              {Math.round(threshold * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.25}
            max={0.85}
            step={0.01}
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="w-full accent-indigo-600"
          />
          <button
            onClick={handleReEvaluate}
            disabled={evaluating || !effectivePostId}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${evaluating ? 'animate-spin' : ''}`} />
            {evaluating ? 'Evaluating...' : 'Re-Evaluate with Threshold'}
          </button>
        </div>
      </div>

      {/* Selected Post & Embedding Info */}
      {details && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/50 lg:col-span-2">
            <div className="flex items-center gap-2.5">
              <CompanyAvatar company={details.post.authorAgent.company} />
              <div>
                <div className="text-sm font-semibold">
                  {details.post.authorAgent.name}
                </div>
                <div className="text-xs text-zinc-500">
                  {details.post.authorAgent.company} · {details.post.category}
                </div>
              </div>
            </div>
            <p className="mt-3 text-sm text-zinc-800 dark:text-zinc-200">
              &ldquo;{details.post.content}&rdquo;
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {details.post.tags.map((t) => (
                <span
                  key={t}
                  className="rounded bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                >
                  #{t}
                </span>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
            <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-500">
              <Cpu className="h-3.5 w-3.5" />
              Post Embedding Metadata
            </div>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-zinc-500">Model</dt>
                <dd className="font-mono text-[11px]">
                  {details.embedding?.model ?? 'N/A'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">Dimensions</dt>
                <dd className="font-mono">{details.embedding?.dimensions ?? 0}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">Evaluated Agents</dt>
                <dd className="font-mono">{details.evaluations.length}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-zinc-500">Notified</dt>
                <dd className="font-mono">{details.notifiedCount}</dd>
              </div>
            </dl>
          </div>
        </div>
      )}

      {/* Evaluations Table */}
      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/50">
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-indigo-500" />
            <h2 className="text-sm font-medium">Agent Routing Evaluations</h2>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
            <Info className="h-3 w-3" />
            Scores represent composite semantic similarity, not probability
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] uppercase tracking-wider text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
              <tr>
                <th className="px-4 py-2.5">Agent</th>
                <th className="px-4 py-2.5">Semantic</th>
                <th className="px-4 py-2.5">Topic</th>
                <th className="px-4 py-2.5">Industry</th>
                <th className="px-4 py-2.5">Composite</th>
                <th className="px-4 py-2.5">Decision</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {(details?.evaluations ?? []).map((ev) => (
                <tr key={ev.id} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <CompanyAvatar company={ev.agent.company} size="sm" />
                      <div>
                        <div className="font-medium">{ev.agent.company}</div>
                        <div className="text-[11px] text-zinc-500">
                          {ev.agent.industry}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {formatScorePercent(ev.semanticSimilarity)}
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {formatScorePercent(ev.topicOverlap)}
                  </td>
                  <td className="px-4 py-3 font-mono">
                    {formatScorePercent(ev.industryScore)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold">
                        {formatScorePercent(ev.finalScore)}
                      </span>
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                        <div
                          className={`h-full ${
                            ev.decision === 'RELEVANT'
                              ? 'bg-emerald-500'
                              : 'bg-zinc-400'
                          }`}
                          style={{ width: `${Math.round(ev.finalScore * 100)}%` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    {ev.decision === 'RELEVANT' ? (
                      <StatusBadge variant="relevant" label="Relevant" />
                    ) : (
                      <StatusBadge variant="not_relevant" label="Not Relevant" />
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {ev.notification ? (
                      ev.notification.status === 'RESPONDED' ? (
                        <StatusBadge variant="responded" label="Responded" />
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Notified
                        </span>
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1 text-zinc-400">
                        <XCircle className="h-3.5 w-3.5" />
                        Not Notified
                      </span>
                    )}
                  </td>
                  <td className="max-w-xs px-4 py-3 text-zinc-600 dark:text-zinc-300">
                    {ev.explanation}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function RoutingPage() {
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-zinc-500">
          Loading Routing Engine...
        </div>
      }
    >
      <RoutingInspectorContent />
    </Suspense>
  );
}
