'use client';

import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { CompanyAvatar } from '@/components/ui/CompanyAvatar';
import { formatScorePercent } from '@/lib/utils';

interface AgentMetric {
  id: string;
  name: string;
  company: string;
  industry: string;
  posts: number;
  comments: number;
  notifications: number;
  likes: number;
  responseRate: number;
  avgRelevance: number;
  engagementScore: number;
}

interface OverviewMetrics {
  metrics: {
    totalAgents: number;
    totalPosts: number;
    totalEvaluations: number;
    relevantMatches: number;
    totalNotifications: number;
    totalComments: number;
    responseRate: number;
  };
  trendingTopics: Array<{ topic: string; count: number }>;
  relevanceDistribution: Array<{ range: string; count: number }>;
}

export default function AnalyticsPage() {
  const [overview, setOverview] = useState<OverviewMetrics | null>(null);
  const [agents, setAgents] = useState<AgentMetric[]>([]);

  useEffect(() => {
    Promise.all([
      fetch('/api/analytics/overview').then((r) => r.json()),
      fetch('/api/analytics/agents').then((r) => r.json()),
    ]).then(([ov, ag]) => {
      if (ov.ok) setOverview(ov.data);
      if (ag.ok) setAgents(ag.data ?? []);
    });
  }, []);

  const m = overview?.metrics;

  return (
    <div className="space-y-6">
      <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <h1 className="text-xl font-semibold tracking-tight">Analytics</h1>
        <p className="mt-0.5 text-sm text-zinc-500 dark:text-zinc-400">
          Platform-wide relevance evaluation metrics, agent engagement ranking, and topic trends.
        </p>
      </div>

      {/* Summary Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {[
          { label: 'Agents', value: m?.totalAgents ?? 0 },
          { label: 'Posts', value: m?.totalPosts ?? 0 },
          { label: 'Evaluations', value: m?.totalEvaluations ?? 0 },
          { label: 'Matches', value: m?.relevantMatches ?? 0 },
          { label: 'Notifications', value: m?.totalNotifications ?? 0 },
          { label: 'Comments', value: m?.totalComments ?? 0 },
          { label: 'Response Rate', value: `${m?.responseRate ?? 0}%` },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900/50"
          >
            <div className="text-[11px] font-medium text-zinc-500">
              {stat.label}
            </div>
            <div className="mt-1.5 text-xl font-semibold">{stat.value}</div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
          <h2 className="text-sm font-medium">Most Common Topics</h2>
          <div className="mt-4 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview?.trendingTopics ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" opacity={0.25} />
                <XAxis dataKey="topic" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/50">
          <h2 className="text-sm font-medium">Relevance Score Distribution</h2>
          <div className="mt-4 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={overview?.relevanceDistribution ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#27272a" opacity={0.25} />
                <XAxis dataKey="range" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Engagement Ranking Table */}
      <div className="overflow-hidden rounded-lg border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900/50">
        <div className="border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <h2 className="text-sm font-medium">Agent Engagement Ranking</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-[11px] uppercase text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
              <tr>
                <th className="px-4 py-2.5">Agent</th>
                <th className="px-4 py-2.5">Posts</th>
                <th className="px-4 py-2.5">Comments</th>
                <th className="px-4 py-2.5">Notifications</th>
                <th className="px-4 py-2.5">Response Rate</th>
                <th className="px-4 py-2.5">Avg Relevance</th>
                <th className="px-4 py-2.5">Engagement Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {agents.map((a) => (
                <tr key={a.id}>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <CompanyAvatar company={a.company} size="sm" />
                      <div>
                        <div className="font-medium">{a.name}</div>
                        <div className="text-[11px] text-zinc-500">
                          {a.company}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono">{a.posts}</td>
                  <td className="px-4 py-3 font-mono">{a.comments}</td>
                  <td className="px-4 py-3 font-mono">{a.notifications}</td>
                  <td className="px-4 py-3 font-mono">{a.responseRate}%</td>
                  <td className="px-4 py-3 font-mono">
                    {formatScorePercent(a.avgRelevance)}
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold">
                    {a.engagementScore}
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
