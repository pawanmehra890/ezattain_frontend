'use client';

import { useState, useCallback, useEffect, useRef } from 'react';
import { RefreshCw, CheckCircle, XCircle, Clock, AlertCircle, Play, Loader2, Timer, Building2 } from 'lucide-react';
import { triggerSync, SyncModule, SyncResult } from '@/lib/api/sync';
import { getShelters, Shelter } from '@/lib/api/shelters';
import { toast } from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import Modal from '@/components/Modal';

const SYNC_MODULES: { key: SyncModule; label: string; description: string; icon: string }[] = [
  { key: 'attendance', label: 'Attendance', description: 'Card punch-in/out records from biometric devices', icon: '🕐' },
  { key: 'departments', label: 'Departments', description: 'Department list and hierarchy', icon: '🏢' },
  { key: 'users', label: 'Staff Users', description: 'Staff/employee records from device API', icon: '👤' },
  { key: 'day-reports', label: 'Day Reports', description: 'Daily attendance summary reports', icon: '📅' },
  { key: 'month-reports', label: 'Month Reports', description: 'Monthly attendance summary reports', icon: '📆' },
  { key: 'leave-records', label: 'Leave Records', description: 'Staff leave and absence records', icon: '🗓️' },
];

type ModuleStatus = 'idle' | 'running' | 'success' | 'error' | 'rate-limited' | 'conflict';
interface ModuleState { status: ModuleStatus; message?: string; duration?: number; }

function toYmd(d: Date) { return d.toISOString().slice(0, 10); }

function classifyError(msg?: string): 'rate-limited' | 'conflict' | 'error' {
  if (!msg) return 'error';
  const m = msg.toLowerCase();
  if (m.includes('rate limit') || m.includes('too many requests') || m.includes('400005')) return 'rate-limited';
  if (m.includes('already running') || m.includes('conflict')) return 'conflict';
  return 'error';
}

function StatusIcon({ status }: { status: ModuleStatus }) {
  if (status === 'running') return <Loader2 size={18} className="animate-spin text-blue-500" />;
  if (status === 'success') return <CheckCircle size={18} className="text-green-500" />;
  if (status === 'rate-limited') return <Timer size={18} className="text-orange-500" />;
  if (status === 'conflict') return <AlertCircle size={18} className="text-yellow-500" />;
  if (status === 'error') return <XCircle size={18} className="text-red-500" />;
  return <Clock size={18} className="text-gray-400" />;
}

