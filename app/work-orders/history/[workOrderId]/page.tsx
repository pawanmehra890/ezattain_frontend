'use client';

import { formatFacilityDisplay } from '@/lib/utils/facilityDisplay';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { getWorkOrderHistory, getWorkOrderById, type WorkOrderHistory, type WorkOrder } from '@/lib/api/workOrders';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { formatDateTimeLongInTimezone } from '@/lib/utils/timezone';
import { getPermissions } from '@/lib/permissions';
import moment from 'moment';

export default function WorkOrderHistoryPage() {
    const params = useParams();
    const router = useRouter();
    const { user } = useAuth();
  const timezone = useTimezone();
    const permissions = getPermissions(user);
    const workOrderId = params?.workOrderId as string;
    const [historyEntries, setHistoryEntries] = useState<WorkOrderHistory[]>([]);
    const [workOrder, setWorkOrder] = useState<WorkOrder | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        if (workOrderId) {
            fetchWorkOrderAndHistory();
        }
    }, [workOrderId]);

    const fetchWorkOrderAndHistory = async () => {
        if (!workOrderId) return;
        setIsLoading(true);
        try {
            const [workOrderResponse, historyResponse] = await Promise.all([
                getWorkOrderById(workOrderId),
                getWorkOrderHistory(workOrderId),
            ]);
            if (workOrderResponse.error) {
                toast.error(workOrderResponse.error);
            } else if (workOrderResponse.data) {
                setWorkOrder(workOrderResponse.data);
            }
            if (historyResponse.error) {
                toast.error(historyResponse.error);
                setHistoryEntries([]);
            } else {
                setHistoryEntries(historyResponse.data || []);
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to fetch work order history');
            setHistoryEntries([]);
        } finally {
            setIsLoading(false);
        }
    };

    const getStatusColor = (status?: string) => {
        switch (status) {
            case 'completed':   return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
            case 'in_progress': return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
            case 'cancelled':   return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
            case 'pending':
            default:            return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
        }
    };

    const getPriorityColor = (priority?: string) => {
        switch (priority) {
            case 'urgent': return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
            case 'high':   return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200';
            case 'medium': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
            case 'low':    return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
            default:       return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200';
        }
    };

    const getRequesterName = (wo: WorkOrder) => {
        if (wo.firstName || wo.lastName) return `${wo.firstName || ''} ${wo.lastName || ''}`.trim();
        return wo.requesterName || '-';
    };

    const getShelterName = (wo: WorkOrder) => {
        if (wo.shelterName || wo.shelterCode) return formatFacilityDisplay(wo.shelterName, wo.shelterCode);
        if (typeof wo.shelterId === 'object' && wo.shelterId?.name) {
            return formatFacilityDisplay(wo.shelterId.name, (wo.shelterId as { code?: string }).code);
        }
        return '-';
    };

    const getLocation = (wo: WorkOrder) => {
        const parts = [];
        if (wo.floor) parts.push(`Floor ${wo.floor}`);
        if (wo.roomNo) parts.push(`Room ${wo.roomNo}`);
        if (wo.bedNo) parts.push(`Bed ${wo.bedNo}`);
        return parts.length ? parts.join(', ') : '-';
    };

    if (!permissions.canViewWorkOrders) {
        return (
            <div className="text-center py-8">
                <p className="text-gray-600 dark:text-gray-400">You don&apos;t have permission to access this page.</p>
            </div>
        );
    }

    return (
        <div>
            {/* Back button */}
            <button
                onClick={() => router.back()}
                className="inline-flex items-center gap-2 px-4 py-2 mb-6 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors cursor-pointer"
            >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                </svg>
                Back to Work Orders
            </button>

            {isLoading ? (
                <div className="text-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600 dark:text-gray-400">Loading...</p>
                </div>
            ) : !workOrder ? (
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-8 text-center">
                    <p className="text-gray-500 dark:text-gray-400">Work order not found.</p>
                </div>
            ) : (
                <div className="space-y-6">
                    {/* Work Order Detail Card */}
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between flex-wrap gap-3">
                            <div>
                                <h1 className="text-xl font-bold text-gray-900 dark:text-white">{workOrder.title}</h1>
                                <p className="text-sm text-gray-500 dark:text-gray-400 font-mono mt-0.5">
                                    {workOrder.workOrderNumber || workOrder._id}
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getPriorityColor(workOrder.priorityLevel)}`}>
                                    {workOrder.priorityLevel?.toUpperCase()}
                                </span>
                                <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(workOrder.status)}`}>
                                    {workOrder.status?.toUpperCase().replace('_', ' ') || 'PENDING'}
                                </span>
                            </div>
                        </div>

                        <div className="px-6 py-5 grid grid-cols-2 md:grid-cols-4 gap-5">
                            <div>
                                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">Requester</p>
                                <p className="text-sm font-medium text-gray-900 dark:text-white">{getRequesterName(workOrder)}</p>
                            </div>
                            <div>
                                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">Location</p>
                                <p className="text-sm font-medium text-gray-900 dark:text-white">{getLocation(workOrder)}</p>
                            </div>
                            <div>
                                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">Request Date</p>
                                <p className="text-sm font-medium text-gray-900 dark:text-white">
                                    {workOrder.requestDate ? formatDateTimeLongInTimezone(workOrder.requestDate, timezone) : '-'}
                                </p>
                            </div>
                            {user?.role === 'admin' && (
                                <div>
                                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">Facility</p>
                                    <p className="text-sm font-medium text-gray-900 dark:text-white">{getShelterName(workOrder)}</p>
                                </div>
                            )}
                            {workOrder.workCompletedBy && (
                                <div>
                                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">Completed By</p>
                                    <p className="text-sm font-medium text-gray-900 dark:text-white">{workOrder.workCompletedBy}</p>
                                </div>
                            )}
                            {workOrder.completedDate && (
                                <div>
                                    <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-1">Completed Date</p>
                                    <p className="text-sm font-medium text-gray-900 dark:text-white">
                                        {formatDateTimeLongInTimezone(workOrder.completedDate, timezone)}
                                    </p>
                                </div>
                            )}
                        </div>

                        {workOrder.description && (
                            <div className="px-6 pb-5">
                                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2">Description</p>
                                <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap bg-gray-50 dark:bg-gray-700 rounded-md px-4 py-3">
                                    {workOrder.description}
                                </p>
                            </div>
                        )}
                    </div>

                    {/* Status Change History */}
                    <div>
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-3">Status History</h2>

                        {historyEntries.length === 0 ? (
                            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-8 text-center">
                                <svg className="w-12 h-12 mx-auto text-gray-400 dark:text-gray-500 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <p className="text-gray-500 dark:text-gray-400">No status changes recorded yet.</p>
                            </div>
                        ) : (
                            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                                    <thead className="bg-gray-50 dark:bg-gray-900">
                                        <tr>
                                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 tracking-wider">#</th>
                                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 tracking-wider">From</th>
                                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 tracking-wider">To</th>
                                            <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 tracking-wider">Changed At</th>
                                            {historyEntries.some(e => e.note) && (
                                                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 tracking-wider">Note</th>
                                            )}
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                        {historyEntries.map((entry, index) => (
                                            <tr key={entry._id || index} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">{index + 1}</td>
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(entry.fromStatus)}`}>
                                                        {entry.fromStatus?.toUpperCase().replace('_', ' ') || '-'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(entry.toStatus)}`}>
                                                        {entry.toStatus?.toUpperCase().replace('_', ' ') || '-'}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                                                    {entry.changedAt ? formatDateTimeLongInTimezone(entry.changedAt, timezone) : '-'}
                                                </td>
                                                {historyEntries.some(e => e.note) && (
                                                    <td className="px-6 py-4 text-sm text-gray-700 dark:text-gray-300">
                                                        {entry.note || '-'}
                                                    </td>
                                                )}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
