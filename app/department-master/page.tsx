'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  getDepartmentMasters,
  createDepartmentMaster,
  updateDepartmentMaster,
  deleteDepartmentMaster,
  type DepartmentMaster,
} from '@/lib/api/departmentMaster';
import { useAuth } from '@/contexts/AuthContext';
import Modal from '@/components/Modal';
import ConfirmationModal from '@/components/ConfirmationModal';
import toast from 'react-hot-toast';

export default function DepartmentMasterPage() {
  const { user } = useAuth();

  // States
  const [departments, setDepartments] = useState<DepartmentMaster[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Search filter
  const [searchQuery, setSearchQuery] = useState('');

  // Add Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newIsActive, setNewIsActive] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Edit Modal State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<DepartmentMaster | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editIsActive, setEditIsActive] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  // Delete Modal State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deptToDelete, setDeptToDelete] = useState<DepartmentMaster | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Fetch departments
  const fetchDepartments = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await getDepartmentMasters();
      if (response.error) {
        setError(response.error);
        setDepartments([]);
      } else if (response.data) {
        setDepartments(response.data);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch departments');
      setDepartments([]);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === 'admin') {
      fetchDepartments();
    }
  }, [user]);

  // Filtered list based on search
  const filteredDepartments = useMemo(() => {
    if (!searchQuery.trim()) return departments;
    const query = searchQuery.toLowerCase().trim();
    return departments.filter((dept) =>
      dept.title.toLowerCase().includes(query)
    );
  }, [departments, searchQuery]);

  // Add submit handler
  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setAddError('Title is required');
      return;
    }
    setAddError(null);
    setIsSubmitting(true);
    try {
      const response = await createDepartmentMaster(newTitle.trim(), newIsActive);
      if (response.error) {
        setAddError(response.error);
        toast.error(response.error);
      } else {
        toast.success(response.message || 'Department created successfully');
        setIsAddModalOpen(false);
        setNewTitle('');
        setNewIsActive(true);
        fetchDepartments();
      }
    } catch {
      setAddError('Something went wrong. Please try again.');
      toast.error('Failed to create department');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Edit submit handler
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDept) return;
    if (!editTitle.trim()) {
      setEditError('Title is required');
      return;
    }
    setEditError(null);
    setIsUpdating(true);
    try {
      const response = await updateDepartmentMaster(editingDept.id, editTitle.trim(), editIsActive);
      if (response.error) {
        setEditError(response.error);
        toast.error(response.error);
      } else {
        toast.success(response.message || 'Department updated successfully');
        setIsEditModalOpen(false);
        setEditingDept(null);
        setEditTitle('');
        setEditIsActive(true);
        fetchDepartments();
      }
    } catch {
      setEditError('Something went wrong. Please try again.');
      toast.error('Failed to update department');
    } finally {
      setIsUpdating(false);
    }
  };

  // Delete confirm handler
  const handleDeleteConfirm = async () => {
    if (!deptToDelete) return;
    setIsDeleting(true);
    const toastId = toast.loading('Deleting department...');
    try {
      const response = await deleteDepartmentMaster(deptToDelete.id);
      if (response.error) {
        toast.error(response.error, { id: toastId });
      } else {
        toast.success(response.data?.message || 'Department deleted successfully', { id: toastId });
        setIsDeleteModalOpen(false);
        setDeptToDelete(null);
        fetchDepartments();
      }
    } catch {
      toast.error('Failed to delete department', { id: toastId });
    } finally {
      setIsDeleting(false);
    }
  };

  // Guard: Admin only
  if (user?.role !== 'admin') {
    return (
      <div className="text-center py-12 px-4">
        <div className="max-w-md mx-auto bg-white dark:bg-gray-800 p-8 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm">
          <svg className="w-12 h-12 mx-auto text-red-500 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-2">Access Denied</h2>
          <p className="text-gray-600 dark:text-gray-400">You do not have permission to view this page. This screen is restricted to Super Administrators.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Department Master</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage the global master department lists for all systems</p>
        </div>
        <button
          onClick={() => {
            setNewTitle('');
            setNewIsActive(true);
            setAddError(null);
            setIsAddModalOpen(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#ff2d78] hover:bg-[#e0266a] text-white font-medium rounded-lg shadow-sm transition-all transform hover:scale-[1.02] cursor-pointer shrink-0"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Add Department
        </button>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg flex items-start gap-3">
          <svg className="w-5 h-5 text-red-600 dark:text-red-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div>
            <h4 className="font-semibold text-red-800 dark:text-red-200 text-sm">Error loading data</h4>
            <p className="text-sm text-red-700 dark:text-red-300 mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* Controls: Search */}
      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm flex flex-col sm:flex-row gap-4 items-center">
        <div className="relative w-full max-w-md">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search departments by title..."
            className="w-full pl-10 pr-4 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-colors"
          />
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
        {searchQuery && (
          <button
            onClick={() => setSearchQuery('')}
            className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 font-medium cursor-pointer"
          >
            Clear Search
          </button>
        )}
      </div>

      {/* Main List */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between flex-wrap gap-2">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">Global Department List</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              {isLoading ? 'Refreshing list...' : `Total: ${filteredDepartments.length} records`}
            </p>
          </div>
          <button
            onClick={fetchDepartments}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-300 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <svg className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Reload
          </button>
        </div>

        <div className="overflow-x-auto">
          {isLoading && departments.length === 0 ? (
            <div className="px-6 py-16 text-center text-gray-500 dark:text-gray-400">
              <svg className="animate-spin h-9 w-9 mx-auto mb-3 text-blue-500" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              <p className="font-medium">Loading department master list...</p>
            </div>
          ) : filteredDepartments.length === 0 ? (
            <div className="px-6 py-16 text-center text-gray-500 dark:text-gray-400">
              <svg className="w-14 h-14 mx-auto mb-3 text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
              </svg>
              <p className="font-semibold text-base">No departments found</p>
              <p className="text-sm text-gray-400 dark:text-gray-500 mt-1">
                {searchQuery ? 'Adjust your search query' : 'Click "Add Department" to get started'}
              </p>
            </div>
          ) : (
            <table className="w-full min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-6 py-3.5 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">S.No.</th>
                  <th className="px-6 py-3.5 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Department Title</th>
                  <th className="px-6 py-3.5 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3.5 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Created Date</th>
                  <th className="px-6 py-3.5 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Updated Date</th>
                  <th className="px-6 py-3.5 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {filteredDepartments.map((dept, index) => (
                  <tr key={dept.id} className="hover:bg-gray-50/80 dark:hover:bg-gray-700/50 transition-colors">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">{index + 1}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-gray-900 dark:text-white">{dept.title}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      {dept.isActive ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400">
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                      {dept.createdAt ? new Date(dept.createdAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      }) : <span className="text-gray-400 italic text-xs">N/A</span>}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                      {dept.updatedAt ? new Date(dept.updatedAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      }) : <span className="text-gray-400 italic text-xs">N/A</span>}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => {
                            setEditingDept(dept);
                            setEditTitle(dept.title);
                            setEditIsActive(dept.isActive ?? true);
                            setEditError(null);
                            setIsEditModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 border border-blue-200 dark:border-blue-800 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors cursor-pointer"
                          title="Edit department"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                          Edit
                        </button>
                        <button
                          onClick={() => {
                            setDeptToDelete(dept);
                            setIsDeleteModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors cursor-pointer"
                          title="Delete department"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                          </svg>
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* ── Add Department Modal ──────────────────────────────────────────── */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title="Add Department Master"
        description="Create a new global department option for the system."
        maxWidth="md"
        accent="blue"
        footer={
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-semibold border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-dept-form"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#ff2d78] hover:bg-[#e0266a] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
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
        <form id="add-dept-form" onSubmit={handleAddSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="add-title" className="block text-sm font-semibold text-gray-700 dark:text-gray-300">
              Department Title <span className="text-red-500">*</span>
            </label>
            <input
              id="add-title"
              type="text"
              value={newTitle}
              onChange={(e) => {
                setNewTitle(e.target.value);
                if (e.target.value) setAddError(null);
              }}
              placeholder="e.g. Software Engineering"
              className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-colors ${
                addError ? 'border-red-400 dark:border-red-500' : 'border-gray-300 dark:border-gray-600'
              }`}
            />
            {addError && (
              <p className="text-xs text-red-500 font-medium">{addError}</p>
            )}
          </div>
          <div className="flex items-center gap-3 pt-2">
            <input
              id="add-is-active"
              type="checkbox"
              checked={newIsActive}
              onChange={(e) => setNewIsActive(e.target.checked)}
              className="w-4.5 h-4.5 text-blue-600 border-gray-300 dark:border-gray-600 rounded focus:ring-blue-500 dark:bg-gray-700 dark:ring-offset-gray-800 focus:ring-2 cursor-pointer"
            />
            <label htmlFor="add-is-active" className="text-sm font-semibold text-gray-700 dark:text-gray-300 cursor-pointer">
              Active Status
            </label>
          </div>
        </form>
      </Modal>

      {/* ── Edit Department Modal ─────────────────────────────────────────── */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setEditingDept(null);
        }}
        title="Edit Department Master"
        description="Update the department title. Changes will reflect globally."
        maxWidth="md"
        accent="blue"
        footer={
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => {
                setIsEditModalOpen(false);
                setEditingDept(null);
              }}
              disabled={isUpdating}
              className="px-4 py-2 text-sm font-semibold border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="edit-dept-form"
              disabled={isUpdating}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            >
              {isUpdating ? (
                <>
                  <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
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
        <form id="edit-dept-form" onSubmit={handleEditSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="edit-title" className="block text-sm font-semibold text-gray-700 dark:text-gray-300">
              Department Title <span className="text-red-500">*</span>
            </label>
            <input
              id="edit-title"
              type="text"
              value={editTitle}
              onChange={(e) => {
                setEditTitle(e.target.value);
                if (e.target.value) setEditError(null);
              }}
              placeholder="e.g. Software Engineering"
              className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-colors ${
                editError ? 'border-red-400 dark:border-red-500' : 'border-gray-300 dark:border-gray-600'
              }`}
            />
            {editError && (
              <p className="text-xs text-red-500 font-medium">{editError}</p>
            )}
          </div>
          <div className="flex items-center gap-3 pt-2">
            <input
              id="edit-is-active"
              type="checkbox"
              checked={editIsActive}
              onChange={(e) => setEditIsActive(e.target.checked)}
              className="w-4.5 h-4.5 text-blue-600 border-gray-300 dark:border-gray-600 rounded focus:ring-blue-500 dark:bg-gray-700 dark:ring-offset-gray-800 focus:ring-2 cursor-pointer"
            />
            <label htmlFor="edit-is-active" className="text-sm font-semibold text-gray-700 dark:text-gray-300 cursor-pointer">
              Active Status
            </label>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDeptToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Department Master"
        message={
          deptToDelete
            ? `Are you sure you want to delete the department "${deptToDelete.title}"? This will delete it globally from the system and cannot be undone.`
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
