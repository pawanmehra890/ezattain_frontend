'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { toLocaleStringInTimezone } from '@/lib/utils/timezone';
import { formatFacilityDisplay, formatFacilityFromRecord } from '@/lib/utils/facilityDisplay';
import {
    getLoginOtpLogs,
    getApiSyncLogs,
    type LoginOtpLog,
    type ApiSyncLog,
    type OtpLogsPagination,
    type ApiSyncLogsPagination,
} from '@/lib/api/logs';
import Pagination from '@/components/Pagination';
import { RefreshCw, Copy, Check } from 'lucide-react';

type Tab = 'otp' | 'sync';

const PAGE_LIMIT = 10;

const SYNC_MODULES = [
    'ATTENDANCE',
    'DEPARTMENTS',
    'USERS',
    'LEAVE_RECORDS',
    'DAY_REPORTS',
    'MONTH_REPORTS',
];

// ── tiny JSON pretty-print modal ────────────────────────────────────────────
function JsonModal({ title, data, onClose }: { title: string; data: unknown; onClose: () => void }) {
    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60"
            onClick={onClose}
        >
            <div
                className="relative bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-full max-w-2xl mx-4 max-h-[80vh] flex flex-col"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between px-5 py-3 border-b border-gray-200 dark:border-gray-700">
                    <h3 className="text-sm font-semibold text-gray-900 dark:text-white">{title}</h3>
                    <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 text-xl leading-none">&times;</button>
                </div>
                <pre className="overflow-auto p-5 text-xs text-gray-800 dark:text-gray-200 font-mono leading-relaxed">
                    {JSON.stringify(data, null, 2)}
                </pre>
            </div>
        </div>
    );
}

// ── copy-to-clipboard hook ───────────────────────────────────────────────────
function useCopy(timeoutMs = 1500) {
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const copy = (text: string, key: string) => {
        navigator.clipboard.writeText(text).then(() => {
            setCopiedKey(key);
            setTimeout(() => setCopiedKey(k => k === key ? null : k), timeoutMs);
        });
    };
    return { copiedKey, copy };
}

// Inline icon-only copy button
function CopyBtn({ text, copyKey, copiedKey, onCopy }: {
    text: string; copyKey: string;
    copiedKey: string | null; onCopy: (t: string, k: string) => void;
}) {
    const copied = copiedKey === copyKey;
    return (
        <button
            onClick={(e) => { e.stopPropagation(); onCopy(text, copyKey); }}
            title={copied ? 'Copied!' : 'Copy'}
            className={`inline-flex items-center justify-center w-5 h-5 rounded transition-colors shrink-0 ${
                copied
                    ? 'text-green-500'
                    : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
            }`}
        >
            {copied ? <Check size={12} /> : <Copy size={12} />}
        </button>
    );
}

