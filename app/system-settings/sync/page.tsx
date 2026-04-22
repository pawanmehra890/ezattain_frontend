'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { RefreshCw, CheckCircle, XCircle, Clock, AlertCircle, Play, Loader2, Timer } from 'lucide-react';
import { triggerSync, SyncModule, SyncResult } from '@/lib/api/sync';
import { useAuth } from '@/contexts/AuthContext';

const SYNC_MODULES: { key: SyncModule; label: string; description: string; icon: string }[] = [
  { key: 'attendance',    label: 'Attendance',    description: 'Card punch-in/out records from biometric devices', icon: '🕐' },
  { key: 'departments',   label: 'Departments',   description: 'Department list and hierarchy',                    icon: '🏢' },
  { key: 'users',         label: 'Staff Users',   description: 'Staff/employee records from device API',           icon: '👤' },
  { key: 'day-reports',   label: 'Day Reports',   description: 'Daily attendance summary reports',                 icon: '📅' },
  { key: 'month-reports', label: 'Month Reports', description: 'Monthly attendance summary reports',               icon: '📆' },
  { key: 'leave-records', label: 'Leave Records', description: 'Staff leave and absence records',                  icon: '🗓️' },
];

type ModuleStatus = 'idle' | 'running' | 'success' | 'error' | 'rate-limited' | 'conflict';

interface ModuleState {
  status: ModuleStatus;
  message?: string;
  duration?: number;
}

// Detect error type from message string
function classifyError(message?: string): 'rate-limited' | 'conflict' | 'error' {
  if (!message) return 'error';
  const m = message.toLowerCase();
  if (m.includes('rate limit') || m.includes('too many requests') || m.includes('400005')) return 'rate-limited';
  if (m.includes('already running') || m.includes('conflict')) return 'conflict';
  return 'error';
}

function StatusIcon({ status }: { status: ModuleStatus }) {
  if (status === 'running')      return <Loader2 size={18} className="animate-spin text-blue-500" />;
  if (status === 'success')      return <CheckCircle size={18} className="text-green-500" />;
  if (status === 'rate-limited') return <Timer size={18} className="text-orange-500" />;
  if (status === 'conflict')     return <AlertCircle size={18} className="text-yellow-500" />;
  if (status === 'error')        return <XCircle size={18} className="text-red-500" />;
  return <Clock size={18} className="text-gray-400" />;
}

