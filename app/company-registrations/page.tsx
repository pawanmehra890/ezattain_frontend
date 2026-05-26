'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import Modal from '@/components/Modal';
import {
    approveCompanyRegistration,
    getCompanyRegistrations,
    type CompanyRegistrationRequest,
} from '@/lib/api/companyRegistrations';
import { useAuth } from '@/contexts/AuthContext';
import { Eye } from 'lucide-react';

function formatDate(value?: string) {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-GB');
}

function statusBadge(status: string) {
    const styles: Record<string, string> = {
        pending: 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300',
        approved: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
        activated: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
        rejected: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
    };
    return (
        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${styles[status] || styles.pending}`}>
            {status}
        </span>
    );
}

export default function CompanyRegistrationsPage() {
    const { user } = useAuth();
    const isAdmin = user?.role === 'admin';

    const [requests, setRequests] = useState<CompanyRegistrationRequest[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [approvingId, setApprovingId] = useState<string | null>(null);
    const [selected, setSelected] = useState<CompanyRegistrationRequest | null>(null);
    const [isViewOpen, setIsViewOpen] = useState(false);

    const fetchRequests = useCallback(async () => {
        setIsLoading(true);
        try {
            const data = await getCompanyRegistrations();
            setRequests(data);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to load company registrations');
            setRequests([]);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (isAdmin) fetchRequests();
    }, [isAdmin, fetchRequests]);

    const handleApprove = async (row: CompanyRegistrationRequest) => {
        if (row.status !== 'pending') return;
        if (!window.confirm(`Approve "${row.companyName}" and send activation email to ${row.email}?`)) return;

        setApprovingId(row.id);
        try {
            const res = await approveCompanyRegistration(row.id);
            toast.success(res.message || 'Company approved');
            await fetchRequests();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to approve company');
        } finally {
            setApprovingId(null);
        }
    };

    if (!isAdmin) {
        return (
            <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                You do not have permission to view this page.
            </div>
        );
    }

    return (
        <div>
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-1">Company Registration Requests</h1>
                <p className="text-gray-500 dark:text-gray-400 text-sm">Review and approve new company sign-ups.</p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                    <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                        All Requests ({requests.length})
                    </h2>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="bg-[#ff2d78] text-white">
                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Name</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Email</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Company</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Mobile</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Status</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Submitted</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={7} className="px-4 py-10 text-center text-gray-500">Loading...</td>
                                </tr>
                            ) : requests.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-4 py-10 text-center text-gray-500">No registration requests yet.</td>
                                </tr>
                            ) : (
                                requests.map((row) => (
                                    <tr key={row.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/40">
                                        <td className="px-4 py-3 text-sm text-gray-900 dark:text-white">
                                            {row.firstName} {row.lastName}
                                        </td>
                                        <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{row.email}</td>
                                        <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{row.companyName}</td>
                                        <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{row.countryCode ? `${row.countryCode} ${row.mobileNumber}` : row.mobileNumber}</td>
                                        <td className="px-4 py-3 text-sm">{statusBadge(row.status)}</td>
                                        <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{formatDate(row.createdAt)}</td>
                                        <td className="px-4 py-3 text-sm">
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => { setSelected(row); setIsViewOpen(true); }}
                                                    className="p-1.5 rounded-md text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
                                                    title="View details"
                                                >
                                                    <Eye className="w-4 h-4" />
                                                </button>
                                                {row.status === 'pending' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleApprove(row)}
                                                        disabled={approvingId === row.id}
                                                        className="px-3 py-1.5 rounded-md bg-[#ff2d78] hover:bg-[#e0266a] text-white text-xs font-medium disabled:opacity-50"
                                                    >
                                                        {approvingId === row.id ? 'Approving...' : 'Approve'}
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            <Modal
                isOpen={isViewOpen}
                onClose={() => { setIsViewOpen(false); setSelected(null); }}
                title="Registration Details"
                accent="purple"
            >
                {selected && (
                    <div className="space-y-3 text-sm">
                        <div><span className="font-medium text-gray-500">Name:</span> {selected.firstName} {selected.lastName}</div>
                        <div><span className="font-medium text-gray-500">Email:</span> {selected.email}</div>
                        <div><span className="font-medium text-gray-500">Mobile:</span> {selected.countryCode ? `${selected.countryCode} ${selected.mobileNumber}` : selected.mobileNumber}</div>
                        <div><span className="font-medium text-gray-500">Company:</span> {selected.companyName}</div>
                        <div><span className="font-medium text-gray-500">Address:</span> {selected.companyAddress}</div>
                        <div><span className="font-medium text-gray-500">Location:</span> {selected.city}, {selected.state}, {selected.country}</div>
                        <div><span className="font-medium text-gray-500">Status:</span> {statusBadge(selected.status)}</div>
                        <div><span className="font-medium text-gray-500">Submitted:</span> {formatDate(selected.createdAt)}</div>
                        {selected.status === 'pending' && (
                            <button
                                type="button"
                                onClick={() => { setIsViewOpen(false); handleApprove(selected); }}
                                disabled={approvingId === selected.id}
                                className="mt-4 w-full px-4 py-2 rounded-md bg-[#ff2d78] hover:bg-[#e0266a] text-white font-medium disabled:opacity-50"
                            >
                                {approvingId === selected.id ? 'Approving...' : 'Approve Company'}
                            </button>
                        )}
                    </div>
                )}
            </Modal>
        </div>
    );
}
