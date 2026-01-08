'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { getShelters, createShelter, updateShelterCredentials, updateShelterToken, deleteShelter, type Shelter, type CreateShelterRequest } from '@/lib/api/shelters';
import { formatDateMDY } from '@/lib/utils/date';
import Modal from '@/components/Modal';
import { useAuth } from '@/contexts/AuthContext';
import { getPermissions } from '@/lib/permissions';

export default function SheltersPage() {
    const { user } = useAuth();
    const permissions = getPermissions(user);
    const [shelters, setShelters] = useState<Shelter[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isCredentialsModalOpen, setIsCredentialsModalOpen] = useState(false);
    const [isTokenModalOpen, setIsTokenModalOpen] = useState(false);
    const [selectedShelter, setSelectedShelter] = useState<Shelter | null>(null);
    const [editingShelterId, setEditingShelterId] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isUpdatingCredentials, setIsUpdatingCredentials] = useState(false);
    const [isUpdatingToken, setIsUpdatingToken] = useState(false);
    const [formData, setFormData] = useState<CreateShelterRequest>({
        name: '',
        code: '',
        address: '',
        city: '',
        phone: '',
        isActive: true,
    });
    const [credentialsData, setCredentialsData] = useState({
        email: '',
        password: '',
    });
    const [tokenData, setTokenData] = useState({
        token: '',
        customerId: '',
    });

    // Fetch shelters on mount
    useEffect(() => {
        fetchShelters();
    }, []);

    const fetchShelters = async () => {
        setIsLoading(true);
        try {
            const response = await getShelters();
            if (response.error) {
                toast.error(response.error);
                return;
            }
            if (response.data?.data) {
                const sheltersData = Array.isArray(response.data.data) ? response.data.data : [response.data.data];
                setShelters(sheltersData);
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to fetch shelters');
        } finally {
            setIsLoading(false);
        }
    };

    const filteredShelters = shelters.filter(
        (shelter) =>
            shelter.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            shelter.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
            shelter.phone.includes(searchQuery) ||
            shelter.code.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handleOpenModal = () => {
        // Open in "create" mode
        setEditingShelterId(null);
        setFormData({
            name: '',
            code: '',
            address: '',
            city: '',
            phone: '',
            isActive: true,
        });
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEditingShelterId(null);
        setFormData({
            name: '',
            code: '',
            address: '',
            city: '',
            phone: '',
            isActive: true,
        });
    };

    const handleOpenEditModal = (shelter: Shelter) => {
        // Open same modal in "edit" mode with existing shelter data
        setEditingShelterId(shelter._id);
        setFormData({
            name: shelter.name,
            code: shelter.code,
            address: shelter.address || '',
            city: shelter.city,
            phone: shelter.phone,
            isActive: shelter.isActive ?? true,
        });
        setIsModalOpen(true);
    };

    const handleOpenCredentialsModal = (shelter: Shelter) => {
        setSelectedShelter(shelter);
        setCredentialsData({
            email: shelter.email || '',
            password: '',
        });
        setIsCredentialsModalOpen(true);
    };

    const handleCloseCredentialsModal = () => {
        setIsCredentialsModalOpen(false);
        setSelectedShelter(null);
        setCredentialsData({
            email: '',
            password: '',
        });
    };

    const handleOpenTokenModal = (shelter: Shelter) => {
        setSelectedShelter(shelter);
        setTokenData({
            token: shelter.token || '',
            customerId: shelter.customerId?.toString() || '',
        });
        setIsTokenModalOpen(true);
    };

    const handleCloseTokenModal = () => {
        setIsTokenModalOpen(false);
        setSelectedShelter(null);
        setTokenData({
            token: '',
            customerId: '',
        });
    };

    const handleDeleteShelter = async (shelter: Shelter) => {
        if (!window.confirm(`Are you sure you want to delete shelter "${shelter.name}"?`)) {
            return;
        }

        try {
            const response = await deleteShelter(shelter._id);
            if (response.error) {
                toast.error(response.error);
                return;
            }

            toast.success('Shelter deleted successfully!');
            await fetchShelters();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to delete shelter');
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);

        try {
            // Validate phone: only digits and less than or equal to 10 digits
            const phoneRegex = /^\d{1,10}$/;
            if (!phoneRegex.test(formData.phone)) {
                toast.error('Phone number must contain only digits and be at most 10 digits long.');
                setIsSubmitting(false);
                return;
            }

            // Use same POST API for both create and update.
            // Backend will treat it as update when `id` is present.
            const payload: any = {
                name: formData.name,
                code: formData.code,
                address: formData.address,
                city: formData.city,
                phone: formData.phone,
                isActive: formData.isActive ?? true,
            };

            if (editingShelterId) {
                payload.id = editingShelterId;
            }

            const response = await createShelter(payload);
            if (response.error) {
                toast.error(response.error);
                return;
            }

            toast.success(editingShelterId ? 'Shelter updated successfully!' : 'Shelter created successfully!');

            handleCloseModal();
            await fetchShelters();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to save shelter');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleUpdateCredentials = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedShelter) return;

        if (!credentialsData.email || !credentialsData.password) {
            toast.error('Please fill in both email and password');
            return;
        }

        setIsUpdatingCredentials(true);

        try {
            const response = await updateShelterCredentials(selectedShelter._id, credentialsData);
            if (response.error) {
                toast.error(response.error);
                return;
            }

            toast.success('Credentials updated successfully!');
            handleCloseCredentialsModal();
            await fetchShelters();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to update credentials');
        } finally {
            setIsUpdatingCredentials(false);
        }
    };

    const handleUpdateToken = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedShelter) return;

        if (!tokenData.token || !tokenData.customerId) {
            toast.error('Please fill in both Token and Customer ID');
            return;
        }

        setIsUpdatingToken(true);

        try {
            const response = await updateShelterToken(selectedShelter._id, {
                token: tokenData.token,
                customerId: tokenData.customerId,
            });
            if (response.error) {
                toast.error(response.error);
                return;
            }

            toast.success('Token and Customer ID updated successfully!');
            handleCloseTokenModal();
            await fetchShelters();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to update token and customer ID');
        } finally {
            setIsUpdatingToken(false);
        }
    };

    return (
        <div>
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Shelters</h1>
                <p className="text-gray-600 dark:text-gray-400">Manage all shelter facilities</p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="relative flex-1 max-w-md">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <svg
                                className="w-5 h-5 text-gray-400"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                                />
                            </svg>
                        </div>
                        <input
                            type="text"
                            placeholder="Search shelters..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>
                    <button
                        onClick={() => handleOpenModal()}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        Add Shelter
                    </button>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50 dark:bg-gray-900">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    S.No.
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Shelter Name
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Shelter Code
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    City
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Phone
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Email Login
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Created At
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Updated At
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Status
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={10} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                        Loading shelters...
                                    </td>
                                </tr>
                            ) : filteredShelters.length === 0 ? (
                                <tr>
                                    <td colSpan={10} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                        No shelters found
                                    </td>
                                </tr>
                            ) : (
                                filteredShelters.map((shelter, index) => (
                                    <tr key={shelter._id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {index + 1}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                            {shelter.name}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {shelter.code}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {shelter.city}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {shelter.phone}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {shelter.email || '-'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {formatDateMDY(shelter.createdAt)}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {formatDateMDY(shelter.updatedAt)}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${shelter.isActive ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                                                }`}>
                                                {shelter.isActive ? 'Active' : 'Inactive'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                            <div className="flex items-center gap-3">
                                                {permissions.canManageShelters && (
                                                    <button
                                                        onClick={() => handleOpenEditModal(shelter)}
                                                        className="text-yellow-600 dark:text-yellow-400 hover:text-yellow-800 dark:hover:text-yellow-600"
                                                        title="Update Shelter"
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
                                                )}
                                                <button
                                                    onClick={() => handleOpenCredentialsModal(shelter)}
                                                    className="text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-600"
                                                    title="Create/Update Credentials"
                                                >
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth={2}
                                                            d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                                                        />
                                                    </svg>
                                                </button>
                                                <button
                                                    onClick={() => handleOpenTokenModal(shelter)}
                                                    className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-600"
                                                    title="Manage Token & Customer ID"
                                                >
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth={2}
                                                            d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
                                                        />
                                                    </svg>
                                                </button>
                                                {/* {permissions.canManageShelters && (
                                                    <button
                                                        onClick={() => handleDeleteShelter(shelter)}
                                                        className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600"
                                                        title="Delete Shelter"
                                                    >
                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path
                                                                strokeLinecap="round"
                                                                strokeLinejoin="round"
                                                                strokeWidth={2}
                                                                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5-3h4m-6 0a1 1 0 011-1h4a1 1 0 011 1m-6 0H5m6 4v8m4-8v8"
                                                            />
                                                        </svg>
                                                    </button>
                                                )} */}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add / Update Shelter Modal */}
            <Modal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                title={editingShelterId ? 'Update Shelter' : 'Add New Shelter'}
                description={editingShelterId ? 'Update the shelter information below' : 'Enter the shelter information below'}
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Shelter Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="e.g., Downtown Shelter"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Shelter Code <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.code}
                            onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                            placeholder="e.g., DS-001"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Address <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.address}
                            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                            placeholder="e.g., 123 Main Street"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            City <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.city}
                            onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                            placeholder="e.g., New York"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Phone <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="tel"
                            required
                            value={formData.phone}
                            onChange={(e) => {
                                // Allow only digits and limit to max 10 characters
                                const numericValue = e.target.value.replace(/\D/g, '').slice(0, 10);
                                setFormData({ ...formData, phone: numericValue });
                            }}
                            placeholder="e.g., 9876543210"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Status <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={formData.isActive ? 'active' : 'inactive'}
                            onChange={(e) => setFormData({ ...formData, isActive: e.target.value === 'active' })}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        >
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                        </select>
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            type="button"
                            onClick={handleCloseModal}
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
                                ? editingShelterId
                                    ? 'Updating...'
                                    : 'Creating...'
                                : editingShelterId
                                    ? 'Update Shelter'
                                    : 'Create Shelter'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Credentials Modal */}
            <Modal
                isOpen={isCredentialsModalOpen}
                onClose={handleCloseCredentialsModal}
                title={selectedShelter ? `Manage Credentials - ${selectedShelter.name}` : 'Manage Credentials'}
                description="Update email and password for this shelter"
            >
                <form onSubmit={handleUpdateCredentials} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Email <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="email"
                            required
                            value={credentialsData.email}
                            onChange={(e) => setCredentialsData({ ...credentialsData, email: e.target.value })}
                            placeholder="shelter@example.com"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Password <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="password"
                            required
                            value={credentialsData.password}
                            onChange={(e) => setCredentialsData({ ...credentialsData, password: e.target.value })}
                            placeholder="Enter secure password"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            type="button"
                            onClick={handleCloseCredentialsModal}
                            disabled={isUpdatingCredentials}
                            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isUpdatingCredentials}
                            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isUpdatingCredentials ? 'Updating...' : 'Update Credentials'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Token & Customer ID Modal */}
            <Modal
                isOpen={isTokenModalOpen}
                onClose={handleCloseTokenModal}
                title={selectedShelter ? `Manage Token & Customer ID - ${selectedShelter.name}` : 'Manage Token & Customer ID'}
                description="Update token and customer ID for this shelter"
            >
                <form onSubmit={handleUpdateToken} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Token <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={tokenData.token}
                            onChange={(e) => setTokenData({ ...tokenData, token: e.target.value })}
                            placeholder="Enter token"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Customer ID <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={tokenData.customerId}
                            onChange={(e) => setTokenData({ ...tokenData, customerId: e.target.value })}
                            placeholder="Enter customer ID"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            type="button"
                            onClick={handleCloseTokenModal}
                            disabled={isUpdatingToken}
                            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isUpdatingToken}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isUpdatingToken ? 'Updating...' : 'Update Token & Customer ID'}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}
