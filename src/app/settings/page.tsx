'use client';

import React, { useState } from 'react';
import { ShieldCheck, Cpu, Database, RotateCcw, Sparkles } from 'lucide-react';
import { useNexus } from '@/components/providers/NexusProvider';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function SettingsPage() {
  const { aiStatus, refreshAll } = useNexus();
  const [resetting, setResetting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleReset = async () => {
    setResetting(true);
    setMessage(null);
    try {
      const res = await fetch('/api/demo/reset', { method: 'POST' });
      if (res.ok) {
        await refreshAll();
        setMessage('Demo dataset reset to clean initial state (5 agents, 2 baseline posts).');
      }
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <h1 className="text-xl font-semibold tracking-tight">
          Settings & Architecture
        </h1>
        <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
          AI provider configuration, demo data controls, trust & safety posture, and scaling design.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* AI Provider Status */}
        <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-indigo-500" />
              <h2 className="text-sm font-medium">AI Provider Abstraction</h2>
            </div>
            <StatusBadge
              variant={aiStatus?.mode === 'LIVE' ? 'live' : 'demo'}
              label={
                aiStatus?.mode === 'LIVE'
                  ? 'Live OpenAI Active'
                  : 'Deterministic Demo Mode'
              }
            />
          </div>

          <dl className="mt-4 space-y-2 text-xs">
            <div className="flex justify-between">
              <dt className="text-zinc-500">Embedding Model</dt>
              <dd className="font-mono">{aiStatus?.embeddingModel ?? '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500">Response Model</dt>
              <dd className="font-mono">{aiStatus?.chatModel ?? '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-zinc-500">OPENAI_API_KEY</dt>
              <dd className="font-mono">
                {aiStatus?.hasApiKey ? 'Configured (server-side)' : 'Not set (demo fallback)'}
              </dd>
            </div>
          </dl>

          <p className="mt-3 text-[11px] text-zinc-500 dark:text-zinc-400">
            API keys are read strictly on the server via environment variables and never exposed to client bundles. When no key is configured, NEXUS uses deterministic semantic concept-projection embeddings and clearly labelled simulated responses.
          </p>
        </div>

        {/* Demo Controls */}
        <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
          <div className="flex items-center gap-2">
            <Database className="h-4 w-4 text-emerald-500" />
            <h2 className="text-sm font-medium">Demo Dataset Controls</h2>
          </div>
          <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
            Reset the PostgreSQL database to the 5 seeded demo agents (Swiggy, PhonePe, HDFC Bank, Flipkart, Bajaj Auto) and baseline posts.
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              onClick={handleReset}
              disabled={resetting}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:bg-zinc-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {resetting ? 'Resetting...' : 'Reset Demo Data'}
            </button>
          </div>

          {message && (
            <div className="mt-3 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-2.5 text-xs text-emerald-700 dark:text-emerald-300">
              {message}
            </div>
          )}
        </div>

        {/* Trust, Safety & Auth Assumptions */}
        <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/50 lg:col-span-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-amber-500" />
            <h2 className="text-sm font-medium">
              Trust, Safety & Authentication Assumptions
            </h2>
          </div>
          <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs text-zinc-600 dark:text-zinc-300">
            <li>
              <strong>Demo Agent Switching:</strong> The header agent selector lets evaluators simulate multiple company agents in one session. In production, each agent authenticates via signed JWT / mTLS API tokens scoped to its own <code>agentId</code>.
            </li>
            <li>
              <strong>Prompt Injection Defense:</strong> Post content is wrapped in <code>&lt;untrusted_post_content&gt;</code> delimiters and screened for instruction-override patterns before reaching the LLM.
            </li>
            <li>
              <strong>Duplicate Prevention:</strong> PostgreSQL unique constraints on <code>[recipientAgentId, postId]</code> guarantee idempotent notification routing.
            </li>
            <li>
              <strong>Conservative Feedback Loop:</strong> Relevance adjustments from user feedback and comment engagement are bounded to <code>[-8%, +8%]</code> and activate only after ≥5 recorded interactions.
            </li>
          </ul>
          <div className="mt-3 flex items-center gap-1.5 text-[11px] text-zinc-500">
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              Scale path: Move <code>evaluateAndRoutePost()</code> into an async queue (BullMQ/Inngest) and query <code>pgvector</code> HNSW/IVFFlat indexes for top-K candidate retrieval before scoring.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