export default function LogsPage() {
    const { user } = useAuth();
  const timezone = useTimezone();

    if (user && user.role !== 'admin') {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <p className="text-gray-500 dark:text-gray-400 text-lg">
                    You do not have permission to view this page.
                </p>
            </div>
        );
    }

    const [activeTab, setActiveTab] = useState<Tab>('otp');

    // ── OTP Logs state ────────────────────────────────────────────────────────
    const [otpLogs, setOtpLogs] = useState<LoginOtpLog[]>([]);
    const [otpLoading, setOtpLoading] = useState(false);
    const [otpSearch, setOtpSearch] = useState('');
    const [otpPage, setOtpPage] = useState(1);
    const [otpPagination, setOtpPagination] = useState<OtpLogsPagination | null>(null);

    // ── Sync Logs state ───────────────────────────────────────────────────────
    const [syncLogs, setSyncLogs] = useState<ApiSyncLog[]>([]);
    const [syncLoading, setSyncLoading] = useState(false);
    const [syncPage, setSyncPage] = useState(1);
    const [syncPagination, setSyncPagination] = useState<ApiSyncLogsPagination | null>(null);
    const [syncModule, setSyncModule] = useState('');
    const [syncStatus, setSyncStatus] = useState('');
    const [modal, setModal] = useState<{ title: string; data: unknown } | null>(null);
    const { copiedKey, copy } = useCopy();

    // ── Fetchers ──────────────────────────────────────────────────────────────
    const fetchOtpLogs = async (opts?: { page?: number }) => {
        setOtpLoading(true);
        const page = opts?.page ?? otpPage;
        try {
            const res = await getLoginOtpLogs(page, PAGE_LIMIT);
            if (res.error) { toast.error(res.error); return; }
            setOtpLogs(res.data?.data ?? []);
            setOtpPagination(res.data?.pagination ?? null);
            setOtpPage(res.data?.pagination?.page ?? page);
        } catch { toast.error('Failed to fetch login OTP logs'); }
        finally { setOtpLoading(false); }
    };

    const fetchSyncLogs = async (opts?: { page?: number }) => {
        setSyncLoading(true);
        const page = opts?.page ?? syncPage;
        try {
            const res = await getApiSyncLogs({ page, limit: PAGE_LIMIT, module: syncModule || undefined, status: syncStatus || undefined });
            if (res.error) { toast.error(res.error); return; }
            setSyncLogs(res.data?.data ?? []);
            setSyncPagination(res.data?.pagination ?? null);
            setSyncPage(res.data?.pagination?.page ?? page);
        } catch { toast.error('Failed to fetch API sync logs'); }
        finally { setSyncLoading(false); }
    };

    useEffect(() => {
        if (activeTab === 'otp') fetchOtpLogs({ page: 1 });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeTab]);

    useEffect(() => {
        if (activeTab === 'sync') { setSyncPage(1); fetchSyncLogs({ page: 1 }); }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [syncModule, syncStatus, activeTab]);

    const filteredOtpLogs = otpLogs.filter((log) => {
        const q = otpSearch.toLowerCase();
        if (!q) return true;
        return (
            log.email?.toLowerCase().includes(q) ||
            log.role?.toLowerCase().includes(q) ||
            log.shelterName?.toLowerCase().includes(q) ||
            log.shelterCode?.toLowerCase().includes(q)
        );
    });

    // ── Helpers ────────────────────────────────────────────────────────────────
    const statusBadge = (status: string) => {
        const s = status?.toUpperCase();
        if (s === 'SUCCESS') return <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">Success</span>;
        if (s === 'FAILURE') return <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">Failure</span>;
        return <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">{status || '-'}</span>;
    };

    const roleBadge = (role: string) => {
        const colors: Record<string, string> = {
            admin: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
            shelter: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
            employee: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
            team_member: 'bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200',
        };
        return <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${colors[role] ?? 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-200'}`}>{role}</span>;
    };

    const jsonBtn = (label: string, data: unknown) => {
        if (!data || (typeof data === 'object' && Object.keys(data as object).length === 0)) return <span className="text-gray-400 dark:text-gray-600">—</span>;
        return (
            <button
                onClick={() => setModal({ title: label, data })}
                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 transition-colors"
            >
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" /></svg>
                View
            </button>
        );
    };

    const fmtDuration = (ms: number | null | undefined) => {
        if (ms == null) return '-';
        if (ms < 1000) return `${ms}ms`;
        return `${(ms / 1000).toFixed(1)}s`;
    };

    return (
        <div>
            {modal && <JsonModal title={modal.title} data={modal.data} onClose={() => setModal(null)} />}

            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Logs</h1>
                <p className="text-gray-600 dark:text-gray-400">View system and authentication log records</p>
            </div>

            {/* Tabs */}
            <div className="flex gap-1 mb-6 border-b border-gray-200 dark:border-gray-700">
                {(['otp', 'sync'] as Tab[]).map((tab) => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        className={`px-5 py-2.5 text-sm font-medium rounded-t-md transition-colors ${
                            activeTab === tab
                                ? 'bg-white dark:bg-gray-800 border border-b-white dark:border-gray-700 dark:border-b-gray-800 text-blue-600 dark:text-blue-400 -mb-px'
                                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                        }`}
                    >
                        {tab === 'otp' ? 'Login OTP Logs' : 'API Sync Logs'}
                    </button>
                ))}
            </div>

            {/* ── OTP LOGS ───────────────────────────────────────────────── */}
            {activeTab === 'otp' && (
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                    <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div className="relative flex-1 max-w-md">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                            </div>
                            <input type="text" placeholder="Search by email, role, shelter…" value={otpSearch}
                                onChange={(e) => setOtpSearch(e.target.value)}
                                className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 outline-none"
                            />
                        </div>
                        <span className="text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                            {otpPagination ? `${otpPagination.total} record${otpPagination.total !== 1 ? 's' : ''} · Page ${otpPage} of ${otpPagination.totalPages}` : ''}
                        </span>
                    </div>
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead>
                                <tr className="bg-gray-50 dark:bg-gray-700/50">
                                    {['S.No', 'OTP', 'Email', 'Role', 'Shelter', 'Shelter Code', 'Verified At'].map(h => (
                                        <th key={h} className="px-5 py-3 text-left text-xs font-bold tracking-wider text-gray-600 dark:text-gray-300">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                {otpLoading ? (
                                    <tr><td colSpan={7} className="px-5 py-8 text-center text-gray-500 dark:text-gray-400">
                                        <svg className="animate-spin h-6 w-6 mx-auto mb-2" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>Loading…
                                    </td></tr>
                                ) : filteredOtpLogs.length === 0 ? (
                                    <tr><td colSpan={7} className="px-5 py-8 text-center text-gray-500 dark:text-gray-400">No login OTP logs found</td></tr>
                                ) : filteredOtpLogs.map((log, i) => (
                                    <tr key={log.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/40">
                                        <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">{(otpPage - 1) * PAGE_LIMIT + i + 1}</td>
                                        <td className="px-5 py-4 text-sm font-mono font-semibold tracking-widest text-gray-900 dark:text-white">{log.otp || '-'}</td>
                                        <td className="px-5 py-4 text-sm font-medium text-gray-900 dark:text-white">{log.email}</td>
                                        <td className="px-5 py-4 text-sm">{roleBadge(log.role)}</td>
                                        <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">{formatFacilityDisplay(log.shelterName, log.shelterCode)}</td>
                                        <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">{log.shelterCode || '-'}</td>
                                        <td className="px-5 py-4 text-sm text-gray-600 dark:text-gray-400">{log.verifiedAt ? toLocaleStringInTimezone(log.verifiedAt, timezone) : '-'}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                    {otpPagination && otpPagination.total > PAGE_LIMIT && (
                        <Pagination currentPage={otpPage} total={otpPagination.total} pageSize={PAGE_LIMIT}
                            onPageChange={(page) => { setOtpPage(page); fetchOtpLogs({ page }); }} />
                    )}
                </div>
            )}

            {/* ── SYNC LOGS ─────────────────────────────────────────────── */}
            {activeTab === 'sync' && (
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                    {/* Toolbar */}
                    <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap items-center gap-3">
                        <select value={syncModule} onChange={(e) => setSyncModule(e.target.value)}
                            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 outline-none">
                            <option value="">All Modules</option>
                            {SYNC_MODULES.map((m) => <option key={m} value={m}>{m.replace('_', ' ')}</option>)}
                        </select>
                        <select value={syncStatus} onChange={(e) => setSyncStatus(e.target.value)}
                            className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 outline-none">
                            <option value="">All Statuses</option>
                            {['SUCCESS', 'FAILURE'].map((s) => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <span className="text-sm text-gray-500 dark:text-gray-400 ml-auto whitespace-nowrap">
                            {syncPagination ? `${syncPagination.total} record${syncPagination.total !== 1 ? 's' : ''} · Page ${syncPage} of ${syncPagination.totalPages}` : ''}
                        </span>
                        <button
                            onClick={() => fetchSyncLogs({ page: syncPage })}
                            disabled={syncLoading}
                            title="Refresh logs"
                            className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-md border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                        >
                            <RefreshCw size={14} className={syncLoading ? 'animate-spin' : ''} />
                            Refresh
                        </button>
                    </div>

                    {/* Table */}
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-gray-50 dark:bg-gray-700/50">
                                    {['#', 'Module', 'Status', 'Records', 'Duration', 'Shelter', 'Triggered By', 'URL', 'Request', 'Response', 'Error', 'Started At'].map(h => (
                                        <th key={h} className="px-4 py-3 text-left text-xs font-bold tracking-wider text-gray-600 dark:text-gray-300 whitespace-nowrap">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                {syncLoading ? (
                                    <tr><td colSpan={12} className="px-5 py-8 text-center text-gray-500 dark:text-gray-400">
                                        <svg className="animate-spin h-6 w-6 mx-auto mb-2" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>Loading…
                                    </td></tr>
                                ) : syncLogs.length === 0 ? (
                                    <tr><td colSpan={12} className="px-5 py-8 text-center text-gray-500 dark:text-gray-400">No API sync logs found</td></tr>
                                ) : syncLogs.map((log, i) => (
                                    <tr key={log.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/40 align-top">
                                        <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{(syncPage - 1) * PAGE_LIMIT + i + 1}</td>
                                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-white whitespace-nowrap">
                                            <span className="inline-flex px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-xs font-mono">
                                                {log.module}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">{statusBadge(log.status)}</td>
                                        <td className="px-4 py-3 text-gray-600 dark:text-gray-400 text-center">
                                            {log.recordsCount != null ? log.recordsCount : '-'}
                                        </td>
                                        <td className="px-4 py-3 text-gray-600 dark:text-gray-400 whitespace-nowrap">
                                            {fmtDuration(log.durationMs)}
                                        </td>
                                        <td className="px-4 py-3 max-w-[160px]">
                                            {log.shelterName
                                                ? <span className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate block" title={formatFacilityFromRecord(log)}>{formatFacilityFromRecord(log)}</span>
                                                : log.shelterId
                                                    ? <span className="text-xs font-mono text-gray-400 dark:text-gray-500 truncate block" title={log.shelterId}>{log.shelterId}</span>
                                                    : <span className="text-gray-400 dark:text-gray-600">—</span>}
                                        </td>
                                        <td className="px-4 py-3 max-w-[160px]">
                                            {log.userName
                                                ? <span className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate block" title={log.userId || ''}>{log.userName}</span>
                                                : log.userId
                                                    ? <span className="text-xs font-mono text-gray-400 dark:text-gray-500 truncate block" title={log.userId}>{log.userId}</span>
                                                    : <span className="text-xs italic text-gray-400 dark:text-gray-600">cron</span>}
                                        </td>
                                        <td className="px-4 py-3 max-w-[280px]">
                                            {log.url ? (
                                                <span className="flex items-center gap-1">
                                                    <span className="block text-xs text-gray-500 dark:text-gray-400 font-mono truncate" title={log.url}>
                                                        {log.url}
                                                    </span>
                                                    <CopyBtn text={log.url} copyKey={`url-${log.id}`} copiedKey={copiedKey} onCopy={copy} />
                                                </span>
                                            ) : <span className="text-gray-400 dark:text-gray-600">—</span>}
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className="flex items-center gap-1.5">
                                                {jsonBtn('Request Payload', log.requestPayload)}
                                                {log.requestPayload && Object.keys(log.requestPayload).length > 0 && (
                                                    <CopyBtn text={JSON.stringify(log.requestPayload, null, 2)} copyKey={`req-${log.id}`} copiedKey={copiedKey} onCopy={copy} />
                                                )}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3">
                                            <span className="flex items-center gap-1.5">
                                                {jsonBtn('Response Body', log.responseBody)}
                                                {log.responseBody && Object.keys(log.responseBody).length > 0 && (
                                                    <CopyBtn text={JSON.stringify(log.responseBody, null, 2)} copyKey={`res-${log.id}`} copiedKey={copiedKey} onCopy={copy} />
                                                )}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-red-600 dark:text-red-400 max-w-[180px]">
                                            {log.errorMessage
                                                ? <span className="flex items-center gap-1">
                                                    <span className="block truncate text-xs" title={log.errorMessage}>{log.errorMessage}</span>
                                                    <CopyBtn text={log.errorMessage} copyKey={`err-${log.id}`} copiedKey={copiedKey} onCopy={copy} />
                                                  </span>
                                                : <span className="text-gray-400 dark:text-gray-600">—</span>}
                                        </td>
                                        <td className="px-4 py-3 text-gray-600 dark:text-gray-400 whitespace-nowrap text-xs">
                                            {log.startTime ? toLocaleStringInTimezone(log.startTime, timezone) : '-'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {syncPagination && syncPagination.total > PAGE_LIMIT && (
                        <Pagination currentPage={syncPage} total={syncPagination.total} pageSize={PAGE_LIMIT}
                            onPageChange={(page) => { setSyncPage(page); fetchSyncLogs({ page }); }} />
                    )}
                </div>
            )}
        </div>
    );
}
