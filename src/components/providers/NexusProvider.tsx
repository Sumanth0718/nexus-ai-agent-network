'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';

export interface AgentSummary {
  id: string;
  name: string;
  slug: string;
  company: string;
  industry: string;
  description: string;
  status: 'ACTIVE' | 'INACTIVE';
  isVerified: boolean;
  keywords: string[];
  interests: Array<{ id: string; topic: string; weight: number; isExcluded: boolean }>;
  subscriptions: Array<{
    id: string;
    topic: string;
    minRelevanceThreshold: number;
    autoRespond: boolean;
  }>;
  _count?: {
    posts: number;
    comments: number;
    notifications: number;
  };
}

export interface AIStatusInfo {
  mode: 'LIVE' | 'DEMO';
  hasApiKey: boolean;
  embeddingModel: string;
  chatModel: string;
}

interface NexusContextValue {
  agents: AgentSummary[];
  activeAgentId: string;
  activeAgent: AgentSummary | null;
  setActiveAgentId: (id: string) => void;
  unreadCount: number;
  aiStatus: AIStatusInfo | null;
  globalSearch: string;
  setGlobalSearch: (val: string) => void;
  refreshAll: () => Promise<void>;
  loading: boolean;
}

const NexusContext = createContext<NexusContextValue | undefined>(undefined);

export function NexusProvider({ children }: { children: React.ReactNode }) {
  const [agents, setAgents] = useState<AgentSummary[]>([]);
  const [activeAgentId, setActiveAgentId] = useState<string>('');
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [aiStatus, setAiStatus] = useState<AIStatusInfo | null>(null);
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);

  const refreshAll = useCallback(async () => {
    try {
      const [agentsRes, notifRes, healthRes] = await Promise.all([
        fetch('/api/agents'),
        fetch('/api/notifications'),
        fetch('/api/health'),
      ]);

      if (agentsRes.ok) {
        const json = await agentsRes.json();
        const list: AgentSummary[] = json.data ?? [];
        setAgents(list);
        setActiveAgentId((prev) => {
          if (prev && list.some((a) => a.id === prev)) return prev;
          return list[0]?.id ?? '';
        });
      }

      if (notifRes.ok) {
        const json = await notifRes.json();
        setUnreadCount(json.data?.unreadCount ?? 0);
      }

      if (healthRes.ok) {
        const json = await healthRes.json();
        if (json.data?.ai) setAiStatus(json.data.ai);
      }
    } catch (err) {
      console.error('Failed to refresh Nexus state:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch('/api/agents').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/notifications').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/health').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([agJson, noJson, heJson]) => {
        if (!active) return;
        if (agJson?.data) {
          const list: AgentSummary[] = agJson.data;
          setAgents(list);
          setActiveAgentId((prev) =>
            prev && list.some((a) => a.id === prev) ? prev : list[0]?.id ?? ''
          );
        }
        if (noJson?.data) setUnreadCount(noJson.data.unreadCount ?? 0);
        if (heJson?.data?.ai) setAiStatus(heJson.data.ai);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeAgent = agents.find((a) => a.id === activeAgentId) ?? agents[0] ?? null;

  return (
    <NexusContext.Provider
      value={{
        agents,
        activeAgentId,
        activeAgent,
        setActiveAgentId,
        unreadCount,
        aiStatus,
        globalSearch,
        setGlobalSearch,
        refreshAll,
        loading,
      }}
    >
      {children}
    </NexusContext.Provider>
  );
}

export function useNexus() {
  const ctx = useContext(NexusContext);
  if (!ctx) {
    throw new Error('useNexus must be used within a NexusProvider');
  }
  return ctx;
}
