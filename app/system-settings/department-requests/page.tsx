'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { resolveCompanyFromUrlParams } from '@/lib/utils/notificationUrlParams';
import {
    getPendingFacilities,
    getPendingDepartmentsByFacility,
    type PendingFacility,
    type PendingDepartment,
} from '@/lib/api/departments';
import { triggerSync } from '@/lib/api/sync';
import { useAuth } from '@/contexts/AuthContext';
import { getPermissions } from '@/lib/permissions';
import Modal from '@/components/Modal';
import CompanyDropdown from '@/components/CompanyDropdown';
import { type Company } from '@/lib/api/companies';
import { getShelters, getSheltersByCompanyId, type Shelter } from '@/lib/api/shelters';
import toast from 'react-hot-toast';

export default function DepartmentRequestsPage() {
    const searchParams = useSearchParams();
    const urlFiltersAppliedRef = useRef(false);
    const pendingOpenFacilityRef = useRef<{ id: string; name: string } | null>(null);
    const { user } = useAuth();
    const permissions = getPermissions(user);

    // ── Facilities list state ─────────────────────────────────────────────────
    const [facilities, setFacilities] = useState<PendingFacility[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // ── View departments modal state ──────────────────────────────────────────
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [selectedFacility, setSelectedFacility] = useState<{ shelterId: string; name: string } | null>(null);
    const [pendingDepts, setPendingDepts] = useState<PendingDepartment[]>([]);
    const [isDeptLoading, setIsDeptLoading] = useState(false);
    const [deptError, setDeptError] = useState<string | null>(null);
    const [isSyncing, setIsSyncing] = useState(false);

    // ── Search / filter ───────────────────────────────────────────────────────
    const [search, setSearch] = useState('');
    const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
    const [shelters, setShelters] = useState<Shelter[]>([]);
    const [selectedShelterId, setSelectedShelterId] = useState<string>('');

    // ── Load pending facilities on mount ──────────────────────────────────────
    const fetchPendingFacilities = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        try {
            const pendingRes = await getPendingFacilities();
            if (pendingRes.error) {
                setError(pendingRes.error);
                setFacilities([]);
                return;
            }

            setFacilities(pendingRes.data?.data ?? []);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to fetch data');
            setFacilities([]);
        } finally {
            setIsLoading(false);
        }
    }, []);

    const fetchShelters = useCallback(async () => {
        try {
            let response;
            if (selectedCompany?.id) {
                response = await getSheltersByCompanyId({ companyId: selectedCompany.id, noPagination: true, requireCredentials: true });
            } else {
                response = await getShelters({ noPagination: true, requireCredentials: true });
            }

            if (response.error) {
                toast.error(response.error);
                setShelters([]);
                return;
            }
            const sheltersData = response.data?.data;
            if (sheltersData && Array.isArray(sheltersData)) {
                setShelters(sheltersData as Shelter[]);
            } else {
                setShelters([]);
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to fetch facilities');
            setShelters([]);
        }
    }, [selectedCompany]);

    useEffect(() => {
        fetchPendingFacilities();
    }, [fetchPendingFacilities]);

    useEffect(() => {
        fetchShelters();
    }, [fetchShelters]);

    useEffect(() => {
        if (urlFiltersAppliedRef.current) return;

        const companyId = searchParams.get('companyId');
        const companyName = searchParams.get('companyName');
        const shelterId = searchParams.get('shelterId');
        const openFacility = searchParams.get('openFacility');
        const facilityName = searchParams.get('facilityName');

        if (!companyId && !shelterId && !openFacility) return;

        urlFiltersAppliedRef.current = true;

        if (companyId) {
            resolveCompanyFromUrlParams(companyId, companyName).then((company) => {
                if (company) setSelectedCompany(company);
            });
        }

        if (shelterId) {
            setSelectedShelterId(shelterId);
        }

        if (openFacility) {
            pendingOpenFacilityRef.current = {
                id: openFacility,
                name: facilityName || '',
            };
        }
    }, [searchParams]);

    // ── Open modal and load departments for a facility ────────────────────────
    const loadPendingDepartments = async (shelterId: string) => {
        setDeptError(null);
        setIsDeptLoading(true);
        try {
            const res = await getPendingDepartmentsByFacility(shelterId);
            if (res.error) {
                setDeptError(res.error);
                setPendingDepts([]);
                toast.error(res.error);
            } else {
                setPendingDepts(res.data?.data ?? []);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : 'Failed to fetch departments';
            setDeptError(msg);
            setPendingDepts([]);
            toast.error(msg);
        } finally {
            setIsDeptLoading(false);
        }
    };

    const handleViewDepartments = async (shelterId: string, name: string) => {
        setSelectedFacility({ shelterId, name });
        setIsModalOpen(true);
        setPendingDepts([]);
        await loadPendingDepartments(shelterId);
    };

    useEffect(() => {
        const pending = pendingOpenFacilityRef.current;
        if (!pending || isLoading) return;

        const resolvedName =
            pending.name ||
            facilities.find((facility) => facility.shelterId === pending.id)?.facilityName ||
            'Facility';

        pendingOpenFacilityRef.current = null;
        handleViewDepartments(pending.id, resolvedName);
    }, [facilities, isLoading]);

    const closeModal = () => {
        setIsModalOpen(false);
        setSelectedFacility(null);
        setPendingDepts([]);
        setDeptError(null);
    };

    const handleSearch = () => {
        fetchPendingFacilities();
    };

    const handleResetFilters = () => {
        setSearch('');
        setSelectedCompany(null);
        setSelectedShelterId('');
        fetchPendingFacilities();
    };

    // ── Sync departments for the selected facility ────────────────────────────
    const handleSync = async () => {
        if (!selectedFacility || isSyncing) return;
        setIsSyncing(true);
        const toastId = toast.loading(`Syncing departments for ${selectedFacility.name}…`);
        try {
            const result = await triggerSync('departments', { shelterId: selectedFacility.shelterId });
            if (result.status === 'success') {
                toast.success(result.message || 'Departments synced successfully', { id: toastId });
                await fetchPendingFacilities();
                if (selectedFacility) {
                    await loadPendingDepartments(selectedFacility.shelterId);
                }
            } else {
                toast.error(result.message || 'Sync failed', { id: toastId });
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Sync failed', { id: toastId });
        } finally {
            setIsSyncing(false);
        }
    };

    // ── Filtered facilities ───────────────────────────────────────────────────
    const filteredFacilities = facilities.filter((f) => {
        const matchesSearch =
            f.facilityName.toLowerCase().includes(search.toLowerCase()) ||
            f.shelterId.toLowerCase().includes(search.toLowerCase());
        const matchesCompany = !selectedCompany || f.companyName === selectedCompany.companyName;
        const matchesFacility = !selectedShelterId || f.shelterId === selectedShelterId;
        return matchesSearch && matchesCompany && matchesFacility;
    });



    // ── Permission guard ──────────────────────────────────────────────────────
    if (user?.role !== 'admin') {
        return (
            <div className="text-center py-8">
                <p className="text-gray-600 dark:text-gray-400">
                    You don&apos;t have permission to access this page.
                </p>
            </div>
        );
    }

    return (
        <div>
            {/* ── Page header ──────────────────────────────────────────────── */}
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                    Department Requests
                </h1>
                <p className="text-gray-600 dark:text-gray-400">
                    Facilities with company-submitted department requests awaiting sync (no device department ID yet)
                </p>
            </div>

            {/* ── Error banner ─────────────────────────────────────────────── */}
            {error && (
                <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
                    <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
                </div>
            )}

            {/* ── Search + company filter + refresh ───────────────────────────── */}
            <div className="mb-6 flex flex-wrap items-center gap-3">
                <div className="flex-1 min-w-[220px]">
                    <CompanyDropdown
                        value={selectedCompany?.id}
                        onChange={(company) => {
                            setSelectedCompany(company);
                            setSelectedShelterId('');
                        }}
                        placeholder="All Companies"
                    />
                </div>
                <div className="flex-1 min-w-[220px]">
                    <select
                        value={selectedShelterId}
                        onChange={(e) => setSelectedShelterId(e.target.value)}
                        disabled={!selectedCompany}
                        className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <option>All Facility</option>
                        {shelters
                            .filter((s) => !selectedCompany || s.organisationId === selectedCompany.id || s.companyId === selectedCompany.id)
                            .map((shelter) => (
                                <option key={shelter._id} value={shelter._id}>
                                    {shelter.name}
                                </option>
                            ))}
                    </select>
                </div>
                <div className="flex-1 min-w-[220px]">
                    <input
                        type="text"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search by facility name…"
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                    />
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={handleSearch}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff2d78] hover:bg-[#e0266a] text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <svg
                            className="w-4 h-4"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                        Search
                    </button>
                    <button
                        onClick={handleResetFilters}
                        disabled={isLoading}
                        className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                        </svg>
                        Reset
                    </button>
                </div>
            </div>

            {/* ── Facilities card grid ──────────────────────────────────────── */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                    <div>
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                            Facilities with Pending Requests
                        </h2>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-0.5">
                            {isLoading ? 'Loading…' : `${filteredFacilities.length} facilit${filteredFacilities.length !== 1 ? 'ies' : 'y'} found`}
                        </p>
                    </div>
                </div>

                {isLoading ? (
                    <div className="px-6 py-12 text-center text-gray-500 dark:text-gray-400">
                        <svg
                            className="animate-spin h-8 w-8 mx-auto mb-3"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                        >
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            />
                        </svg>
                        Loading facilities…
                    </div>
                ) : filteredFacilities.length === 0 ? (
                    <div className="px-6 py-12 text-center">
                        <svg
                            className="w-12 h-12 mx-auto mb-3 text-gray-300 dark:text-gray-600"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={1.5}
                                d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            />
                        </svg>
                        <p className="text-gray-500 dark:text-gray-400 font-medium">
                            {search ? 'No facilities match your search.' : 'No pending department requests found.'}
                        </p>
                        {!search && (
                            <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
                                All departments have been synced or no requests have been submitted yet.
                            </p>
                        )}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-full">
                            <thead className="bg-gray-50 dark:bg-gray-900">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        S.No.
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Facility Name
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Facility ID
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Company Name
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Pending Requests
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                {filteredFacilities.map((facility, index) => (
                                    <tr key={facility.shelterId} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {index + 1}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <div className="flex items-center gap-2">
                                                <div className="w-8 h-8 rounded-full bg-purple-100 dark:bg-purple-900/30 flex items-center justify-center shrink-0">
                                                    <svg className="w-4 h-4 text-purple-600 dark:text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                                    </svg>
                                                </div>
                                                <span className="text-sm font-medium text-gray-900 dark:text-white">
                                                    {facility.facilityName}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400 font-mono">
                                            {facility.facilityCode || <span className="italic text-gray-400 text-xs">N/A</span>}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                                            {facility.companyName}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">
                                                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                                                </svg>
                                                {facility.pendingCount} pending
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap">
                                            <button
                                                onClick={() => handleViewDepartments(facility.shelterId, facility.facilityName)}
                                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 border border-blue-300 dark:border-blue-600 rounded-md hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors cursor-pointer"
                                            >
                                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                </svg>
                                                View Departments
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* ── Departments modal ─────────────────────────────────────────── */}
            <Modal
                isOpen={isModalOpen}
                onClose={closeModal}
                title={`Pending Departments — ${selectedFacility?.name ?? ''}`}
                description="Company-submitted departments that have not received a device department ID yet."
                maxWidth="2xl"
                accent="purple"
                footer={
                    <div className="flex justify-end gap-3">
                        <button
                            onClick={handleSync}
                            disabled={isSyncing || isDeptLoading}
                            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-purple-600 hover:bg-purple-700 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <svg
                                className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`}
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            {isSyncing ? 'Syncing…' : 'Sync Departments'}
                        </button>
                        <button
                            onClick={closeModal}
                            className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                        >
                            Close
                        </button>
                    </div>
                }
            >
                {isDeptLoading ? (
                    <div className="py-10 text-center text-gray-500 dark:text-gray-400">
                        <svg
                            className="animate-spin h-7 w-7 mx-auto mb-2"
                            xmlns="http://www.w3.org/2000/svg"
                            fill="none"
                            viewBox="0 0 24 24"
                        >
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                            <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                            />
                        </svg>
                        Loading departments…
                    </div>
                ) : deptError ? (
                    <div className="py-6 text-center">
                        <p className="text-sm text-red-600 dark:text-red-400">{deptError}</p>
                    </div>
                ) : pendingDepts.length === 0 ? (
                    <div className="py-8 text-center text-gray-500 dark:text-gray-400">
                        No pending departments found for this facility.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-gray-50 dark:bg-gray-900">
                                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        S.No.
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Name
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Department ID
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Code
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Phone
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Remark
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Company Name
                                    </th>
                                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Submitted On
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                                {pendingDepts.map((dept, idx) => (
                                    <tr key={dept.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                                        <td className="px-4 py-3 text-gray-500 dark:text-gray-400">
                                            {idx + 1}
                                        </td>
                                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">
                                            {dept.name}
                                        </td>
                                        <td className="px-4 py-3 text-gray-600 dark:text-gray-400 font-mono text-xs">
                                            {dept.departmentId != null
                                                ? dept.departmentId
                                                : <span className="text-yellow-600 dark:text-yellow-400 font-sans font-medium">Pending</span>}
                                        </td>
                                        <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                                            {dept.code?.trim() || <span className="text-gray-400 italic text-xs">N/A</span>}
                                        </td>
                                        <td className="px-4 py-3 text-gray-600 dark:text-gray-400">
                                            {dept.phone?.trim() || <span className="text-gray-400 italic text-xs">N/A</span>}
                                        </td>
                                        <td className="px-4 py-3 text-gray-600 dark:text-gray-400 max-w-[160px] truncate" title={dept.remark || ''}>
                                            {dept.remark?.trim() || <span className="text-gray-400 italic text-xs">N/A</span>}
                                        </td>
                                        <td className="px-4 py-3 text-gray-700 dark:text-gray-300">
                                            {dept.companyName || <span className="text-gray-400 italic text-xs">N/A</span>}
                                        </td>
                                        <td className="px-4 py-3 text-gray-500 dark:text-gray-400 whitespace-nowrap">
                                            {dept.createdAt
                                                ? new Date(dept.createdAt).toLocaleDateString('en-US', {
                                                    year: 'numeric',
                                                    month: 'short',
                                                    day: 'numeric',
                                                })
                                                : <span className="text-gray-400 italic text-xs">N/A</span>}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </Modal>
        </div>
    );
}
