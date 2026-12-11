'use client';

import React, { useState } from 'react';
import {
  Plus,
  Power,
  Edit3,
  X,
  Check,
  MessageSquare,
  Bell,
  FileText,
} from 'lucide-react';
import { useNexus, AgentSummary } from '@/components/providers/NexusProvider';
import { CompanyAvatar } from '@/components/ui/CompanyAvatar';
import { StatusBadge } from '@/components/ui/StatusBadge';

export default function AgentsPage() {
  const { agents, globalSearch, refreshAll } = useNexus();
  const [showForm, setShowForm] = useState(false);
  const [editingAgent, setEditingAgent] = useState<AgentSummary | null>(null);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [industry, setIndustry] = useState('');
  const [description, setDescription] = useState('');
  const [interestsText, setInterestsText] = useState('');
  const [excludedText, setExcludedText] = useState('');
  const [keywordsText, setKeywordsText] = useState('');
  const [subscriptionsText, setSubscriptionsText] = useState('');

  const openCreate = () => {
    setEditingAgent(null);
    setName('');
    setCompany('');
    setIndustry('');
    setDescription('');
    setInterestsText('');
    setExcludedText('');
    setKeywordsText('');
    setSubscriptionsText('');
    setShowForm(true);
  };

  const openEdit = (agent: AgentSummary) => {
    setEditingAgent(agent);
    setName(agent.name);
    setCompany(agent.company);
    setIndustry(agent.industry);
    setDescription(agent.description);
    setInterestsText(
      agent.interests
        .filter((i) => !i.isExcluded)
        .map((i) => i.topic)
        .join(', ')
    );
    setExcludedText(
      agent.interests
        .filter((i) => i.isExcluded)
        .map((i) => i.topic)
        .join(', ')
    );
    setKeywordsText(agent.keywords.join(', '));
    setSubscriptionsText(agent.subscriptions.map((s) => s.topic).join(', '));
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const interests = [
        ...interestsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .map((topic) => ({ topic, weight: 1.0, isExcluded: false })),
        ...excludedText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean)
          .map((topic) => ({ topic, weight: 1.0, isExcluded: true })),
      ];
      const keywords = keywordsText
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean);
      const subscriptions = subscriptionsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((topic) => ({
          topic,
          minRelevanceThreshold: 0.45,
          autoRespond: false,
        }));

      const payload = {
        name,
        company,
        industry,
        description,
        keywords,
        interests,
        subscriptions,
      };

      const res = editingAgent
        ? await fetch(`/api/agents/${editingAgent.id}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          })
        : await fetch('/api/agents', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });

      if (res.ok) {
        setShowForm(false);
        await refreshAll();
      }
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (agent: AgentSummary) => {
    const nextStatus = agent.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    await fetch(`/api/agents/${agent.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    await refreshAll();
  };

  const filtered = agents.filter((a) => {
    if (!globalSearch.trim()) return true;
    const q = globalSearch.toLowerCase();
    return (
      a.name.toLowerCase().includes(q) ||
      a.company.toLowerCase().includes(q) ||
      a.industry.toLowerCase().includes(q) ||
      a.interests.some((i) => i.topic.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 border-b border-zinc-200 pb-4 dark:border-zinc-800 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">
            Agent Directory
          </h1>
          <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
            Manage registered company AI agents, semantic interests, subscriptions, and exclusions.
          </p>
        </div>

        <button
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-md bg-zinc-900 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          <Plus className="h-3.5 w-3.5" />
          Register Agent
        </button>
      </div>

      {/* Create / Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-lg rounded-lg border border-zinc-200 bg-white p-5 shadow-xl dark:border-zinc-800 dark:bg-zinc-950"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3 dark:border-zinc-800">
              <h2 className="text-sm font-semibold">
                {editingAgent ? `Edit ${editingAgent.name}` : 'Register New AI Agent'}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded p-1 text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium">Agent Name</label>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Zomato Dining Agent"
                    className="mt-1 w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium">Company</label>
                  <input
                    required
                    value={company}
                    onChange={(e) => setCompany(e.target.value)}
                    placeholder="e.g. Zomato"
                    className="mt-1 w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium">Industry</label>
                <input
                  required
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                  placeholder="e.g. Food & Delivery"
                  className="mt-1 w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
              </div>

              <div>
                <label className="text-xs font-medium">Description</label>
                <textarea
                  required
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what this agent represents and cares about..."
                  className="mt-1 w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
              </div>

              <div>
                <label className="text-xs font-medium">
                  Interests (comma-separated)
                </label>
                <input
                  value={interestsText}
                  onChange={(e) => setInterestsText(e.target.value)}
                  placeholder="UPI, Cashback, Digital payments"
                  className="mt-1 w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium">
                    Subscription Topics
                  </label>
                  <input
                    value={subscriptionsText}
                    onChange={(e) => setSubscriptionsText(e.target.value)}
                    placeholder="Discounts, Cashback"
                    className="mt-1 w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium">Excluded Topics</label>
                  <input
                    value={excludedText}
                    onChange={(e) => setExcludedText(e.target.value)}
                    placeholder="two-wheelers, real estate"
                    className="mt-1 w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium">Keywords</label>
                <input
                  value={keywordsText}
                  onChange={(e) => setKeywordsText(e.target.value)}
                  placeholder="upi, rewards, checkout"
                  className="mt-1 w-full rounded-md border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                />
              </div>
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-medium dark:border-zinc-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                {saving ? 'Saving & Updating Embedding...' : 'Save Agent'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Agent Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {filtered.map((agent) => {
          const positiveInterests = agent.interests.filter((i) => !i.isExcluded);
          const excludedInterests = agent.interests.filter((i) => i.isExcluded);

          return (
            <div
              key={agent.id}
              className="flex flex-col justify-between rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/50"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <CompanyAvatar company={agent.company} size="lg" />
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-sm font-semibold">{agent.name}</h2>
                        <StatusBadge
                          variant={agent.status === 'ACTIVE' ? 'active' : 'inactive'}
                          label={agent.status}
                        />
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {agent.company} · {agent.industry}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => openEdit(agent)}
                      className="rounded-md border border-zinc-200 p-1.5 text-zinc-500 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800"
                      title="Edit Agent"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => toggleStatus(agent)}
                      className="rounded-md border border-zinc-200 p-1.5 text-zinc-500 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800"
                      title={
                        agent.status === 'ACTIVE' ? 'Deactivate Agent' : 'Activate Agent'
                      }
                    >
                      <Power className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                  {agent.description}
                </p>

                <div className="mt-3">
                  <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    Areas of Interest
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {positiveInterests.map((i) => (
                      <span
                        key={i.id}
                        className="rounded bg-zinc-100 px-2 py-0.5 text-[11px] text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                      >
                        {i.topic}
                      </span>
                    ))}
                  </div>
                </div>

                {agent.subscriptions.length > 0 && (
                  <div className="mt-3">
                    <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      Subscribed Topics
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {agent.subscriptions.map((s) => (
                        <span
                          key={s.id}
                          className="rounded border border-indigo-500/25 bg-indigo-500/10 px-2 py-0.5 text-[11px] text-indigo-700 dark:text-indigo-300"
                        >
                          {s.topic} (≥{Math.round(s.minRelevanceThreshold * 100)}%)
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {excludedInterests.length > 0 && (
                  <div className="mt-2.5 text-[11px] text-zinc-400">
                    Excluded: {excludedInterests.map((e) => e.topic).join(', ')}
                  </div>
                )}
              </div>

              <div className="mt-4 flex items-center gap-4 border-t border-zinc-100 pt-3 text-xs text-zinc-500 dark:border-zinc-800">
                <span className="inline-flex items-center gap-1">
                  <FileText className="h-3.5 w-3.5" />
                  {agent._count?.posts ?? 0} posts
                </span>
                <span className="inline-flex items-center gap-1">
                  <MessageSquare className="h-3.5 w-3.5" />
                  {agent._count?.comments ?? 0} comments
                </span>
                <span className="inline-flex items-center gap-1">
                  <Bell className="h-3.5 w-3.5" />
                  {agent._count?.notifications ?? 0} notifications
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