function StatusBadge({ status }: { status: ModuleStatus }) {
  const map: Record<ModuleStatus, { label: string; cls: string }> = {
    idle:          { label: 'Idle',        cls: 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400' },
    running:       { label: 'Syncing…',    cls: 'bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-300' },
    success:       { label: 'Synced',      cls: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300' },
    error:         { label: 'Failed',      cls: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300' },
    'rate-limited':{ label: 'Rate Limited',cls: 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300' },
    conflict:      { label: 'In Progress', cls: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300' },
  };
  const { label, cls } = map[status];
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>
      {label}
    </span>
  );
}

// Global rate-limit countdown — shown at top when any module hits 429
function RateLimitBanner({ seconds, onDone }: { seconds: number; onDone: () => void }) {
  const [remaining, setRemaining] = useState(seconds);
  useEffect(() => {
    if (remaining <= 0) { onDone(); return; }
    const t = setTimeout(() => setRemaining(r => r - 1), 1000);
    return () => clearTimeout(t);
  }, [remaining, onDone]);
  return (
    <div className="flex items-start gap-3 p-4 bg-orange-50 dark:bg-orange-900/20 rounded-xl border border-orange-200 dark:border-orange-700">
      <Timer size={18} className="text-orange-500 mt-0.5 shrink-0" />
      <div className="text-sm text-orange-700 dark:text-orange-300">
        <strong>Yunatt rate limit hit.</strong> The device API is temporarily blocking requests.
        {remaining > 0
          ? <span> Please wait <strong>{remaining}s</strong> before retrying.</span>
          : <span> You can retry now.</span>
        }
      </div>
    </div>
  );
}

export default function SyncPage() {
  const { user } = useAuth();
  const [states, setStates] = useState<Record<SyncModule, ModuleState>>(
    Object.fromEntries(SYNC_MODULES.map(m => [m.key, { status: 'idle' }])) as Record<SyncModule, ModuleState>
  );
  const [syncingAll, setSyncingAll] = useState(false);
  const [rateLimitCountdown, setRateLimitCountdown] = useState<number | null>(null);
  const syncAllAbort = useRef(false);

  const applyResult = useCallback((result: SyncResult, startedMs: number) => {
    const errType = result.status === 'error' ? classifyError(result.message) : null;
    const status: ModuleStatus = result.status === 'success' ? 'success' : (errType ?? 'error');
    if (status === 'rate-limited') setRateLimitCountdown(125);
    setStates(prev => ({
      ...prev,
      [result.module]: {
        status,
        message: result.message,
        duration: result.status === 'success' ? Math.round((Date.now() - startedMs) / 1000) : undefined,
      },
    }));
  }, []);

  const handleSyncOne = useCallback(async (mod: SyncModule) => {
    const startedMs = Date.now();
    setStates(prev => ({ ...prev, [mod]: { status: 'running' } }));
    const result = await triggerSync(mod);
    applyResult(result, startedMs);
  }, [applyResult]);

  // Sequential Sync All — avoids hammering Yunatt with 6 parallel requests
  const handleSyncAll = useCallback(async () => {
    setSyncingAll(true);
    syncAllAbort.current = false;
    for (const mod of SYNC_MODULES) {
      if (syncAllAbort.current) break;
      const startedMs = Date.now();
      setStates(prev => ({ ...prev, [mod.key]: { status: 'running' } }));
      const result = await triggerSync(mod.key);
      applyResult(result, startedMs);
      // If rate-limited, stop the chain — no point hitting the next module
      if (result.status === 'error' && classifyError(result.message) === 'rate-limited') {
        // Mark remaining idle modules as idle (they weren't touched)
        break;
      }
    }
    setSyncingAll(false);
  }, [applyResult]);

  const anyRunning = Object.values(states).some(s => s.status === 'running');
  const isAdmin = user?.role === 'admin';
  const isShelter = user?.role === 'shelter';
  const canAccessSync = isAdmin || isShelter;
  const isRateLimited = rateLimitCountdown !== null && rateLimitCountdown > 0;

  if (!canAccessSync) {
    return (
      <div className="flex items-center gap-3 p-6 bg-yellow-50 dark:bg-yellow-900/20 rounded-xl border border-yellow-200 dark:border-yellow-700 max-w-md mt-8 mx-auto">
        <AlertCircle size={20} className="text-yellow-500 shrink-0" />
        <p className="text-sm text-yellow-700 dark:text-yellow-300">Only administrators can manage Yunatt sync.</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <RefreshCw size={24} className="text-blue-500" />
            Yunatt Sync
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Manually pull data from the Yunatt biometric device API into the local database.
          </p>
        </div>
        <button
          onClick={handleSyncAll}
          disabled={anyRunning || syncingAll || isRateLimited}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
        >
          {syncingAll ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
          {syncingAll ? 'Syncing…' : 'Sync All'}
        </button>
      </div>

      {/* Rate limit banner */}
      {rateLimitCountdown !== null && (
        <RateLimitBanner
          seconds={rateLimitCountdown}
          onDone={() => setRateLimitCountdown(null)}
        />
      )}

      {/* Info banner */}
      {rateLimitCountdown === null && (
        <div className="flex items-start gap-3 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-700">
          <AlertCircle size={18} className="text-blue-500 mt-0.5 shrink-0" />
          <p className="text-sm text-blue-700 dark:text-blue-300">
            Sync runs sequentially — each module waits for the previous one to finish to avoid rate limits.
            {isShelter && (
              <span className="block mt-1">
                As a facility user, syncs will only fetch data for <strong>your facility</strong>.
              </span>
            )}
          </p>
        </div>
      )}

      {/* Module cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        {SYNC_MODULES.map(mod => {
          const state = states[mod.key];
          const isRunning = state.status === 'running';
          const isModuleRateLimited = state.status === 'rate-limited';
          const isConflict = state.status === 'conflict';
          return (
            <div
              key={mod.key}
              className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 flex flex-col gap-3 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xl">{mod.icon}</span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold text-gray-900 dark:text-white text-sm">{mod.label}</h3>
                      <StatusBadge status={state.status} />
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{mod.description}</p>
                  </div>
                </div>
                <StatusIcon status={state.status} />
              </div>

              {/* Result message */}
              {state.message && state.status !== 'idle' && state.status !== 'running' && (
                <p className={`text-xs rounded-lg px-3 py-2 leading-relaxed ${
                  isModuleRateLimited
                    ? 'bg-orange-50 text-orange-700 dark:bg-orange-900/20 dark:text-orange-300'
                    : isConflict
                    ? 'bg-yellow-50 text-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-300'
                    : state.status === 'error'
                    ? 'bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400'
                    : 'bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400'
                }`}>
                  {isModuleRateLimited ? '⏱ Rate limited — wait for the countdown, then retry.' : state.message}
                  {state.duration !== undefined && state.status === 'success' && (
                    <span className="ml-1 opacity-70">({state.duration}s)</span>
                  )}
                </p>
              )}

              {/* Sync button */}
              <button
                onClick={() => handleSyncOne(mod.key)}
                disabled={anyRunning || isRateLimited}
                className="mt-auto flex items-center justify-center gap-2 w-full py-2 rounded-lg border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed text-sm text-gray-700 dark:text-gray-300 font-medium transition-colors"
              >
                {isRunning ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />}
                {isRunning ? 'Syncing…' : `Sync ${mod.label}`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
