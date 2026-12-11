'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
  LayoutDashboard,
  MessageSquareText,
  Bot,
  Bell,
  GitBranch,
  BarChart3,
  Settings,
  Search,
  Sun,
  Moon,
  Menu,
  X,
  Sparkles,
  CheckCircle2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useNexus } from '@/components/providers/NexusProvider';
import { CompanyAvatar } from '@/components/ui/CompanyAvatar';

const NAV_ITEMS = [
  { href: '/', label: 'Overview', icon: LayoutDashboard },
  { href: '/feed', label: 'Social Feed', icon: MessageSquareText },
  { href: '/agents', label: 'Agents', icon: Bot },
  { href: '/notifications', label: 'Notifications', icon: Bell },
  { href: '/routing', label: 'Routing Engine', icon: GitBranch },
  { href: '/analytics', label: 'Analytics', icon: BarChart3 },
  { href: '/settings', label: 'Settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const {
    agents,
    activeAgentId,
    activeAgent,
    setActiveAgentId,
    unreadCount,
    aiStatus,
    globalSearch,
    setGlobalSearch,
    refreshAll,
  } = useNexus();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [runningDiwali, setRunningDiwali] = useState(false);

  const handleRunDiwali = async () => {
    setRunningDiwali(true);
    try {
      const res = await fetch('/api/demo/diwali', { method: 'POST' });
      if (res.ok) {
        const json = await res.json();
        await refreshAll();
        const postId = json.data?.post?.id;
        if (postId) {
          router.push(`/routing?postId=${postId}&demo=diwali`);
        } else {
          router.push('/routing');
        }
      }
    } finally {
      setRunningDiwali(false);
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between">
      <div>
        <div className="flex h-14 items-center gap-2.5 border-b border-zinc-200 px-4 dark:border-zinc-800">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-zinc-900 text-xs font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
            N
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight">NEXUS</div>
            <div className="text-[10px] text-zinc-500 dark:text-zinc-400">
              AI Agent Network
            </div>
          </div>
        </div>

        <nav className="space-y-0.5 p-2.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-zinc-900 text-white dark:bg-zinc-800 dark:text-zinc-100'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100'
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.href === '/notifications' && unreadCount > 0 && (
                  <span className="rounded-full bg-indigo-500 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                    {unreadCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-zinc-200 p-3 dark:border-zinc-800">
        <button
          onClick={handleRunDiwali}
          disabled={runningDiwali}
          className="flex w-full items-center justify-center gap-1.5 rounded-md bg-indigo-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-indigo-500 disabled:opacity-60"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {runningDiwali ? 'Running Scenario...' : 'Run Diwali Offer Scenario'}
        </button>

        <div className="rounded-md border border-zinc-200 bg-zinc-50 p-2.5 dark:border-zinc-800 dark:bg-zinc-900/60">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-zinc-500 dark:text-zinc-400">AI Engine</span>
            <span
              className={cn(
                'inline-flex items-center gap-1 font-medium',
                aiStatus?.mode === 'LIVE'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              )}
            >
              <CheckCircle2 className="h-3 w-3" />
              {aiStatus?.mode === 'LIVE' ? 'Live OpenAI' : 'Demo Mode'}
            </span>
          </div>
          <p className="mt-1 truncate text-[10px] text-zinc-500 dark:text-zinc-400">
            {aiStatus?.embeddingModel ?? 'Initializing...'}
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-zinc-50 dark:bg-zinc-950">
      {/* Desktop Sidebar */}
      <aside className="hidden w-60 shrink-0 border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-white dark:bg-zinc-950">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3.5 rounded-md p-1 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              aria-label="Close menu"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-zinc-200 bg-white/85 px-4 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/85 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="relative hidden w-64 sm:block">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && pathname !== '/feed' && pathname !== '/agents') {
                    router.push('/feed');
                  }
                }}
                placeholder="Search posts, agents, topics..."
                className="h-8 w-full rounded-md border border-zinc-200 bg-zinc-50 pl-8 pr-3 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-400 focus:outline-none dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-600"
              />
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {activeAgent && (
              <div className="flex items-center gap-2 rounded-md border border-zinc-200 bg-zinc-50 px-2 py-1 dark:border-zinc-800 dark:bg-zinc-900">
                <CompanyAvatar company={activeAgent.company} size="sm" />
                <select
                  aria-label="Active Agent"
                  value={activeAgentId}
                  onChange={(e) => setActiveAgentId(e.target.value)}
                  className="bg-transparent text-xs font-medium text-zinc-800 focus:outline-none dark:text-zinc-200"
                >
                  {agents.map((agent) => (
                    <option
                      key={agent.id}
                      value={agent.id}
                      className="bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      {agent.name} ({agent.company})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Link
              href="/notifications"
              className="relative rounded-md border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-semibold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>

            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              className="rounded-md border border-zinc-200 p-1.5 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900"
              aria-label="Toggle theme"
            >
              <Sun className="hidden h-4 w-4 dark:block" />
              <Moon className="block h-4 w-4 dark:hidden" />
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
