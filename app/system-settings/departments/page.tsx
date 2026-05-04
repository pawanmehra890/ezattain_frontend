'use client';

import React, { useState, useEffect } from 'react';
import { getDepartments, syncDepartments, type Department, type GetDepartmentsParams } from '@/lib/api/departments';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { formatDateInTimezone } from '@/lib/utils/timezone';
import { getPermissions } from '@/lib/permissions';
import toast from 'react-hot-toast';

export default function DepartmentsPage() {
    const { user } = useAuth();
    const timezone = useTimezone();
    const permissions = getPermissions(user);
    const [departments, setDepartments] = useState<Department[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isSyncing, setIsSyncing] = useState(false);

    // Filter states
    const [filters, setFilters] = useState<GetDepartmentsParams>({
        deptId: undefined,
        deptName: '',
    });

    // Fetch departments on mount
    useEffect(() => {
        fetchDepartments();
    }, []);

    const fetchDepartments = async () => {
        setIsLoading(true);
        setError(null);

        try {
            const effectiveFilters = user?.shelterId
            ? { ...filters, shelterId: user.shelterId }
            : filters;
        const response = await getDepartments(effectiveFilters);

            if (response.error) {
                setError(response.error);
                setDepartments([]);
            } else if (response.data) {
                setDepartments(response.data.data || []);
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to fetch departments');
            setDepartments([]);
        } finally {
            setIsLoading(false);
        }
    };

    const handleFilterChange = (key: keyof GetDepartmentsParams, value: any) => {
        setFilters((prev) => ({
            ...prev,
            [key]: value === '' ? undefined : value,
        }));
    };

    const handleApplyFilters = () => {
        fetchDepartments();
    };

    const handleResetFilters = () => {
        const defaultFilters: GetDepartmentsParams = {
            deptId: undefined,
            deptName: '',
        };
        setFilters(defaultFilters);
        setTimeout(() => {
            fetchDepartments();
        }, 0);
    };

    const handleSyncDepartments = async () => {
        setIsSyncing(true);
        setError(null);
        try {
            const response = await syncDepartments();
            if (response.error) {
                toast.error(response.error);
                setError(response.error);
            } else {
                // Sync runs in background (fire-and-forget 202) — notify user and refresh after a delay
                toast.success('Departments sync started! List will refresh shortly.');
                setTimeout(() => fetchDepartments(), 5000);
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to sync departments');
            toast.error('Failed to trigger sync');
        } finally {
            setIsSyncing(false);
        }
    };

    // Root departments: those whose parentId doesn't match any dept's id in the list
    const buildDepartmentTree = (depts: Department[]): Department[] => {
        const ids = new Set(depts.map((d) => Number(d.id)));
        return depts.filter((d) => !d.parentId || d.parentId === '' || !ids.has(Number(d.parentId)));
    };

    // Children: depts whose parentId matches the given parent's numeric id
    const getChildDepartments = (parentId: number | string): Department[] => {
        return departments.filter((d) => d.parentId !== '' && Number(d.parentId) === Number(parentId));
    };

    // Counter ref so serial numbers are continuous across recursive calls
    const serialCounterRef = React.useRef(0);

    const renderDepartmentRow = (dept: Department, level: number = 0): React.ReactNode => {
        serialCounterRef.current += 1;
        const serial = serialCounterRef.current;
        const children = getChildDepartments(dept.id);

        return (
            <React.Fragment key={`dept-${dept.id}-${level}`}>
                <tr className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {serial}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {dept.id}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900 dark:text-white" style={{ paddingLeft: `${level * 24 + 24}px` }}>
                        {level > 0 && <span className="text-gray-400 mr-2">└─</span>}
                        {dept.name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {dept.code && dept.code.trim() ? dept.code.trim() : <span className="text-gray-400 italic text-xs">N/A</span>}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {dept.phone && dept.phone.trim() ? dept.phone.trim() : <span className="text-gray-400 italic text-xs">N/A</span>}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {(() => {
                            const raw = (dept.createDateStr || dept.createDate || '').trim();
                            if (!raw) return <span className="text-gray-400 italic text-xs">N/A</span>;
                            // Format "YYYY-MM-DD HH:mm:ss" → "MM/DD/YYYY"
                            const d = new Date(raw);
                            return isNaN(d.getTime()) ? raw : formatDateInTimezone(d, timezone);
                        })()}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {dept.parentId && dept.parentId !== '' ? dept.parentId : 'Root'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {dept.customerId}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400 max-w-xs truncate" title={dept.remark || ''}>
                        {dept.remark && dept.remark.trim() ? dept.remark.trim() : <span className="text-gray-400 italic text-xs">N/A</span>}
                    </td>
                </tr>
                {children.map((child) => renderDepartmentRow(child, level + 1))}
            </React.Fragment>
        );
    };

    const rootDepartments = buildDepartmentTree(departments);
    const displayDepartments = filters.deptId || filters.deptName
        ? departments
        : rootDepartments;

    // Reset serial counter before each render
    serialCounterRef.current = 0;

    if (!permissions.canViewDepartments) {
        return (
            <div className="text-center py-8">
                <p className="text-gray-600 dark:text-gray-400">You don&apos;t have permission to access this page.</p>
            </div>
        );
    }

    return (
        <div>
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Departments</h1>
                <p className="text-gray-600 dark:text-gray-400">Manage and view department structure</p>
            </div>

            {error && (
                <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
                    <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
                </div>
            )}

            {/* Filters Section */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 mb-6">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Filters</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {/* Department ID */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Department ID
                            </label>
                            <input
                                type="number"
                                value={filters.deptId || ''}
                                onChange={(e) => handleFilterChange('deptId', e.target.value ? parseInt(e.target.value) : undefined)}
                                placeholder="Enter department ID"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            />
                        </div>

                        {/* Department Name */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Department Name
                            </label>
                            <input
                                type="text"
                                value={filters.deptName || ''}
                                onChange={(e) => handleFilterChange('deptName', e.target.value)}
                                placeholder="Enter department name"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            />
                        </div>
                    </div>

                    {/* Filter Actions */}
                    <div className="flex gap-3 mt-4 items-center justify-end flex-wrap">
                        <button
                            onClick={handleApplyFilters}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            Apply Filters
                        </button>
                        <button
                            onClick={handleResetFilters}
                            className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors cursor-pointer"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            Reset
                        </button>
                    </div>
                </div>
            </div>

            {/* Departments Table */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Department List</h2>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                                Total: {departments.length} departments
                            </p>
                        </div>
                        {permissions.canManageDepartments && (
                        <button
                            onClick={handleSyncDepartments}
                            disabled={isSyncing}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isSyncing ? (
                                <>
                                    <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    Syncing...
                                </>
                            ) : (
                                <>
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                    </svg>
                                    Sync Departments
                                </>
                            )}
                        </button>
                        )}
                    </div>
                </div>

                <div className="overflow-x-auto">
                    {isLoading ? (
                        <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                            <svg
                                className="animate-spin h-8 w-8 mx-auto mb-2"
                                xmlns="http://www.w3.org/2000/svg"
                                fill="none"
                                viewBox="0 0 24 24"
                            >
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path
                                    className="opacity-75"
                                    fill="currentColor"
                                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                ></path>
                            </svg>
                            Loading departments...
                        </div>
                    ) : departments.length === 0 ? (
                        <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                            No departments found. Try adjusting your filters.
                        </div>
                    ) : (
                        <table className="w-full min-w-full">
                            <thead className="bg-gray-50 dark:bg-gray-900">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        S.No.
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        ID
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Name
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Code
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Phone
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Create Date
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Parent ID
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Customer ID
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Remark
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                {displayDepartments.map((dept) => renderDepartmentRow(dept, 0))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}

