'use client';

import React, { useState, useEffect } from 'react';
import { getDepartments, syncDepartments, companyCreateDepartments, getDepartmentNames, updateDepartment, deleteDepartment, type Department, type DepartmentNameOption, type GetDepartmentsParams } from '@/lib/api/departments';
import { getShelters, type Shelter } from '@/lib/api/shelters';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { formatDateInTimezone } from '@/lib/utils/timezone';
import { getPermissions } from '@/lib/permissions';
import Modal from '@/components/Modal';
import toast from 'react-hot-toast';
import ConfirmationModal from '@/components/ConfirmationModal';


// ── Add Department form state ─────────────────────────────────────────────────
interface DeptRow {
    nameId: string;
    code: string;
}

interface DeptRowErrors {
    name?: string;
}

const emptyRow = (): DeptRow => ({ nameId: '', code: '' });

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

    // Add Department modal state
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);
    const [facilityId, setFacilityId] = useState('');
    const [facilityError, setFacilityError] = useState('');
    const [rows, setRows] = useState<DeptRow[]>([emptyRow()]);
    const [rowErrors, setRowErrors] = useState<DeptRowErrors[]>([{}]);
    const [facilities, setFacilities] = useState<Shelter[]>([]);
    const [facilitiesLoading, setFacilitiesLoading] = useState(false);
    const [departmentNames, setDepartmentNames] = useState<DepartmentNameOption[]>([]);
    const [departmentNamesLoading, setDepartmentNamesLoading] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Edit Department modal state (company role, pending records only)
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingDept, setEditingDept] = useState<Department | null>(null);
    const [editForm, setEditForm] = useState({ name: '', code: '', phone: '', remark: '' });
    const [editErrors, setEditErrors] = useState<{ name?: string }>({});
    const [isEditSubmitting, setIsEditSubmitting] = useState(false);

    // Delete Department modal state
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deptToDelete, setDeptToDelete] = useState<Department | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);


    // Fetch departments on mount and when company user switches facility
    useEffect(() => {
        if (!user) return;
        fetchDepartments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.shelterId, user]);

    // Fetch facilities and department names when modal opens
    useEffect(() => {
        if (!isAddModalOpen) return;
        const fetchFacilities = async () => {
            setFacilitiesLoading(true);
            try {
                const res = await getShelters({ noPagination: true, requireCredentials: true });
                if (res.data) {
                    const raw = res.data.data;
                    const list: Shelter[] = Array.isArray(raw)
                        ? raw
                        : Array.isArray((raw as any)?.data)
                        ? (raw as any).data
                        : [];
                    setFacilities(list);
                }
            } catch {
                // non-critical — dropdown will just be empty
            } finally {
                setFacilitiesLoading(false);
            }
        };
        const fetchDepartmentNames = async () => {
            setDepartmentNamesLoading(true);
            try {
                const res = await getDepartmentNames();
                if (res.error) {
                    toast.error(res.error);
                    setDepartmentNames([]);
                } else {
                    setDepartmentNames(res.data?.data ?? []);
                }
            } catch {
                toast.error('Failed to load department names');
                setDepartmentNames([]);
            } finally {
                setDepartmentNamesLoading(false);
            }
        };
        fetchFacilities();
        fetchDepartmentNames();
    }, [isAddModalOpen]);
    const fetchDepartments = async () => {
        setIsLoading(true);
        setError(null);

        try {
            const effectiveFilters = {
                ...filters,
                shelterId: user?.shelterId || undefined,
            };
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
        const shelterIdForSync =
            user?.role === 'admin' || user?.role === 'company'
                ? facilityId || user?.shelterId
                : user?.shelterId;

        if ((user?.role === 'admin' || user?.role === 'company') && !shelterIdForSync) {
            toast.error('Select a facility first, then sync departments.');
            return;
        }

        setIsSyncing(true);
        setError(null);
        try {
            const response = await syncDepartments(shelterIdForSync);
            if (response.error) {
                toast.error(response.error);
                setError(response.error);
            } else {
                toast.success(response.data?.message || 'Departments sync started in the background.');
                setTimeout(() => fetchDepartments(), 5000);
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to sync departments');
            toast.error('Failed to trigger sync');
        } finally {
            setIsSyncing(false);
        }
    };

    // ── Add Department modal handlers ─────────────────────────────────────────
    const openAddModal = () => {
        setFacilityId('');
        setFacilityError('');
        setRows([emptyRow()]);
        setRowErrors([{}]);
        setIsAddModalOpen(true);
    };

    const closeAddModal = () => {
        setIsAddModalOpen(false);
        setFacilityId('');
        setFacilityError('');
        setRows([emptyRow()]);
        setRowErrors([{}]);
    };

    const handleRowChange = (
        index: number,
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
    ) => {
        const { name, value } = e.target;
        setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [name]: value } : r)));
        if (name === 'nameId' && rowErrors[index]?.name) {
            setRowErrors((prev) => prev.map((err, i) => (i === index ? { ...err, name: '' } : err)));
        }
    };

    const getDepartmentNameById = (nameId: string) =>
        departmentNames.find((option) => option.id === nameId)?.name ?? '';

    const isDepartmentNameDisabled = (nameId: string, currentIndex: number) =>
        rows.some((row, index) => index !== currentIndex && row.nameId === nameId);

    const canAddMoreRows = rows.length < departmentNames.length;

    const addRow = () => {
        setRows((prev) => [...prev, emptyRow()]);
        setRowErrors((prev) => [...prev, {}]);
    };

    const removeRow = (index: number) => {
        setRows((prev) => prev.filter((_, i) => i !== index));
        setRowErrors((prev) => prev.filter((_, i) => i !== index));
    };

    const validateAddForm = (): boolean => {
        let valid = true;
        if (!facilityId) {
            setFacilityError('Please select a facility.');
            valid = false;
        } else {
            setFacilityError('');
        }
        const newRowErrors = rows.map((r) => {
            const e: DeptRowErrors = {};
            if (!r.nameId.trim()) { e.name = 'Department name is required.'; valid = false; }
            return e;
        });

        const selectedNameIds = rows.map((r) => r.nameId).filter(Boolean);
        const hasDuplicateNames = selectedNameIds.some(
            (nameId, index) => selectedNameIds.indexOf(nameId) !== index,
        );
        if (hasDuplicateNames) {
            toast.error('Each department name can only be selected once.');
            valid = false;
        }

        setRowErrors(newRowErrors);
        return valid;
    };

    const handleAddSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validateAddForm()) return;

        setIsSubmitting(true);
        try {
            const result = await companyCreateDepartments({
                facilityId,
                departments: rows.map((r) => ({
                    name: getDepartmentNameById(r.nameId).trim(),
                    ...(r.code.trim() && { code: r.code.trim() }),
                })),
            });

            if (result.error) {
                toast.error(result.error);
                return;
            }

            const count = result.data?.data?.length ?? rows.length;
            toast.success(`${count} department${count !== 1 ? 's' : ''} created successfully`);
            closeAddModal();
            // Refresh the list so newly added departments appear
            fetchDepartments();
        } catch {
            toast.error('Something went wrong. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    // ── Edit Department modal handlers ────────────────────────────────────────
    const openEditModal = (dept: Department) => {
        setEditingDept(dept);
        setEditForm({
            name: dept.name || '',
            code: dept.code || '',
            phone: dept.phone || '',
            remark: dept.remark || '',
        });
        setEditErrors({});
        setIsEditModalOpen(true);
    };

    const closeEditModal = () => {
        setIsEditModalOpen(false);
        setEditingDept(null);
        setEditForm({ name: '', code: '', phone: '', remark: '' });
        setEditErrors({});
    };

    const handleEditFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setEditForm((prev) => ({ ...prev, [name]: value }));
        if (name === 'name' && editErrors.name) {
            setEditErrors((prev) => ({ ...prev, name: '' }));
        }
    };

    const handleEditSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editForm.name.trim()) {
            setEditErrors({ name: 'Department name is required.' });
            return;
        }
        if (!editingDept?._id) {
            toast.error('Cannot edit this record — missing record ID.');
            return;
        }

        setIsEditSubmitting(true);
        try {
            const result = await updateDepartment(editingDept._id, {
                name: editForm.name.trim(),
                ...(editForm.code.trim() && { code: editForm.code.trim() }),
                ...(editForm.phone.trim() && { phone: editForm.phone.trim() }),
                ...(editForm.remark.trim() && { remark: editForm.remark.trim() }),
            });

            if (result.error) {
                toast.error(result.error);
                return;
            }

            toast.success('Department updated successfully');
            closeEditModal();
            fetchDepartments();
        } catch {
            toast.error('Something went wrong. Please try again.');
        } finally {
            setIsEditSubmitting(false);
        }
    };

    const handleDeleteDepartment = (dept: Department) => {
        setDeptToDelete(dept);
        setIsDeleteModalOpen(true);
    };

    const handleDeleteConfirm = async () => {
        if (!deptToDelete || !deptToDelete._id) {
            toast.error('Cannot delete this record — missing record ID.');
            return;
        }

        setIsDeleting(true);
        const toastId = toast.loading('Deleting department...');
        try {
            const result = await deleteDepartment(deptToDelete._id);
            if (result.error) {
                toast.error(result.error, { id: toastId });
                return;
            }
            toast.success('Department deleted successfully', { id: toastId });
            setIsDeleteModalOpen(false);
            setDeptToDelete(null);
            fetchDepartments();
        } catch {
            toast.error('Something went wrong. Please try again.', { id: toastId });
        } finally {
            setIsDeleting(false);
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
                    <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400 max-w-xs truncate" title={dept.remark || ''}>
                        {dept.remark && dept.remark.trim() ? dept.remark.trim() : <span className="text-gray-400 italic text-xs">N/A</span>}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                        {dept.departmentId
                            ? (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                    </svg>
                                    Synced
                                </span>
                            ) : (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">
                                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                                    </svg>
                                    Pending
                                </span>
                            )
                        }
                    </td>
                    {user?.role === 'company' && (
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                            {!dept.departmentId ? (
                                <div className="flex items-center gap-2">
                                    <button
                                        onClick={() => openEditModal(dept)}
                                        title="Edit department"
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 border border-blue-300 dark:border-blue-600 rounded-md hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors cursor-pointer"
                                    >
                                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                        </svg>
                                        Edit
                                    </button>
                                    <button
                                        onClick={() => handleDeleteDepartment(dept)}
                                        title="Delete department"
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 border border-red-300 dark:border-red-600 rounded-md hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors cursor-pointer"
                                    >
                                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                        </svg>
                                        Delete
                                    </button>
                                </div>
                            ) : (
                                <span className="text-gray-400 italic text-xs">—</span>
                            )}
                        </td>
                    )}
                </tr>
                {children.map((child) => renderDepartmentRow(child, level + 1))}
            </React.Fragment>
        );
    };

    //const rootDepartments = buildDepartmentTree(departments);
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
            <div className="mb-6 flex items-start justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Departments</h1>
                    <p className="text-gray-600 dark:text-gray-400">Manage and view department structure</p>
                </div>
                {user?.role === 'company' && (
                    <button
                        onClick={openAddModal}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff2d78] hover:bg-[#e0266a] text-white font-medium rounded-md transition-colors cursor-pointer shrink-0"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        Add Department
                    </button>
                )}
            </div>

            {error && (
                <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
                    <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
                </div>
            )}

            {/* Filters Section */}
            <div className="mb-6">
                <div className="flex flex-wrap items-end gap-4">
                    {/* Department ID */}
                    <div className="flex-1 min-w-[160px]">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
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
                    <div className="flex-1 min-w-[180px]">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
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

                    {/* Actions */}
                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleApplyFilters}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff2d78] hover:bg-[#e0266a] text-white font-medium rounded-md transition-colors cursor-pointer"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            Search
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
                                        Remark
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                        Status
                                    </th>
                                    {user?.role === 'company' && (
                                        <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                            Actions
                                        </th>
                                    )}
                                </tr>
                            </thead>
                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                {displayDepartments.map((dept) => renderDepartmentRow(dept, 0))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {/* ── Add Department Modal ──────────────────────────────────────────── */}
            <Modal
                isOpen={isAddModalOpen}
                onClose={closeAddModal}
                title="Add Department"
                description="Fill in the details below to create a new department."
                maxWidth="lg"
                accent="blue"
                footer={
                    <div className="flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={closeAddModal}
                            disabled={isSubmitting}
                            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors text-sm font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="add-department-form"
                            disabled={isSubmitting}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff2d78] hover:bg-[#e0266a] text-white font-medium rounded-md transition-colors text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isSubmitting ? (
                                <>
                                    <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                    </svg>
                                    Saving...
                                </>
                            ) : (
                                'Add Department'
                            )}
                        </button>
                    </div>
                }
            >
                <form id="add-department-form" onSubmit={handleAddSubmit} noValidate className="space-y-5">

                    {/* ── Facility dropdown ── */}
                    <div className="space-y-1">
                        <label htmlFor="facilityId" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                            Facility <span className="text-red-500">*</span>
                        </label>
                        <div className="relative">
                            <select
                                id="facilityId"
                                name="facilityId"
                                value={facilityId}
                                onChange={(e) => {
                                    setFacilityId(e.target.value);
                                    if (e.target.value) setFacilityError('');
                                }}
                                className={`w-full px-3 py-2 border rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none appearance-none pr-8 ${
                                    facilityError
                                        ? 'border-red-400 dark:border-red-500'
                                        : 'border-gray-300 dark:border-gray-600'
                                }`}
                            >
                                <option value="">
                                    {facilitiesLoading ? 'Loading facilities...' : '— Select a facility —'}
                                </option>
                                {facilities.map((f) => (
                                    <option key={f._id} value={f._id}>
                                        {f.name}{f.code ? ` (${f.code})` : ''}
                                    </option>
                                ))}
                            </select>
                            <svg
                                className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"
                                fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                        </div>
                        {facilityError && (
                            <p className="text-xs text-red-500 mt-0.5">{facilityError}</p>
                        )}
                    </div>

                    {/* ── Department rows ── */}
                    {facilityId && (
                        <div className="space-y-3">
                            {/* Column headers */}
                            <div className="grid grid-cols-[1fr_1fr_auto] gap-2 px-1">
                                <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                                    Name <span className="text-red-500">*</span>
                                </span>
                                <span className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                                    Code
                                </span>
                                <span className="w-7" />
                            </div>

                            {/* Rows */}
                            <div className="space-y-2">
                                {rows.map((row, idx) => (
                                    <div key={idx} className="space-y-1">
                                        <div className="grid grid-cols-[1fr_1fr_auto] gap-2 items-center">
                                            {/* Name */}
                                            <div>
                                                <select
                                                    name="nameId"
                                                    value={row.nameId}
                                                    onChange={(e) => handleRowChange(idx, e)}
                                                    disabled={departmentNamesLoading}
                                                    className={`w-full px-2.5 py-2 text-sm border rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none appearance-none ${
                                                        rowErrors[idx]?.name
                                                            ? 'border-red-400 dark:border-red-500'
                                                            : 'border-gray-300 dark:border-gray-600'
                                                    }`}
                                                >
                                                    <option value="">
                                                        {departmentNamesLoading ? 'Loading names...' : 'Select department'}
                                                    </option>
                                                    {departmentNames.map((option) => (
                                                        <option
                                                            key={option.id}
                                                            value={option.id}
                                                            disabled={isDepartmentNameDisabled(option.id, idx)}
                                                        >
                                                            {option.name}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            {/* Code */}
                                            <input
                                                type="text"
                                                name="code"
                                                value={row.code}
                                                onChange={(e) => handleRowChange(idx, e)}
                                                placeholder="Code"
                                                className="w-full px-2.5 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                                            />
                                            {/* Remove row button */}
                                            <button
                                                type="button"
                                                onClick={() => removeRow(idx)}
                                                disabled={rows.length === 1}
                                                title="Remove row"
                                                className="w-7 h-7 flex items-center justify-center rounded-md text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                            >
                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                </svg>
                                            </button>
                                        </div>
                                        {/* Inline name error */}
                                        {rowErrors[idx]?.name && (
                                            <p className="text-xs text-red-500 pl-0.5">{rowErrors[idx].name}</p>
                                        )}
                                    </div>
                                ))}
                            </div>

                            {/* Add More button */}
                            <button
                                type="button"
                                onClick={addRow}
                                disabled={!canAddMoreRows || departmentNamesLoading || departmentNames.length === 0}
                                className="inline-flex items-center gap-1.5 text-sm text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                                Add More
                            </button>
                        </div>
                    )}

                </form>
            </Modal>

            {/* ── Edit Department Modal (company role, pending only) ────────────── */}
            <Modal
                isOpen={isEditModalOpen}
                onClose={closeEditModal}
                title="Edit Department"
                description="Update the details for this pending department."
                maxWidth="sm"
                accent="blue"
                footer={
                    <div className="flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={closeEditModal}
                            disabled={isEditSubmitting}
                            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors text-sm font-medium cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="edit-department-form"
                            disabled={isEditSubmitting}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff2d78] hover:bg-[#e0266a] text-white font-medium rounded-md transition-colors text-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isEditSubmitting ? (
                                <>
                                    <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24" aria-hidden="true">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                    </svg>
                                    Saving...
                                </>
                            ) : (
                                'Save Changes'
                            )}
                        </button>
                    </div>
                }
            >
                <form id="edit-department-form" onSubmit={handleEditSubmit} noValidate className="space-y-4">
                    {/* Name */}
                    <div className="space-y-1">
                        <label htmlFor="edit-name" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                            Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            id="edit-name"
                            type="text"
                            name="name"
                            value={editForm.name}
                            onChange={handleEditFormChange}
                            placeholder="Department name"
                            className={`w-full px-3 py-2 border rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none ${
                                editErrors.name
                                    ? 'border-red-400 dark:border-red-500'
                                    : 'border-gray-300 dark:border-gray-600'
                            }`}
                        />
                        {editErrors.name && (
                            <p className="text-xs text-red-500 mt-0.5">{editErrors.name}</p>
                        )}
                    </div>
                    {/* Code */}
                    <div className="space-y-1">
                        <label htmlFor="edit-code" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                            Code
                        </label>
                        <input
                            id="edit-code"
                            type="text"
                            name="code"
                            value={editForm.code}
                            onChange={handleEditFormChange}
                            placeholder="Department code"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>
                    {/* Phone */}
                    <div className="space-y-1">
                        <label htmlFor="edit-phone" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                            Phone
                        </label>
                        <input
                            id="edit-phone"
                            type="tel"
                            name="phone"
                            value={editForm.phone}
                            onChange={handleEditFormChange}
                            placeholder="Phone number"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>
                    {/* Remark */}
                    <div className="space-y-1">
                        <label htmlFor="edit-remark" className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                            Remark
                        </label>
                        <input
                            id="edit-remark"
                            type="text"
                            name="remark"
                            value={editForm.remark}
                            onChange={handleEditFormChange}
                            placeholder="Remark"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>
                </form>
            </Modal>

            {/* Delete Department Confirmation Modal */}
            <ConfirmationModal
                isOpen={isDeleteModalOpen}
                onClose={() => {
                    setIsDeleteModalOpen(false);
                    setDeptToDelete(null);
                }}
                onConfirm={handleDeleteConfirm}
                title="Delete Pending Department"
                message={
                    deptToDelete
                        ? `Are you sure you want to delete the pending department "${deptToDelete.name}"? This action cannot be undone.`
                        : 'Are you sure you want to delete this department?'
                }
                confirmText="Delete"
                cancelText="Cancel"
                confirmButtonColor="red"
                isLoading={isDeleting}
            />
        </div>
    );
}