function StatusBadge({ status }: { status: ModuleStatus }) {
  const map: Record<ModuleStatus, { label: string; cls: string }> = {
    idle: { label: 'Idle', cls: 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400' },
    running: { label: 'Syncing…', cls: 'bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-300' },
    success: { label: 'Synced', cls: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300' },
    error: { label: 'Failed', cls: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300' },
    'rate-limited': { label: 'Rate Limited', cls: 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300' },
    conflict: { label: 'In Progress', cls: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300' },
  };
  const { label, cls } = map[status];
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${cls}`}>{label}</span>;
}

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
        <strong>Rate limit hit.</strong> The API is temporarily blocking requests.
        {remaining > 0
          ? <span> Please wait <strong>{remaining}s</strong> before retrying.</span>
          : <span> You can retry now.</span>}
      </div>
    </div>
  );
}

// ── Shelter selector (admin only) ─────────────────────────────────────────────
function ShelterSelector({
  shelters, loading, selectedId, onChange,
}: {
  shelters: Shelter[]; loading: boolean; selectedId: string; onChange: (id: string) => void;
}) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm">
      <div className="flex items-center gap-2 mb-3">
        <Building2 size={18} className="text-blue-500 shrink-0" />
        <h2 className="text-sm font-semibold text-gray-900 dark:text-white">Select Facility</h2>
        <span className="ml-1 text-xs text-red-500">*</span>
      </div>
      <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">
        As an admin or company user, choose which facility to sync. All modules will sync data for the selected facility only.
      </p>
      {loading ? (
        <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
          <Loader2 size={14} className="animate-spin" /> Loading facilities…
        </div>
      ) : (
        <select
          value={selectedId}
          onChange={e => onChange(e.target.value)}
          className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
        >
          <option value="">— Select a facility —</option>
          {shelters.map(s => (
            <option key={s._id} value={s._id}>{s.name}</option>
          ))}
        </select>
      )}
    </div>
  );
}

// ── Attendance date-range modal ────────────────────────────────────────────────
interface AttendanceDateModalProps {
  isOpen: boolean; syncing: boolean;
  onClose: () => void;
  onSubmit: (startdate: string, enddate: string) => void;
}

function AttendanceDateModal({ isOpen, syncing, onClose, onSubmit }: AttendanceDateModalProps) {
  const today = toYmd(new Date());
  const [startdate, setStartdate] = useState('');
  const [enddate, setEnddate] = useState(today);
  const [dateError, setDateError] = useState('');

  useEffect(() => {
    if (isOpen) { setStartdate(''); setEnddate(today); setDateError(''); }
  }, [isOpen, today]);

  const validate = (start: string, end: string): string => {
    if (!start) return 'Start date is required.';
    if (!end) return 'End date is required.';
    const s = new Date(start), e = new Date(end), todayDate = new Date(today);
    if (e > todayDate) return 'End date cannot be in the future.';
    if (s > e) return 'Start date must be before or equal to end date.';
    if ((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24) > 92)
      return 'Date range cannot exceed 3 months (~92 days).';
    return '';
  };

  const handleSubmit = () => {
    const err = validate(startdate, enddate);
    if (err) { setDateError(err); return; }
    onSubmit(startdate, enddate);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Sync Attendance"
      description="Choose the date range to pull attendance data. Maximum span is 3 months."
      maxWidth="sm" accent="blue"
      footer={
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} disabled={syncing}
            className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed">
            Cancel
          </button>
          <button type="button" onClick={handleSubmit} disabled={syncing || !!dateError || !startdate}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors shadow-sm">
            {syncing && <Loader2 size={14} className="animate-spin" />}
            {syncing ? 'Syncing…' : 'Start Sync'}
          </button>
        </div>
      }>
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Start Date <span className="text-red-500">*</span>
          </label>
          <input type="date" value={startdate} max={today}
            onChange={e => { setStartdate(e.target.value); setDateError(validate(e.target.value, enddate)); }}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            End Date <span className="text-red-500">*</span>
            <span className="ml-1 text-xs text-gray-400 font-normal">(defaults to today)</span>
          </label>
          <input type="date" value={enddate} min={startdate || undefined} max={today}
            onChange={e => { setEnddate(e.target.value); setDateError(validate(startdate, e.target.value)); }}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition" />
        </div>
        {dateError && (
          <p className="flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 rounded-lg px-3 py-2">
            <XCircle size={13} className="shrink-0" />{dateError}
          </p>
        )}
        {!dateError && startdate && enddate && (
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Syncing <strong>{startdate}</strong> → <strong>{enddate}</strong>
          </p>
        )}
      </div>
    </Modal>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────────
export default function SyncPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const isShelter = user?.role === 'shelter';
  const isCompany = user?.role === 'company';
  const isStaff = user?.role === 'staff' || user?.role === 'employee';
  const canAccessSync = isAdmin || isShelter || isCompany || isStaff;

  // Admin: shelter list + selected shelter
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [sheltersLoading, setSheltersLoading] = useState(false);
  const [selectedShelterId, setSelectedShelterId] = useState('');

  // Module states
  const [states, setStates] = useState<Record<SyncModule, ModuleState>>(
    Object.fromEntries(SYNC_MODULES.map(m => [m.key, { status: 'idle' }])) as Record<SyncModule, ModuleState>
  );
  const [attendanceModalOpen, setAttendanceModalOpen] = useState(false);
  const [attendanceSyncing, setAttendanceSyncing] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [rateLimitCountdown, setRateLimitCountdown] = useState<number | null>(null);
  const syncAllAbort = useRef(false);

  // Load shelters for admin and company (they can pick a facility)
  useEffect(() => {
    if (!isAdmin && !isCompany) return;
    setSheltersLoading(true);
    getShelters({ noPagination: true })
      .then(res => {
        const raw = res.data?.data;
        // ShelterApiResponse.data is Shelter | Shelter[] | { data: Shelter[]; total: number; ... }
        let list: Shelter[] = [];
        if (Array.isArray(raw)) {
          list = raw;
        } else if (raw && typeof raw === 'object' && Array.isArray((raw as any).data)) {
          list = (raw as any).data;
        } else if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
          list = [raw as Shelter];
        }
        setShelters(list);
        if (list.length === 1) setSelectedShelterId(list[0]._id); // auto-select if only one
      })
      .catch(() => toast.error('Failed to load facilities'))
      .finally(() => setSheltersLoading(false));
  }, [isAdmin]);

  // Effective shelterId: admin/company use picker, shelter/staff/company users may use JWT
  const effectiveShelterId = (isAdmin || isCompany) ? selectedShelterId : (user?.shelterId ?? '');
  const shelterRequired = (isAdmin || isCompany) && !selectedShelterId;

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

  // Build body — always include shelterId for admin, let backend ignore it for shelter users
  const buildBody = useCallback((extra?: Record<string, string>) => {
    const body: Record<string, string> = { ...extra };
    if (isAdmin && selectedShelterId) body.shelterId = selectedShelterId;
    return body;
  }, [isAdmin, selectedShelterId]);

  const handleAttendanceSync = useCallback(async (startdate: string, enddate: string) => {
    setAttendanceSyncing(true);
    const startedMs = Date.now();
    setStates(prev => ({ ...prev, attendance: { status: 'running' } }));
    const result = await triggerSync('attendance', buildBody({ startdate, enddate }));
    applyResult(result, startedMs);
    setAttendanceSyncing(false);
    setAttendanceModalOpen(false);
    if (result.status === 'success') toast.success(result.message || 'Attendance sync started');
  }, [applyResult, buildBody]);

  const handleSyncOne = useCallback(async (mod: SyncModule) => {
    const startedMs = Date.now();
    setStates(prev => ({ ...prev, [mod]: { status: 'running' } }));
    const result = await triggerSync(mod, buildBody());
    applyResult(result, startedMs);
  }, [applyResult, buildBody]);

  const handleSyncAll = useCallback(async () => {
    setSyncingAll(true);
    syncAllAbort.current = false;
    const today = toYmd(new Date());
    for (const mod of SYNC_MODULES) {
      if (syncAllAbort.current) break;
      const startedMs = Date.now();
      setStates(prev => ({ ...prev, [mod.key]: { status: 'running' } }));
      const extra: Record<string, string> = mod.key === 'attendance' ? { startdate: today, enddate: today } : {};
      const result = await triggerSync(mod.key, buildBody(extra));
      applyResult(result, startedMs);
      if (result.status === 'error' && classifyError(result.message) === 'rate-limited') break;
    }
    setSyncingAll(false);
  }, [applyResult, buildBody]);

  const anyRunning = Object.values(states).some(s => s.status === 'running');
  const isRateLimited = rateLimitCountdown !== null && rateLimitCountdown > 0;

  if (!canAccessSync) {
    return (
      <div className="flex items-center gap-3 p-6 bg-yellow-50 dark:bg-yellow-900/20 rounded-xl border border-yellow-200 dark:border-yellow-700 max-w-md mt-8 mx-auto">
        <AlertCircle size={20} className="text-yellow-500 shrink-0" />
        <p className="text-sm text-yellow-700 dark:text-yellow-300">Only administrators, company, and staff users can manage sync.</p>
      </div>
    );
  }

  const selectedShelterName = shelters.find(s => s._id === selectedShelterId)?.name;

  return (
    <div className="max-w-4xl mx-auto py-8 px-4 space-y-6">
      <AttendanceDateModal
        isOpen={attendanceModalOpen} syncing={attendanceSyncing}
        onClose={() => !attendanceSyncing && setAttendanceModalOpen(false)}
        onSubmit={handleAttendanceSync}
      />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <RefreshCw size={24} className="text-blue-500" />
            Sync
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Manually pull data from the biometric device into the local database.
          </p>
        </div>
        <button
          onClick={handleSyncAll}
          disabled={anyRunning || syncingAll || isRateLimited || shelterRequired}
          title={shelterRequired ? 'Please select a facility first' : undefined}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium transition-colors"
        >
          {syncingAll ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
          {syncingAll ? 'Syncing…' : 'Sync All'}
        </button>
      </div>

      {/* Admin shelter selector */}
      {(isAdmin || isCompany) && (
        <ShelterSelector
          shelters={shelters}
          loading={sheltersLoading}
          selectedId={selectedShelterId}
          onChange={id => {
            setSelectedShelterId(id);
            // Reset module states when facility changes
            setStates(Object.fromEntries(SYNC_MODULES.map(m => [m.key, { status: 'idle' }])) as Record<SyncModule, ModuleState>);
          }}
        />
      )}

      {/* Rate limit banner */}
      {rateLimitCountdown !== null && (
        <RateLimitBanner seconds={rateLimitCountdown} onDone={() => setRateLimitCountdown(null)} />
      )}

      {/* Info / facility banner */}
      {rateLimitCountdown === null && (
        <div className="flex items-start gap-3 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl border border-blue-200 dark:border-blue-700">
          <AlertCircle size={18} className="text-blue-500 mt-0.5 shrink-0" />
          <p className="text-sm text-blue-700 dark:text-blue-300">
            Sync runs sequentially — each module waits for the previous one to finish to avoid rate limits.
            {isAdmin && selectedShelterName && (
              <span className="block mt-1">
                Syncing facility: <strong>{selectedShelterName}</strong>
              </span>
            )}
            {(isShelter || isStaff) && (
              <span className="block mt-1">
                As a facility user, syncs will only fetch data for <strong>your facility</strong>.
              </span>
            )}
          </p>
        </div>
      )}

      {/* Must-select warning for admin */}
      {isAdmin && !selectedShelterId && !sheltersLoading && (
        <div className="flex items-center gap-3 p-4 bg-yellow-50 dark:bg-yellow-900/20 rounded-xl border border-yellow-200 dark:border-yellow-700">
          <AlertCircle size={18} className="text-yellow-500 shrink-0" />
          <p className="text-sm text-yellow-700 dark:text-yellow-300">
            Please select a facility above before syncing.
          </p>
        </div>
      )}

      {/* Module cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        {SYNC_MODULES.map(mod => {
          const state = states[mod.key];
          const isRunning = state.status === 'running';
          const isModRL = state.status === 'rate-limited';
          const isConflict = state.status === 'conflict';
          const isAttendance = mod.key === 'attendance';
          const disabled = anyRunning || isRateLimited || shelterRequired;

          return (
            <div key={mod.key}
              className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 flex flex-col gap-3 shadow-sm">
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

              {state.message && state.status !== 'idle' && state.status !== 'running' && (
                <p className={`text-xs rounded-lg px-3 py-2 leading-relaxed ${isModRL ? 'bg-orange-50 text-orange-700 dark:bg-orange-900/20 dark:text-orange-300' :
                    isConflict ? 'bg-yellow-50 text-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-300' :
                      state.status === 'error' ? 'bg-red-50 text-red-600 dark:bg-red-900/20 dark:text-red-400' :
                        'bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400'
                  }`}>
                  {isModRL ? '⏱ Rate limited — wait for the countdown, then retry.' : state.message}
                  {state.duration !== undefined && state.status === 'success' && (
                    <span className="ml-1 opacity-70">({state.duration}s)</span>
                  )}
                </p>
              )}

              {isAttendance && state.status === 'idle' && (
                <p className="text-xs text-gray-400 dark:text-gray-500">
                  You will be asked to choose a date range (max 3 months).
                </p>
              )}

              <button
                onClick={() => isAttendance ? setAttendanceModalOpen(true) : handleSyncOne(mod.key)}
                disabled={disabled}
                title={shelterRequired ? 'Select a facility first' : undefined}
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
