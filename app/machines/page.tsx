'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { addDevice, getDevices, getDeviceStatus, updateDevice, deleteDevice, requestDeviceDeletion, type AddDeviceRequest, type UpdateDeviceRequest, type Device, getDeviceTypeLabel } from '@/lib/api/machines';
import ConfirmationModal from '@/components/ConfirmationModal';
import { getDepartments, syncDepartments } from '@/lib/api/departments';
import { getFacilities } from '@/lib/api/facilities';
import Modal from '@/components/Modal';
import { useAuth } from '@/contexts/AuthContext';
import { getPermissions } from '@/lib/permissions';
import { formatDateMDY } from '@/lib/utils/date';

interface DeviceStatus {
    series: string;
    status: number; // 1 = Online, 0 = Offline
    statusText: string;
    isLoading?: boolean;
}

export default function MachinesPage() {
    const { user } = useAuth();
    const permissions = getPermissions(user);
    const [devices, setDevices] = useState<Device[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [deviceStatuses, setDeviceStatuses] = useState<Record<string, DeviceStatus>>({});
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isUpdating, setIsUpdating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [updateError, setUpdateError] = useState<string | null>(null);
    const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);
    const [departments, setDepartments] = useState<Array<{ id: number; name: string }>>([]);
    const [facilities, setFacilities] = useState<Array<{ _id: string; name: string; customerId?: number }>>([]);
    const [selectedFacilityId, setSelectedFacilityId] = useState<string>('');
    const [formData, setFormData] = useState<AddDeviceRequest>({
        series: '',
        type: 9, // Default to AI dynamic face machine
        name: '',
        departmentIds: [28581], // Default department ID
        modelname: '',
        location: '',
        machineType: '',
        machineFor: '',
    });
    const [updateFormData, setUpdateFormData] = useState<UpdateDeviceRequest>({
        series: '',
        name: '',
        machineType: '',
        machineFor: '',
        location: '',
        facilityId: '',
        departmentIds: [],
    });

    // Delete states
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deviceToDelete, setDeviceToDelete] = useState<Device | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Fetch departments, facilities and devices on mount (with auto-sync for departments)
    useEffect(() => {
        const initializeData = async () => {
            // First sync departments from live server to database
            try {
                syncDepartments();
            } catch (err) {
                console.error('Failed to sync departments:', err);
                // Continue even if sync fails so page still works with existing data
            }

            // Then fetch latest departments and facilities
            await fetchDepartments();
            await fetchFacilities();

            // For facility users, set their facility ID
            if (user?.role === 'facility' && user?.facilityId) {
                setSelectedFacilityId(user.facilityId);
            }
        };

        initializeData();
    }, [user?.role, user?.facilityId]);

    // Fetch devices when facility filter changes
    useEffect(() => {
        fetchDevices();
    }, [selectedFacilityId]);

    const fetchDevices = async () => {
        setIsLoading(true);
        try {
            // Use facilityId from filter, or user's facilityId for facility users
            const facilityIdToUse = selectedFacilityId || (user?.role === 'facility' && user?.facilityId ? user.facilityId : undefined);
            const response = await getDevices(facilityIdToUse);
            if (response.error) {
                toast.error(response.error);
                return;
            }
            if (response.data?.data) {
                setDevices(response.data.data);
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to fetch devices');
        } finally {
            setIsLoading(false);
        }
    };

    const fetchDepartments = async () => {
        try {
            const response = await getDepartments({});
            if (response.data && response.data.data) {
                // Use all departments (including child departments)
                const allDepartments = response.data.data.map((dept: any) => ({
                    id: dept.id,
                    name: dept.name,
                }));

                // Deduplicate departments based on ID
                const uniqueDepartments = Array.from(
                    new Map(response.data.data.map((dept: any) => [dept.id, dept])).values()
                );

                setDepartments(uniqueDepartments);
            }
        } catch (err) {
            console.error('Failed to fetch departments:', err);
        }
    };

    const fetchFacilities = async () => {
        try {
            const response = await getFacilities();
            if (response.data?.data) {
                const facilitiesData = Array.isArray(response.data.data) ? response.data.data : [response.data.data];
                setFacilities(facilitiesData.map(s => ({ _id: s._id, name: s.name })));
            }
        } catch (err) {
            console.error('Failed to fetch facilities:', err);
        }
    };


    const handleOpenModal = () => {
        setFormData({
            series: '',
            type: 9,
            name: '',
            departmentIds: [], // No default department; user selects via checkboxes
            modelname: '',
            location: '',
            machineType: '',
            machineFor: '',
        });
        setError(null);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setError(null);
        setFormData({
            series: '',
            type: 9,
            name: '',
            departmentIds: [], // No default department; user selects via checkboxes
            modelname: '',
            location: '',
            machineType: '',
            machineFor: '',
        });
    };

    const handleOpenUpdateModal = (device: Device) => {
        setSelectedDevice(device);
        // Find facility ID from device.facilityId or by matching customerId
        let facilityId = device.facilityId || '';
        if (!facilityId) {
            const matchingFacility = facilities.find(s => s.customerId === device.customerId || s._id === device.customerId?.toString());
            facilityId = matchingFacility?._id || '';
        }
        setUpdateFormData({
            series: device.series || '',
            name: device.name || '',
            machineType: device.machineType || '',
            machineFor: device.machineFor || '',
            location: device.location || '',
            facilityId: facilityId,
            departmentIds: device.departmentIds || [],
        });
        setUpdateError(null);
        setIsUpdateModalOpen(true);
    };

    const handleCloseUpdateModal = () => {
        setIsUpdateModalOpen(false);
        setUpdateError(null);
        setSelectedDevice(null);
        setUpdateFormData({
            series: '',
            name: '',
            machineType: '',
            machineFor: '',
            location: '',
            facilityId: '',
            departmentIds: [],
        });
    };

    const handleUpdateSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedDevice) return;

        // Validate required fields
        if (!updateFormData.series || !updateFormData.name || !updateFormData.machineType || !updateFormData.machineFor || !updateFormData.location) {
            setUpdateError('Please fill in all required fields: Serial Number, Device Name, Device Type, Category, and Location');
            setIsUpdating(false);
            return;
        }

        setIsUpdating(true);
        setUpdateError(null);

        try {
            const response = await updateDevice(selectedDevice.series, updateFormData);
            if (response.error) {
                toast.error(response.error);
                setUpdateError(response.error);
                setIsUpdating(false);
                return;
            }

            // Success - show message, close modal and refresh
            toast.success('Device updated successfully!');
            handleCloseUpdateModal();
            await fetchDevices();
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Failed to update device';
            toast.error(errorMsg);
            setUpdateError(errorMsg);
        } finally {
            setIsUpdating(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        setError(null);

        // Validate required fields
        if (!formData.series || !formData.name || !formData.modelname) {
            setError('Please fill in all required fields: Series, Name, and Model Name');
            setIsSubmitting(false);
            return;
        }

        // Ensure at least one department is selected
        if (!formData.departmentIds || formData.departmentIds.length === 0) {
            setError('Please select at least one department');
            setIsSubmitting(false);
            return;
        }

        try {
            const response = await addDevice(formData);
            if (response.error) {
                toast.error(response.error);
                setError(response.error);
                setIsSubmitting(false);
                return;
            }

            // Success - show message, close modal and refresh
            toast.success('Device added successfully!');
            handleCloseModal();
            await fetchDevices();
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Failed to add device';
            toast.error(errorMsg);
            setError(errorMsg);
        } finally {
            setIsSubmitting(false);
        }
    };



    const handleCheckStatus = async (series: string) => {
        // Set loading state for this device
        setDeviceStatuses(prev => ({
            ...prev,
            [series]: { series, status: 0, statusText: 'Checking...', isLoading: true },
        }));

        try {
            const response = await getDeviceStatus(series);
            if (response.error) {
                toast.error(response.error);
                setDeviceStatuses(prev => ({
                    ...prev,
                    [series]: { series, status: 0, statusText: 'Error', isLoading: false },
                }));
                return;
            }

            if (response.data?.data?.data) {
                const statusData = response.data.data.data;
                setDeviceStatuses(prev => ({
                    ...prev,
                    [series]: {
                        series,
                        status: statusData.status,
                        statusText: statusData.statusText || (statusData.status === 1 ? 'Online' : 'Offline'),
                        isLoading: false,
                    },
                }));
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to check device status');
            setDeviceStatuses(prev => ({
                ...prev,
                [series]: { series, status: 0, statusText: 'Error', isLoading: false },
            }));
        }
    };

    const getStatusColor = (status: number | undefined) => {
        if (status === undefined) {
            return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
        }
        return status === 1
            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
            : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
    };

    // Handle delete device click
    const handleDeleteClick = (device: Device) => {
        setDeviceToDelete(device);
        setIsDeleteModalOpen(true);
    };

    // Handle delete confirmation
    const handleDeleteConfirm = async () => {
        if (!deviceToDelete) return;

        setIsDeleting(true);
        try {
            if (user?.role === 'admin') {
                // Admin can directly delete
                const response = await deleteDevice(deviceToDelete.series);
                if (response.error) {
                    toast.error(response.error);
                } else {
                    toast.success('Device deleted successfully!');
                    setIsDeleteModalOpen(false);
                    setDeviceToDelete(null);
                    await fetchDevices();
                }
            } else if (user?.role === 'facility') {
                // Facility sends delete request to admin
                const response = await requestDeviceDeletion(deviceToDelete.series);
                if (response.error) {
                    toast.error(response.error);
                } else {
                    toast.success('Delete request sent successfully! An email has been sent to the admin for review.', { duration: 5000 });
                    setIsDeleteModalOpen(false);
                    setDeviceToDelete(null);
                }
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to process delete request');
        } finally {
            setIsDeleting(false);
        }
    };

    // Get delete modal message based on role
    const getDeleteModalMessage = () => {
        if (!deviceToDelete) return '';

        if (user?.role === 'admin') {
            return `Are you sure you want to permanently delete device "${deviceToDelete.name}" (Serial: ${deviceToDelete.series})? This action cannot be undone.`;
        } else {
            return `Are you sure you want to request deletion of device "${deviceToDelete.name}" (Serial: ${deviceToDelete.series})? An email with all device details will be sent to the admin for review and approval.`;
        }
    };

    return (
        <div>
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Devices</h1>
                <p className="text-gray-600 dark:text-gray-400">Manage devices and their assignments</p>
            </div>

            {/* Facility Filter */}
            <div className="mb-6 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
                <div className="flex flex-col sm:flex-row gap-4 items-end">
                    {user?.role === 'admin' && (
                        <div className="w-full sm:w-60">
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Facility
                            </label>
                            <select
                                value={selectedFacilityId}
                                onChange={(e) => setSelectedFacilityId(e.target.value)}
                                className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            >
                                <option value="">All Facilities</option>
                                {facilities.map((facility) => (
                                    <option key={facility._id} value={facility._id}>
                                        {facility.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
                    {selectedFacilityId && (
                        <button
                            onClick={() => setSelectedFacilityId('')}
                            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors whitespace-nowrap"
                        >
                            Reset Filter
                        </button>
                    )}
                </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex-1" />
                    {permissions.canAddDevice && (
                        <button
                            onClick={handleOpenModal}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            Add Device
                        </button>
                    )}
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead className="bg-gray-50 dark:bg-gray-900">
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    S.No.
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Serial No.
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Name
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Type
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Model
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Location
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Device Type
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Category
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Departments
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Facility
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Status
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Created At
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Updated At
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                    Actions
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={14} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                        Loading devices...
                                    </td>
                                </tr>
                            ) : devices.length === 0 ? (
                                <tr>
                                    <td colSpan={14} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                        No devices found
                                    </td>
                                </tr>
                            ) : (
                                devices.map((device, index) => {
                                    const deviceStatus = deviceStatuses[device.series];
                                    return (
                                        <tr key={device._id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {index + 1}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                                {device.series}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.name}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {getDeviceTypeLabel(device.type)}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.modelname || '-'}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.location || '-'}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.machineType || '-'}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.machineFor || '-'}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.departmentIds.length > 0 ? device.departmentIds.join(', ') : '-'}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.facilityName || (() => {
                                                    const facility = facilities.find(s => s.customerId === device.customerId || s._id === device.customerId?.toString());
                                                    return facility ? facility.name : `Customer ID: ${device.customerId}`;
                                                })()}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                {deviceStatus ? (
                                                    <span
                                                        className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(
                                                            deviceStatus.status
                                                        )}`}
                                                    >
                                                        {deviceStatus.isLoading ? (
                                                            <span className="flex items-center gap-1">
                                                                <svg className="animate-spin h-3 w-3" fill="none" viewBox="0 0 24 24">
                                                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                                </svg>
                                                                Checking...
                                                            </span>
                                                        ) : (
                                                            deviceStatus.statusText
                                                        )}
                                                    </span>
                                                ) : (
                                                    <span className="text-sm text-gray-500 dark:text-gray-400">-</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.createdAt ? formatDateMDY(device.createdAt) : '-'}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.updatedAt ? formatDateMDY(device.updatedAt) : '-'}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                                <div className="flex flex-row items-start gap-2">
                                                    {(permissions.canManageDevices || user?.role === 'admin') && (
                                                        <button
                                                            onClick={() => handleCheckStatus(device.series)}
                                                            disabled={deviceStatus?.isLoading}
                                                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/30 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                                            title="Check Status"
                                                        >
                                                            {deviceStatus?.isLoading ? (
                                                                <>
                                                                    <svg className="animate-spin h-3 w-3" fill="none" viewBox="0 0 24 24">
                                                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                                                    </svg>
                                                                    Checking...
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                                    </svg>
                                                                    Check Status
                                                                </>
                                                            )}
                                                        </button>
                                                    )}
                                                    {permissions.canUpdateDevice && (
                                                        <button
                                                            onClick={() => handleOpenUpdateModal(device)}
                                                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 hover:bg-green-100 dark:hover:bg-green-900/30 rounded-md transition-colors"
                                                            title="Update Device"
                                                        >
                                                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                            </svg>
                                                            Update
                                                        </button>
                                                    )}
                                                    {(user?.role === 'admin' || user?.role === 'facility') && (
                                                        <button
                                                            onClick={() => handleDeleteClick(device)}
                                                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-md transition-colors"
                                                            title={user?.role === 'admin' ? 'Delete Device' : 'Request Delete'}
                                                        >
                                                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                            </svg>
                                                            {user?.role === 'admin' ? 'Delete' : 'Request Delete'}
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add Device Modal */}
            <Modal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                title="Add New Device"
                description="Enter the device information below (Maximum 50 devices)"
            >
                {error && (
                    <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
                        <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4 max-h-[80vh] overflow-y-auto pr-2">
                    {/* Required Fields */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Serial Number <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.series}
                            onChange={(e) => setFormData({ ...formData, series: e.target.value })}
                            placeholder="Device serial number"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div className='hidden'>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Device Type <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="number"
                            required
                            value={formData.type}
                            onChange={(e) => setFormData({ ...formData, type: parseInt(e.target.value) as AddDeviceRequest['type'] })}
                            placeholder="Type as int (e.g., 9, 8)"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Device Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="Device name"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    {/* Departments - multi-select checkboxes using synced department list */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Departments <span className="text-red-500">*</span>
                        </label>
                        <div className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-md p-2 bg-white dark:bg-gray-800">
                            {departments.length === 0 ? (
                                <p className="text-xs text-gray-500 dark:text-gray-400 px-1 py-1">
                                    No departments found. Please sync departments and try again.
                                </p>
                            ) : (
                                departments.map((dept) => {
                                    const checked = formData.departmentIds.includes(dept.id);
                                    return (
                                        <label
                                            key={dept.id}
                                            className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300"
                                        >
                                            <input
                                                type="checkbox"
                                                className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                                checked={checked}
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setFormData({
                                                            ...formData,
                                                            departmentIds: [...formData.departmentIds, dept.id],
                                                        });
                                                    } else {
                                                        setFormData({
                                                            ...formData,
                                                            departmentIds: formData.departmentIds.filter(
                                                                (id) => id !== dept.id
                                                            ),
                                                        });
                                                    }
                                                }}
                                            />
                                            <span>
                                                {dept.name} <span className="text-xs text-gray-400">({dept.id})</span>
                                            </span>
                                        </label>
                                    );
                                })
                            )}
                        </div>
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            Select one or more departments. All selected department IDs will be sent in the request as an array.
                        </p>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Model Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.modelname || ''}
                            onChange={(e) => setFormData({ ...formData, modelname: e.target.value })}
                            placeholder="e.g., EZ08T"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Location *
                        </label>
                        <input
                            type="text"
                            value={formData.location || ''}
                            onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                            placeholder="e.g., Lobby - Front Desk"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Device Type *
                        </label>
                        <select
                            value={formData.machineType || ''}
                            onChange={(e) => setFormData({ ...formData, machineType: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        >
                            <option value="">Select Device Type</option>
                            <option value="arrival">Arrival</option>
                            <option value="departure">Departure</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Category *
                        </label>
                        <select
                            value={formData.machineFor || ''}
                            onChange={(e) => setFormData({ ...formData, machineFor: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        >
                            <option value="">Select Category</option>
                            <option value="meals">Meals</option>
                            <option value="attendance">Attendance</option>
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
                            {isSubmitting ? (
                                <span className="flex items-center gap-2">
                                    <svg
                                        className="animate-spin h-4 w-4 text-white"
                                        xmlns="http://www.w3.org/2000/svg"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                    >
                                        <circle
                                            className="opacity-25"
                                            cx="12"
                                            cy="12"
                                            r="10"
                                            stroke="currentColor"
                                            strokeWidth="4"
                                        ></circle>
                                        <path
                                            className="opacity-75"
                                            fill="currentColor"
                                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                        ></path>
                                    </svg>
                                    Adding...
                                </span>
                            ) : (
                                'Add Device'
                            )}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Delete Device Confirmation Modal */}
            <ConfirmationModal
                isOpen={isDeleteModalOpen}
                onClose={() => {
                    setIsDeleteModalOpen(false);
                    setDeviceToDelete(null);
                }}
                onConfirm={handleDeleteConfirm}
                title={user?.role === 'admin' ? 'Delete Device' : 'Request Device Deletion'}
                message={getDeleteModalMessage()}
                confirmText={user?.role === 'admin' ? 'Delete' : 'Send Request'}
                cancelText="Cancel"
                confirmButtonColor="red"
                isLoading={isDeleting}
            />

            {/* Update Device Modal */}
            <Modal
                isOpen={isUpdateModalOpen}
                onClose={handleCloseUpdateModal}
                title="Update Device"
                description={`Update machine details for ${selectedDevice?.series || ''}`}
            >
                {updateError && (
                    <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
                        <p className="text-sm text-red-800 dark:text-red-200">{updateError}</p>
                    </div>
                )}

                <form onSubmit={handleUpdateSubmit} className="space-y-4 max-h-[80vh] overflow-y-auto pr-2">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Serial Number <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={updateFormData.series || ''}
                            onChange={(e) => setUpdateFormData({ ...updateFormData, series: e.target.value })}
                            placeholder="Device serial number"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Device Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={updateFormData.name}
                            onChange={(e) => setUpdateFormData({ ...updateFormData, name: e.target.value })}
                            placeholder="Device name"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>
                    {/* Departments - multi-select checkboxes using synced department list */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Departments
                        </label>
                        <div className="mt-1 grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-md p-2 bg-white dark:bg-gray-800">
                            {departments.length === 0 ? (
                                <p className="text-xs text-gray-500 dark:text-gray-400 px-1 py-1">
                                    No departments found. Please sync departments and try again.
                                </p>
                            ) : (
                                departments.map((dept) => {
                                    const checked = (updateFormData.departmentIds || []).includes(dept.id);
                                    return (
                                        <label
                                            key={dept.id}
                                            className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300"
                                        >
                                            <input
                                                type="checkbox"
                                                className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                                checked={checked}
                                                onChange={(e) => {
                                                    const currentIds = updateFormData.departmentIds || [];
                                                    if (e.target.checked) {
                                                        setUpdateFormData({
                                                            ...updateFormData,
                                                            departmentIds: [...currentIds, dept.id],
                                                        });
                                                    } else {
                                                        setUpdateFormData({
                                                            ...updateFormData,
                                                            departmentIds: currentIds.filter(
                                                                (id) => id !== dept.id
                                                            ),
                                                        });
                                                    }
                                                }}
                                            />
                                            <span>
                                                {dept.name} <span className="text-xs text-gray-400">({dept.id})</span>
                                            </span>
                                        </label>
                                    );
                                })
                            )}
                        </div>
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                            Select one or more departments.
                        </p>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Device Type <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={updateFormData.machineType || ''}
                            onChange={(e) => setUpdateFormData({ ...updateFormData, machineType: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        >
                            <option value="">Select Device Type</option>
                            <option value="arrival">Arrival</option>
                            <option value="departure">Departure</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Category <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={updateFormData.machineFor || ''}
                            onChange={(e) => setUpdateFormData({ ...updateFormData, machineFor: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        >
                            <option value="">Select Category</option>
                            <option value="meals">Meals</option>
                            <option value="attendance">Attendance</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Location <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={updateFormData.location || ''}
                            onChange={(e) => setUpdateFormData({ ...updateFormData, location: e.target.value })}
                            placeholder="e.g., Building B - Floor 2"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>



                    {user?.role === 'admin' && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Facility
                            </label>
                            <select
                                value={updateFormData.facilityId || ''}
                                onChange={(e) => setUpdateFormData({ ...updateFormData, facilityId: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            >
                                <option value="">Select Facility</option>
                                {facilities.map((facility) => (
                                    <option key={facility._id} value={facility._id}>
                                        {facility.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            type="button"
                            onClick={handleCloseUpdateModal}
                            disabled={isUpdating}
                            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isUpdating}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isUpdating ? (
                                <span className="flex items-center gap-2">
                                    <svg
                                        className="animate-spin h-4 w-4 text-white"
                                        xmlns="http://www.w3.org/2000/svg"
                                        fill="none"
                                        viewBox="0 0 24 24"
                                    >
                                        <circle
                                            className="opacity-25"
                                            cx="12"
                                            cy="12"
                                            r="10"
                                            stroke="currentColor"
                                            strokeWidth="4"
                                        ></circle>
                                        <path
                                            className="opacity-75"
                                            fill="currentColor"
                                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                        ></path>
                                    </svg>
                                    Updating...
                                </span>
                            ) : (
                                'Update Device'
                            )}
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}

