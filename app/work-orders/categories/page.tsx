'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import Modal from '@/components/Modal';
import ConfirmationModal from '@/components/ConfirmationModal';
import { useAuth } from '@/contexts/AuthContext';
import { getPermissions } from '@/lib/permissions';
import {
    getWorkOrderCategories,
    createWorkOrderCategory,
    updateWorkOrderCategory,
    deleteWorkOrderCategory,
    type WorkOrderCategory,
    type CreateWorkOrderCategoryRequest,
    type UpdateWorkOrderCategoryRequest,
} from '@/lib/api/workOrders';
import { getShelters, type Shelter } from '@/lib/api/shelters';

export default function WorkOrderCategoriesPage() {
    const { user } = useAuth();
    const permissions = getPermissions(user);
    const isAdmin = user?.role === 'admin';
    const isShelter = user?.role === 'shelter';
    const isStaff = user?.role === 'staff';
    const isCompany = user?.role === 'company';

    const [categories, setCategories] = useState<WorkOrderCategory[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState<WorkOrderCategory | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    // Shelter filter (admin only)
    const [shelters, setShelters] = useState<Shelter[]>([]);
    const [selectedShelterId, setSelectedShelterId] = useState<string>('');

    // Allow shelter users AND team_members with work order edit/add permissions
    const canAccess = isShelter || isAdmin || isStaff || isCompany || permissions.canAddWorkOrder || permissions.canEditWorkOrder;

    const [formData, setFormData] = useState<CreateWorkOrderCategoryRequest>({
        name: '',
        description: '',
        isActive: true,
    });

    // Fetch shelters for admin; set shelterId for non-admin roles
    useEffect(() => {
        if (isAdmin || isStaff || isCompany) {
            getShelters({ noPagination: true })
                .then((res) => {
                    if (res.data?.data) {
                        const list = Array.isArray(res.data.data) ? res.data.data : [];
                        setShelters(list);
                    }
                })
                .catch(() => console.error('Failed to fetch shelters'));
        } else if ((isShelter || isStaff || isCompany) && user?.shelterId) {
            setSelectedShelterId(user.shelterId);
        }
    }, [isAdmin, isShelter, isStaff, isCompany, user?.shelterId]);

    // Fetch categories whenever the selected shelter changes
    useEffect(() => {
        if (!canAccess) return;
        // Non-admin: wait until shelterId is set from JWT
        // if (!isAdmin && !selectedShelterId) return;
        fetchCategories(selectedShelterId || undefined);
    }, [selectedShelterId, canAccess]);

    const fetchCategories = async (shelterId?: string) => {
        setIsLoading(true);
        try {
            const response = await getWorkOrderCategories(shelterId);
            if (response.error) {
                toast.error(response.error);
            } else if (response.data) {
                setCategories(response.data);
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to fetch categories');
        } finally {
            setIsLoading(false);
        }
    };

    const handleOpenCreateModal = () => {
        setFormData({
            name: '',
            description: '',
            isActive: true,
        });
        setIsCreateModalOpen(true);
    };

    const handleCloseCreateModal = () => {
        setIsCreateModalOpen(false);
        setFormData({
            name: '',
            description: '',
            isActive: true,
        });
    };

    const handleOpenEditModal = (category: WorkOrderCategory) => {
        setSelectedCategory(category);
        setFormData({
            name: category.name,
            description: category.description || '',
            isActive: category.isActive !== false,
        });
        setIsEditModalOpen(true);
    };

    const handleCloseEditModal = () => {
        setIsEditModalOpen(false);
        setSelectedCategory(null);
        setFormData({
            name: '',
            description: '',
            isActive: true,
        });
    };

    const handleOpenDeleteModal = (category: WorkOrderCategory) => {
        setSelectedCategory(category);
        setIsDeleteModalOpen(true);
    };

    const handleCloseDeleteModal = () => {
        setIsDeleteModalOpen(false);
        setSelectedCategory(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);

        try {
            if (!formData.name.trim()) {
                toast.error('Category name is required');
                setIsSubmitting(false);
                return;
            }

            if (selectedCategory) {
                // Update existing category
                const updateData: UpdateWorkOrderCategoryRequest = {
                    name: formData.name.trim(),
                    description: formData.description?.trim() || undefined,
                    isActive: formData.isActive,
                    shelterId: selectedShelterId || undefined,
                };

                const response = await updateWorkOrderCategory(selectedCategory._id || (selectedCategory as any).id, updateData);
                if (response.error) {
                    toast.error(response.error);
                } else {
                    toast.success('Category updated successfully');
                    handleCloseEditModal();
                    await fetchCategories(selectedShelterId || undefined);
                }
            } else {
                // Create new category
                const createData: CreateWorkOrderCategoryRequest = {
                    name: formData.name.trim(),
                    description: formData.description?.trim() || undefined,
                    isActive: formData.isActive,
                    shelterId: selectedShelterId || undefined,
                };

                const response = await createWorkOrderCategory(createData);
                if (response.error) {
                    toast.error(response.error);
                } else {
                    toast.success('Category created successfully');
                    handleCloseCreateModal();
                    await fetchCategories(selectedShelterId || undefined);
                }
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to save category');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!selectedCategory) return;

        setIsDeleting(true);
        try {
            const response = await deleteWorkOrderCategory(selectedCategory._id || (selectedCategory as any).id);
            if (response.error) {
                toast.error(response.error);
            } else {
                toast.success('Category deleted successfully');
                handleCloseDeleteModal();
                await fetchCategories(selectedShelterId || undefined);
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to delete category');
        } finally {
            setIsDeleting(false);
        }
    };

    const handleToggleActive = async (category: WorkOrderCategory) => {
        try {
            const updateData: UpdateWorkOrderCategoryRequest = {
                isActive: !category.isActive,
            };

            const response = await updateWorkOrderCategory(category._id || (category as any).id, updateData);
            if (response.error) {
                toast.error(response.error);
            } else {
                toast.success(`Category ${!category.isActive ? 'activated' : 'deactivated'} successfully`);
                await fetchCategories(selectedShelterId || undefined);
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to update category status');
        }
    };

    if (!canAccess) {
        return (
            <div className="text-center py-8">
                <p className="text-gray-600 dark:text-gray-400">You don't have permission to access this page.</p>
            </div>
        );
    }

    return (
        <div>
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Work Order Categories</h1>
                <p className="text-gray-600 dark:text-gray-400">Manage categories for organizing work orders</p>
            </div>

            {/* Facility filter — inin only */}
            {isAdmin && (
                <div className="mb-6 flex flex-wrap items-end gap-4">
                    <div className="w-full sm:w-72">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Facility
                        </label>
                        <select
                            value={selectedShelterId}
                            onChange={(e) => { setSelectedShelterId(e.target.value); setCategories([]); }}
                            className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        >
                            <option value="">— Select a facility —</option>
                            {shelters.map((s) => (
                                <option key={s._id} value={s._id}>{s.name}</option>
                            ))}
                        </select>
                    </div>
                </div>
            )}

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-2">
                        <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                        </svg>
                        <span className="text-sm text-gray-600 dark:text-gray-400">
                            {categories.length} categor{categories.length !== 1 ? 'ies' : 'y'} configured
                        </span>
                    </div>
                    <button
                        onClick={handleOpenCreateModal}
                        disabled={isAdmin && !selectedShelterId}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        title={isAdmin && !selectedShelterId ? 'Select a facility first' : ''}
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        Add Category
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">S. No</th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">Name</th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">Description</th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">Status</th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                            {isAdmin && !selectedShelterId ? (
                                <tr key="no-facility">
                                    <td colSpan={5} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                        Select a facility above to view its categories.
                                    </td>
                                </tr>
                            ) : isLoading ? (
                                <tr key="loading">
                                    <td colSpan={5} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                        Loading categories...
                                    </td>
                                </tr>
                            ) : categories.length === 0 ? (
                                <tr key="empty">
                                    <td colSpan={5} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                        No categories configured. Click "Add Category" to get started.
                                    </td>
                                </tr>
                            ) : (
                                categories.map((category, index) => (
                                    <tr key={category._id || (category as any).id || index} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {index + 1}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                            {category.name}
                                        </td>
                                        <td className="px-6 py-4 text-sm text-gray-600 dark:text-gray-400">
                                            {category.description || '-'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                                            <button
                                                onClick={() => handleToggleActive(category)}
                                                className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full transition-colors ${category.isActive !== false
                                                    ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 hover:bg-green-200 dark:hover:bg-green-800'
                                                    : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                                                    }`}
                                            >
                                                {category.isActive !== false ? 'Active' : 'Inactive'}
                                            </button>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                            <div className="flex items-center gap-3">
                                                <button
                                                    onClick={() => handleOpenEditModal(category)}
                                                    className="text-yellow-600 dark:text-yellow-400 hover:text-yellow-800 dark:hover:text-yellow-600"
                                                    title="Edit Category"
                                                >
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth={2}
                                                            d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                                        />
                                                    </svg>
                                                </button>
                                                <button
                                                    onClick={() => handleOpenDeleteModal(category)}
                                                    className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600"
                                                    title="Delete Category"
                                                >
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth={2}
                                                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                                        />
                                                    </svg>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Create/Edit Modal */}
            <Modal
                isOpen={isCreateModalOpen || isEditModalOpen}
                onClose={selectedCategory ? handleCloseEditModal : handleCloseCreateModal}
                accent="blue"
                title={selectedCategory ? 'Edit Category' : 'Add Category'}
                description={selectedCategory ? 'Update the category information below' : 'Enter the category information below'}
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="mb-6 flex flex-wrap items-end gap-4">
                        <div className="w-full ">
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Facility
                            </label>
                            <select
                                value={selectedShelterId}
                                onChange={(e) => { setSelectedShelterId(e.target.value); setCategories([]); }}
                                className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            >
                                <option value="">— Select a facility —</option>
                                {shelters.map((s) => (
                                    <option key={s._id} value={s._id}>{s.name}</option>
                                ))}
                            </select>
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Category Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="e.g., Plumbing, Electrical, HVAC"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Description (Optional)
                        </label>
                        <textarea
                            value={formData.description || ''}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            placeholder="Enter category description"
                            rows={3}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            id="isActive"
                            checked={formData.isActive}
                            onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        <label htmlFor="isActive" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                            Active
                        </label>
                        <p className="text-xs text-gray-500 dark:text-gray-400 ml-2">
                            Only active categories will be available for selection
                        </p>
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            type="button"
                            onClick={selectedCategory ? handleCloseEditModal : handleCloseCreateModal}
                            disabled={isSubmitting}
                            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isSubmitting
                                ? selectedCategory
                                    ? 'Updating...'
                                    : 'Creating...'
                                : selectedCategory
                                    ? 'Update Category'
                                    : 'Add Category'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Delete Confirmation Modal */}
            <ConfirmationModal
                isOpen={isDeleteModalOpen}
                onClose={handleCloseDeleteModal}
                onConfirm={handleDelete}
                title="Delete Category"
                message={`Are you sure you want to delete "${selectedCategory?.name}"? This action cannot be undone.`}
                confirmText="Delete"
                cancelText="Cancel"
                isLoading={isDeleting}
                confirmButtonColor="red"
            />
        </div>
    );
}
