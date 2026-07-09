'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import { getAuditLogs, AuditLog } from '@/lib/api/auditLogs';
import Pagination from '@/components/Pagination';
import { toLocaleStringInTimezone } from '@/lib/utils/timezone';
import { Check, Copy } from 'lucide-react';

const PAGE_LIMIT = 20;

function CopyBtn({ text, copyKey, copiedKey, onCopy }: {
    text: string; copyKey: string;
    copiedKey: string | null; onCopy: (text: string, key: string) => void;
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

export default function AuditLogsPage() {
    const { user, isAuthenticated, isLoading } = useAuth();
    const router = useRouter();

    const [logs, setLogs] = useState<AuditLog[]>([]);
    const [loading, setLoading] = useState(true);
    const [page, setPage] = useState(1);
    const [pagination, setPagination] = useState({ total: 0, totalPages: 0 });
    const [timezone, setTimezone] = useState('Asia/Kolkata');
    const [copiedKey, setCopiedKey] = useState<string | null>(null);

    // Modal state
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalTitle, setModalTitle] = useState('');
    const [modalData, setModalData] = useState<any>(null);

    // Only Admins can access
    useEffect(() => {
        if (isLoading) return;
        if (!isAuthenticated) {
            router.push('/');
            return;
        }
        if (user?.role !== 'admin') {
            toast.error('Unauthorized access');
            router.push('/dashboard');
            return;
        }

        const tz = localStorage.getItem('companyTimezone');
        if (tz) setTimezone(tz);

        fetchLogs(1);
    }, [isAuthenticated, isLoading, user, router]);

    const fetchLogs = async (pageNum: number) => {
        setLoading(true);
        const { data, error } = await getAuditLogs({ page: pageNum, limit: PAGE_LIMIT });
        if (error) {
            toast.error(error);
        } else if (data) {
            setLogs(data.data);
            setPagination({ total: data.pagination.total, totalPages: data.pagination.totalPages });
            setPage(pageNum);
        }
        setLoading(false);
    };

    const copy = (key: string, text: string) => {
        navigator.clipboard.writeText(text);
        setCopiedKey(key);
        setTimeout(() => setCopiedKey(null), 2000);
        toast.success('Copied to clipboard');
    };

    const openModal = (title: string, data: any) => {
        setModalTitle(title);
        setModalData(data);
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setModalData(null);
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <svg className="animate-spin h-8 w-8 text-gray-500" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>
            </div>
        );
    }

    if (!isAuthenticated || user?.role !== 'admin') {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <p className="text-gray-500 dark:text-gray-400 text-lg">
                    You do not have permission to view this page.
                </p>
            </div>
        );
    }

    const renderJsonBtn = (title: string, data: any, logId: string, colName: string) => {
        if (!data || Object.keys(data).length === 0) {
            return <span className="text-gray-400 dark:text-gray-600">—</span>;
        }
        return (
            <button
                onClick={() => openModal(title, data)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-400 dark:hover:bg-blue-900/50 rounded-md transition-colors"
            >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
                View
            </button>
        );
    };

    return (
        <div className="p-4 sm:p-8 space-y-6 max-w-[1600px] mx-auto w-full">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Audit Logs</h1>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">View system changes and API activity</p>
                </div>
                <button 
                    onClick={() => fetchLogs(page)} 
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-white border border-gray-200 rounded-lg hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:hover:bg-gray-700 text-gray-900 dark:text-white transition-colors"
                >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                    Refresh
                </button>
            </div>

            <div className="bg-white dark:bg-gray-800 shadow-sm rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="bg-gray-50 dark:bg-gray-700/50">
                                {['#', 'Module / Action', 'Username', 'Old Data', 'New Data', 'Payload', 'Response', 'Created On'].map(h => (
                                    <th key={h} className="px-4 py-3 text-left text-xs font-bold tracking-wider text-gray-600 dark:text-gray-300 whitespace-nowrap">{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                            {loading ? (
                                <tr><td colSpan={8} className="px-5 py-8 text-center text-gray-500 dark:text-gray-400">
                                    <svg className="animate-spin h-6 w-6 mx-auto mb-2" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>Loading…
                                </td></tr>
                            ) : logs.length === 0 ? (
                                <tr><td colSpan={8} className="px-5 py-8 text-center text-gray-500 dark:text-gray-400">No audit logs found</td></tr>
                            ) : logs.map((log, i) => (
                                <tr key={log.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/40 align-top">
                                    <td className="px-4 py-4 text-gray-500 dark:text-gray-400 text-sm">{(page - 1) * PAGE_LIMIT + i + 1}</td>
                                    <td className="px-4 py-4">
                                        <div className="flex flex-col gap-1">
                                            <span className="inline-flex px-2 py-0.5 rounded w-fit bg-gray-100 dark:bg-gray-700 text-xs font-mono text-gray-800 dark:text-gray-200">
                                                {log.module}
                                            </span>
                                            <span className="text-xs font-semibold text-gray-600 dark:text-gray-400">
                                                {log.action}
                                            </span>
                                        </div>
                                    </td>
                                    <td className="px-4 py-4 max-w-[160px]">
                                        {log.username ? (
                                            <span className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate block" title={log.userId || ''}>{log.username}</span>
                                        ) : log.userId ? (
                                            <span className="text-xs font-mono text-gray-400 dark:text-gray-500 truncate block" title={log.userId}>{log.userId}</span>
                                        ) : (
                                            <span className="text-gray-400 dark:text-gray-600">—</span>
                                        )}
                                    </td>
                                    <td className="px-4 py-4">
                                        {renderJsonBtn('Old Data', log.oldData, log.id, 'old')}
                                    </td>
                                    <td className="px-4 py-4">
                                        {renderJsonBtn('New Data', log.newData, log.id, 'new')}
                                    </td>
                                    <td className="px-4 py-4">
                                        {renderJsonBtn('Payload', log.payload, log.id, 'payload')}
                                    </td>
                                    <td className="px-4 py-4">
                                        {renderJsonBtn('Response', log.response, log.id, 'res')}
                                    </td>
                                    <td className="px-4 py-4 text-gray-600 dark:text-gray-400 whitespace-nowrap text-sm">
                                        {log.createdAt ? toLocaleStringInTimezone(log.createdAt, timezone) : '-'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                {pagination.total > PAGE_LIMIT && (
                    <Pagination 
                        currentPage={page} 
                        total={pagination.total} 
                        pageSize={PAGE_LIMIT}
                        onPageChange={(p) => fetchLogs(p)} 
                    />
                )}
            </div>

            {/* JSON Viewer Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm overflow-y-auto">
                    <div className="relative w-full max-w-3xl max-h-[85vh] bg-white dark:bg-gray-800 rounded-xl shadow-2xl flex flex-col my-auto" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-200 dark:border-gray-700 sticky top-0 bg-white dark:bg-gray-800 rounded-t-xl z-10">
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                                {modalTitle}
                            </h3>
                            <button
                                onClick={closeModal}
                                className="p-2 text-gray-400 hover:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-700 dark:hover:text-gray-300 rounded-lg transition-colors"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                            </button>
                        </div>
                        
                        <div className="p-4 sm:p-6 flex-1 overflow-auto bg-gray-50 dark:bg-gray-900/50">
                            <div className="relative group">
                                <div className="absolute right-4 top-4 opacity-0 group-hover:opacity-100 transition-opacity">
                                    <CopyBtn 
                                        text={JSON.stringify(modalData, null, 2)} 
                                        copyKey="modal-json" 
                                        copiedKey={copiedKey} 
                                        onCopy={copy} 
                                    />
                                </div>
                                <pre className="text-sm font-mono text-gray-800 dark:text-gray-200 whitespace-pre-wrap break-all overflow-x-auto p-4 rounded-lg bg-gray-100 dark:bg-gray-900 border border-gray-200 dark:border-gray-800">
                                    {JSON.stringify(modalData, null, 2)}
                                </pre>
                            </div>
                        </div>
                        
                        <div className="p-4 sm:p-6 border-t border-gray-200 dark:border-gray-700 flex justify-end sticky bottom-0 bg-white dark:bg-gray-800 rounded-b-xl z-10">
                            <button
                                onClick={closeModal}
                                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-white font-medium rounded-lg transition-colors"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
