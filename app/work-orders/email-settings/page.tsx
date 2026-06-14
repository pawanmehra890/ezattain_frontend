'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import Modal from '@/components/Modal';
import ConfirmationModal from '@/components/ConfirmationModal';
import { useAuth } from '@/contexts/AuthContext';
import {
    getWorkOrderEmails,
    createWorkOrderEmail,
    updateWorkOrderEmail,
    deleteWorkOrderEmail,
    getWorkOrderCategories,
    type WorkOrderEmail,
    type CreateWorkOrderEmailRequest,
    type UpdateWorkOrderEmailRequest,
    type WorkOrderCategory,
} from '@/lib/api/workOrders';
import { getShelters, type Shelter } from '@/lib/api/shelters';
import { formatFacilityFromRecord, formatFacilityById } from '@/lib/utils/facilityDisplay';

export default function WorkOrderEmailSettingsPage() {
    const { user } = useAuth();
    const router = useRouter();
    const [emails, setEmails] = useState<WorkOrderEmail[]>([]);
    const [categories, setCategories] = useState<WorkOrderCategory[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isLoadingCategories, setIsLoadingCategories] = useState(false);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [selectedEmail, setSelectedEmail] = useState<WorkOrderEmail | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [shelters, setShelters] = useState<Shelter[]>([]);

    const isAdmin = user?.role === 'admin';
    const isShelter = user?.role === 'shelter';

    // Redirect admin users away from this page
    useEffect(() => {
        if (isAdmin) {
            router.push('/work-orders');
        }
    }, [isAdmin, router]);

    const [formData, setFormData] = useState<CreateWorkOrderEmailRequest>({
        email: '',
        name: '',
        isActive: false,
        categoryId: undefined,
    });
    const [selectedShelterId, setSelectedShelterId] = useState<string>('');

    const getShelterIdString = (shelterId: string | null | { _id: string; name: string; code?: string } | undefined): string => {
        if (!shelterId) return '';
        if (typeof shelterId === 'string') return shelterId;
        return shelterId._id;
    };

    useEffect(() => {
        // if (!isAdmin && isShelter) {
        fetchEmails();
        fetchCategories();
        fetchShelters();
        // }
    }, [isAdmin, isShelter, user?.shelterId]);

    const fetchShelters = async () => {
        try {
            const response = await getShelters({ noPagination: true, requireCredentials: true });
            if (response.data?.data) {
                const shelterData = Array.isArray(response.data.data) ? response.data.data : [];
                setShelters(shelterData);
            }
        } catch (err) {
            console.error('Error fetching shelters:', err);
        }
    };

    const fetchEmails = async () => {
        setIsLoading(true);
        try {
            const shelterId = user?.shelterId || undefined;
            const response = await getWorkOrderEmails(shelterId);
            if (response.error) {
                toast.error(response.error);
            } else if (response.data) {
                console.log('response', response)
                setEmails(response.data);
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to fetch emails');
        } finally {
            setIsLoading(false);
        }
    };



    const fetchCategories = async () => {
        setIsLoadingCategories(true);
        try {
            const response = await getWorkOrderCategories();
            if (response.error) {
                toast.error(response.error);
                setCategories([]);
            } else if (response.data) {
                console.log('Categories fetched:', response.data);
                setCategories(response.data);
            } else {
                setCategories([]);
            }
        } catch (err) {
            console.error('Error fetching categories:', err);
            toast.error(err instanceof Error ? err.message : 'Failed to fetch categories');
            setCategories([]);
        } finally {
            setIsLoadingCategories(false);
        }
    };


    const handleOpenCreateModal = () => {
        setFormData({
            email: '',
            name: '',
            isActive: false,
            categoryId: undefined,
        });
        setSelectedShelterId('');
        // Refresh categories when opening modal
        if (categories.length === 0) {
            fetchCategories();
        }
        setIsCreateModalOpen(true);
    };

    const handleCloseCreateModal = () => {
        setIsCreateModalOpen(false);
        setFormData({
            email: '',
            name: '',
            isActive: false,
            categoryId: undefined,
        });
        setSelectedShelterId('');
    };

    const handleOpenEditModal = (email: WorkOrderEmail) => {
        setSelectedEmail(email);
        const categoryId = typeof email.categoryId === 'object' ? email.categoryId._id : email.categoryId;
        setFormData({
            email: email.email,
            name: email.name || '',
            isActive: email.isActive,
            categoryId: categoryId || undefined,
        });
        setSelectedShelterId(getShelterIdString(email.shelterId) || user?.shelterId || '');
        setIsEditModalOpen(true);
    };

    const handleCloseEditModal = () => {
        setIsEditModalOpen(false);
        setSelectedEmail(null);
        setFormData({
            email: '',
            name: '',
            isActive: false,
            categoryId: undefined,
        });
        setSelectedShelterId('');
    };

    const handleOpenDeleteModal = (email: WorkOrderEmail) => {
        setSelectedEmail(email);
        setIsDeleteModalOpen(true);
    };

    const handleCloseDeleteModal = () => {
        setIsDeleteModalOpen(false);
        setSelectedEmail(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);

        try {
            // Validate email format
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(formData.email.trim())) {
                toast.error('Please enter a valid email address');
                setIsSubmitting(false);
                return;
            }

            if (selectedEmail) {
                // Update existing email
                const shelterId =
                    getShelterIdString(selectedEmail.shelterId) ||
                    selectedShelterId ||
                    user?.shelterId ||
                    undefined;

                const updateData: UpdateWorkOrderEmailRequest = {
                    email: formData.email.trim(),
                    name: formData.name?.trim() || undefined,
                    isActive: formData.isActive,
                    categoryId: formData.categoryId || undefined,
                    shelterId,
                };

                const response = await updateWorkOrderEmail(selectedEmail._id || (selectedEmail as any).id, updateData);
                if (response.error) {
                    toast.error(response.error);
                } else {
                    toast.success('Email updated successfully');
                    handleCloseEditModal();
                    await fetchEmails();
                }
            } else {
                // Create new email
                const createData: CreateWorkOrderEmailRequest = {
                    email: formData.email.trim(),
                    name: formData.name?.trim() || undefined,
                    isActive: formData.isActive,
                    categoryId: formData.categoryId || undefined,
                    shelterId: selectedShelterId || user?.shelterId || undefined,
                };

                const response = await createWorkOrderEmail(createData);
                if (response.error) {
                    toast.error(response.error);
                } else {
                    toast.success('Email added successfully');
                    handleCloseCreateModal();
                    await fetchEmails();
                }
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to save email');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!selectedEmail) return;

        setIsDeleting(true);
        try {
            const response = await deleteWorkOrderEmail(
                selectedEmail._id || (selectedEmail as any).id,
                getShelterIdString(selectedEmail.shelterId) || undefined
            );
            if (response.error) {
                toast.error(response.error);
            } else {
                toast.success('Email deleted successfully');
                handleCloseDeleteModal();
                await fetchEmails();
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to delete email');
        } finally {
            setIsDeleting(false);
        }
    };

    const handleToggleActive = async (email: WorkOrderEmail) => {
        try {
            const updateData: UpdateWorkOrderEmailRequest = {
                isActive: !email.isActive,
                shelterId: getShelterIdString(email.shelterId) || undefined,
            };

            const response = await updateWorkOrderEmail(email._id || (email as any).id, updateData);
            if (response.error) {
                toast.error(response.error);
            } else {
                toast.success(`Email ${!email.isActive ? 'activated' : 'deactivated'} successfully`);
                await fetchEmails();
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to update email status');
        }
    };

    // Filter emails - show global emails (shelterId is null) + those belonging to the user's facilities
    const filteredEmails = emails.filter((email) => {
        const emailShelterId = getShelterIdString(email.shelterId);

        // If a specific facility is currently selected
        if (user?.shelterId) {
            return !emailShelterId || emailShelterId === user.shelterId;
        }

        // If "All Facilities" is selected (only possible for company/admin role)
        // Show emails that belong to one of the user's facilities, or global/null shelterId emails
        const myShelterIds = shelters.map((s) => s._id);
        return !emailShelterId || myShelterIds.includes(emailShelterId);
    });

    // Filter categories shown in the Add/Edit modal based on the selected facility in the modal
    const modalFilteredCategories = categories.filter((cat) => {
        if (cat.isActive === false) return false;

        const catShelterId = getShelterIdString(cat.shelterId);
        if (selectedShelterId) {
            return !catShelterId || catShelterId === selectedShelterId;
        }

        // If "All Facilities" is selected in the modal
        const myShelterIds = shelters.map((s) => s._id);
        return !catShelterId || myShelterIds.includes(catShelterId);
    });

    // Helper to get category name
    const getCategoryName = (email: WorkOrderEmail): string => {
        if (email.category) return email.category;
        if (typeof email.categoryId === 'object' && email.categoryId?.name) {
            return email.categoryId.name;
        }
        if (typeof email.categoryId === 'string') {
            const category = categories.find(c => c._id === email.categoryId);
            return category?.name || '-';
        }
        return '-';
    };

    const getFacilityDisplay = (item: any) => {
        const fromRecord = formatFacilityFromRecord(item);
        if (fromRecord !== '-') return fromRecord;
        const shelterId = typeof item.shelterId === 'object' ? item.shelterId?._id : item.shelterId;
        return formatFacilityById(shelterId, shelters);
    };


    return (
        <div>
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Vendor List</h1>
                <p className="text-gray-600 dark:text-gray-400">Manage email addresses for work order notifications</p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center gap-2">
                        <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                        </svg>
                        <span className="text-sm text-gray-600 dark:text-gray-400">
                            {filteredEmails.length}   Vendor
                        </span>
                    </div>
                    <button
                        onClick={handleOpenCreateModal}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        Add Vendor
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">S. No</th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">Email</th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">Name</th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">Category</th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">Facility</th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">Status</th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">Action</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                            {isLoading ? (
                                <tr key="loading">
                                    <td colSpan={7} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                        Loading emails...
                                    </td>
                                </tr>
                            ) : filteredEmails.length === 0 ? (
                                <tr key="empty">
                                    <td colSpan={7} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                        No Vendor. Click "Add Email" to get started.
                                    </td>
                                </tr>
                            ) : (
                                filteredEmails.map((email, index) => (
                                    <tr key={email._id || email.id || index} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {index + 1}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                                            {email.email}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {email.name || '-'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {getCategoryName(email)}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {getFacilityDisplay(email)}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                                            <button
                                                onClick={() => handleToggleActive(email)}
                                                className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full transition-colors ${email.isActive
                                                    ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200 hover:bg-green-200 dark:hover:bg-green-800'
                                                    : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                                                    }`}
                                            >
                                                {email.isActive ? 'Active' : 'Inactive'}
                                            </button>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                            <div className="flex items-center gap-3">
                                                <button
                                                    onClick={() => handleOpenEditModal(email)}
                                                    className="text-yellow-600 dark:text-yellow-400 hover:text-yellow-800 dark:hover:text-yellow-600"
                                                    title="Edit Email"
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
                                                    onClick={() => handleOpenDeleteModal(email)}
                                                    className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600"
                                                    title="Delete Email"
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
                onClose={selectedEmail ? handleCloseEditModal : handleCloseCreateModal}
                accent="blue"
                title={selectedEmail ? 'Edit Vendor' : 'Add Vendor'}
                description={selectedEmail ? 'Update the email information below' : 'Enter the Vendor information below'}
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Facility
                        </label>
                        <select
                            value={selectedShelterId}
                            onChange={(e) => setSelectedShelterId(e.target.value)}
                            disabled={!!selectedEmail}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <option value="">All Facilities</option>
                            {shelters.map((shelter) => (
                                <option key={shelter._id} value={shelter._id}>
                                    {shelter.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Email Address <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="email"
                            required
                            value={formData.email}
                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                            placeholder="e.g., notifications@example.com"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Name (Optional)
                        </label>
                        <input
                            type="text"
                            value={formData.name || ''}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="e.g., Maintenance Team"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Category (Optional)
                        </label>
                        <select
                            value={formData.categoryId || ''}
                            onChange={(e) => setFormData({ ...formData, categoryId: e.target.value || undefined })}
                            disabled={isLoadingCategories || !!selectedEmail}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <option value="">Select Category</option>
                            {isLoadingCategories ? (
                                <option disabled>Loading categories...</option>
                            ) : modalFilteredCategories.length === 0 ? (
                                <option disabled>No categories available</option>
                            ) : (
                                modalFilteredCategories.map((category) => (
                                    <option key={category._id} value={category._id}>
                                        {category.name}
                                    </option>
                                ))
                            )}
                        </select>
                        {modalFilteredCategories.length > 0 && (
                            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                {modalFilteredCategories.length} active categor{modalFilteredCategories.length !== 1 ? 'ies' : 'y'} available
                            </p>
                        )}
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
                            Only active emails will receive work order notifications
                        </p>
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            type="button"
                            onClick={selectedEmail ? handleCloseEditModal : handleCloseCreateModal}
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
                                ? selectedEmail
                                    ? 'Updating...'
                                    : 'Creating...'
                                : selectedEmail
                                    ? 'Update Email'
                                    : 'Add Vendor'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Delete Confirmation Modal */}
            <ConfirmationModal
                isOpen={isDeleteModalOpen}
                onClose={handleCloseDeleteModal}
                onConfirm={handleDelete}
                title="Delete Email"
                message={`Are you sure you want to delete "${selectedEmail?.email}"? This action cannot be undone.`}
                confirmText="Delete"
                cancelText="Cancel"
                isLoading={isDeleting}
                confirmButtonColor="red"
            />
        </div>
    );
}
