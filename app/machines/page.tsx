'use client';

import { useState, useEffect, useRef } from 'react';
import { SortableHeader, SortOrder } from '@/components/SortableHeader';
import toast from 'react-hot-toast';
import { addDevice, getDevices, getDeviceStatus, getDeviceModelNames, updateDevice, deleteDevice, requestDeviceDeletion, getDeviceDeleteRequests, getDeletedDevices, approveDeviceDeleteRequest, rejectDeviceDeleteRequest, type AddDeviceRequest, type UpdateDeviceRequest, type Device, type DeletedDevice, type DeviceModelNameOption, getDeviceTypeLabel } from '@/lib/api/machines';
import ConfirmationModal from '@/components/ConfirmationModal';
import { getDepartments, syncDepartments } from '@/lib/api/departments';
import { getShelters, getShelterById, getCurrentShelter } from '@/lib/api/shelters';
import { getMe } from '@/lib/api/employees';
import Modal from '@/components/Modal';
import { useAuth } from '@/contexts/AuthContext';
import Pagination from '@/components/Pagination';
import { getPermissions } from '@/lib/permissions';
import { formatDateMDY } from '@/lib/utils/date';
import { useTimezone } from '@/hooks/useTimezone';
import { formatFullDateTimeInTimezone, formatFilenameTimestamp } from '@/lib/utils/timezone';
import { setupPDFHeader, addPDFFooter } from '@/lib/utils/pdfHelpers';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import CompanyFacilityFilters from '@/components/CompanyFacilityFilters';
import { type Company } from '@/lib/api/companies';
import moment from 'moment';

interface DeviceStatus {
    series: string;
    status: number; // 1 = Online, 0 = Offline
    statusText: string;
    isLoading?: boolean;
}

export default function MachinesPage() {
    const { user } = useAuth();
    const timezone = useTimezone();
    const permissions = getPermissions(user);
    const [devices, setDevices] = useState<Device[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isExportingPDF, setIsExportingPDF] = useState(false);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalDevices, setTotalDevices] = useState(0);
    const [pageSize, setPageSize] = useState(15);
    const [activeTab, setActiveTab] = useState<'devices' | 'deleteRequests' | 'deletedDevices'>('devices');
    const [deleteRequests, setDeleteRequests] = useState<Device[]>([]);
    const [totalDeleteRequests, setTotalDeleteRequests] = useState(0);
    const [deletedDevices, setDeletedDevices] = useState<DeletedDevice[]>([]);
    const [totalDeletedDevices, setTotalDeletedDevices] = useState(0);
    const [deleteRequestToAction, setDeleteRequestToAction] = useState<Device | null>(null);
    const [deleteRequestActionType, setDeleteRequestActionType] = useState<'approve' | 'reject' | null>(null);
    const [isDeleteRequestActionLoading, setIsDeleteRequestActionLoading] = useState(false);
    const [deviceStatuses, setDeviceStatuses] = useState<Record<string, DeviceStatus>>({});
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isUpdating, setIsUpdating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [updateError, setUpdateError] = useState<string | null>(null);
    const errorRef = useRef<HTMLDivElement>(null);

    // Scroll error banner into view whenever it appears
    useEffect(() => {
        if (error) errorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, [error]);
    const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);
    const [departments, setDepartments] = useState<Array<{ id: number; name: string; parentId?: number | string }>>([]);
    const [shelters, setShelters] = useState<Array<{ _id: string; name: string; customerId?: number; organisationId?: string }>>([]);
    const [selectedShelterId, setSelectedShelterId] = useState<string>('');
    const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
    // Facility selected inside the Add Device modal (company role only)
    const [addModalFacilityId, setAddModalFacilityId] = useState<string>('');
    const [addModalFacilityError, setAddModalFacilityError] = useState<string>('');
    const [deviceModelNames, setDeviceModelNames] = useState<DeviceModelNameOption[]>([]);
    const [deviceModelNamesLoading, setDeviceModelNamesLoading] = useState(false);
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
        shelterId: '',
        departmentIds: [],
    });
    // Delete states
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [deviceToDelete, setDeviceToDelete] = useState<Device | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deleteConfirmText, setDeleteConfirmText] = useState('');

    // Fetch departments, shelters and devices on mount (with auto-sync for departments)
    useEffect(() => {
        const initializeData = async () => {
            // Sync departments when a facility is known (admin needs selectedShelterId; shelter uses JWT)
            if (user?.role === 'shelter' || (user?.role === 'admin' && selectedShelterId)) {
                try {
                    syncDepartments(user?.role === 'admin' ? selectedShelterId : undefined);
                } catch (err) {
                    console.error('Failed to sync departments:', err);
                }
            }

            // Then fetch latest departments and shelters
            // Pass shelterId so shelter-role users only see their own departments on init
            // Company/staff users: departments are loaded on-demand when a facility is selected in the modal
            if (user?.role !== 'company' && user?.role !== 'staff') {
                await fetchDepartments(user?.shelterId || undefined);
            }
            await fetchShelters();

            // For shelter/staff/company users, set their shelter ID
            if ((user?.role === 'shelter' || user?.role === 'staff' || user?.role === 'company') && user?.shelterId) {
                setSelectedShelterId(user.shelterId);
            }
        };

        initializeData();
    }, [user?.role, user?.shelterId]);

    // Fetch devices or delete requests when filters / tab / page changes
    useEffect(() => {
        if (activeTab === 'deleteRequests' && user?.role === 'admin') {
            fetchDeleteRequests();
        } else if (activeTab === 'deletedDevices' && user?.role === 'admin') {
            fetchDeletedDevices();
        } else {
            fetchDevices();
        }
    }, [selectedShelterId, currentPage, pageSize, activeTab, user?.role]);

    const [sortBy, setSortBy] = useState<string>('name');
    const [sortOrder, setSortOrder] = useState<SortOrder>('ASC');

    const handleSort = (field: string, order: SortOrder) => {
        setSortBy(field);
        setSortOrder(order);
        setCurrentPage(1);
        fetchDevices(field, order);
    };

    const fetchDevices = async (sortByOverride?: string, sortOrderOverride?: 'ASC' | 'DESC') => {
        setIsLoading(true);
        try {
            const shelterIdToUse = selectedShelterId || (
                (user?.role === 'shelter' || user?.role === 'staff' || user?.role === 'company') && user?.shelterId
                    ? user.shelterId
                    : undefined
            );
            const response = await getDevices(shelterIdToUse, currentPage, pageSize, sortByOverride ?? sortBy, sortOrderOverride ?? sortOrder);
            if (response.error) {
                toast.error(response.error);
                return;
            }
            if (response.data?.data) {
                // Handle both flat { data: Device[] } and nested { data: { data: Device[], pagination: {} } }
                const rawData = response.data.data as unknown;
                const deviceList: Device[] = Array.isArray(rawData)
                    ? rawData
                    : Array.isArray((rawData as any)?.data)
                        ? (rawData as any).data
                        : [];
                const paginationTotal =
                    response.data.pagination?.total ??
                    (rawData as any)?.pagination?.total ??
                    deviceList.length;
                setDevices(deviceList);
                setTotalDevices(paginationTotal);
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to fetch devices');
        } finally {
            setIsLoading(false);
        }
    };

    const fetchDeleteRequests = async () => {
        setIsLoading(true);
        try {
            const response = await getDeviceDeleteRequests({
                shelterId: selectedShelterId || undefined,
                page: currentPage,
                limit: pageSize,
            });
            if (response.error) {
                toast.error(response.error);
                return;
            }
            const list = (Array.isArray(response.data) ? response.data : []).map((device) => ({
                ...device,
                _id: device._id || device.id || '',
            }));
            setDeleteRequests(list);
            setTotalDeleteRequests(response.pagination?.total ?? list.length);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to fetch delete requests');
        } finally {
            setIsLoading(false);
        }
    };

    const fetchDeletedDevices = async () => {
        setIsLoading(true);
        try {
            const response = await getDeletedDevices({
                shelterId: selectedShelterId || undefined,
                page: currentPage,
                limit: pageSize,
            });
            if (response.error) {
                toast.error(response.error);
                return;
            }
            const list = Array.isArray(response.data) ? response.data : [];
            setDeletedDevices(list);
            setTotalDeletedDevices(response.pagination?.total ?? list.length);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to fetch deleted devices');
        } finally {
            setIsLoading(false);
        }
    };

    const handleDeleteRequestActionClick = (request: Device, action: 'approve' | 'reject') => {
        setDeleteRequestToAction(request);
        setDeleteRequestActionType(action);
    };

    const handleCloseDeleteRequestActionModal = () => {
        setDeleteRequestToAction(null);
        setDeleteRequestActionType(null);
    };

    const handleDeleteRequestActionConfirm = async () => {
        if (!deleteRequestToAction || !deleteRequestActionType) return;

        setIsDeleteRequestActionLoading(true);
        try {
            const deviceId = deleteRequestToAction._id || deleteRequestToAction.id;
            if (!deviceId) {
                toast.error('Invalid device ID');
                return;
            }
            const response = deleteRequestActionType === 'approve'
                ? await approveDeviceDeleteRequest(deviceId)
                : await rejectDeviceDeleteRequest(deviceId);

            if (response.error) {
                toast.error(response.error);
                return;
            }

            toast.success(
                deleteRequestActionType === 'approve'
                    ? 'Delete request approved and device removed'
                    : 'Delete request rejected',
            );
            handleCloseDeleteRequestActionModal();
            await fetchDeleteRequests();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to process delete request');
        } finally {
            setIsDeleteRequestActionLoading(false);
        }
    };

    const fetchDepartments = async (shelterId?: string) => {
        try {
            const response = await getDepartments(shelterId ? { shelterId } : {});
            if (response.data && response.data.data) {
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

    const fetchDepartmentsByCustomerId = async (customerId: number) => {
        try {
            const response = await getDepartments({ customerId });
            if (response.data && response.data.data) {
                const uniqueDepartments = Array.from(
                    new Map(response.data.data.map((dept: any) => [dept.id, dept])).values()
                );
                setDepartments(uniqueDepartments);
            } else {
                setDepartments([]);
            }
        } catch (err) {
            console.error('Failed to fetch departments by customerId:', err);
            setDepartments([]);
        }
    };

    // Fetch device model names when Add Device modal opens
    useEffect(() => {
        if (!isModalOpen) return;
        const fetchModelNames = async () => {
            setDeviceModelNamesLoading(true);
            try {
                const res = await getDeviceModelNames();
                if (res.error) {
                    toast.error(res.error);
                    setDeviceModelNames([]);
                } else {
                    setDeviceModelNames(res.data?.data ?? []);
                }
            } catch {
                toast.error('Failed to load device model names');
                setDeviceModelNames([]);
            } finally {
                setDeviceModelNamesLoading(false);
            }
        };
        fetchModelNames();
    }, [isModalOpen]);

    const fetchShelters = async () => {
        try {
            const response = await getShelters({ noPagination: true });
            if (response.data?.data) {
                const sheltersData = Array.isArray(response.data.data) ? response.data.data : [];
                setShelters(sheltersData.map(s => ({ _id: s._id, name: s.name, customerId: s.customerId, organisationId: s.organisationId })));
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
        setAddModalFacilityId('');
        setAddModalFacilityError('');
        setError(null);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setError(null);
        setAddModalFacilityId('');
        setAddModalFacilityError('');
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
        // Find shelter ID from device.shelterId or by matching customerId
        let shelterId = device.shelterId || '';
        if (!shelterId) {
            const matchingShelter = shelters.find(s => s.customerId === device.customerId || s._id === device.customerId?.toString());
            shelterId = matchingShelter?._id || '';
        }
        setUpdateFormData({
            series: device.series || '',
            name: device.name || '',
            machineType: device.machineType || '',
            machineFor: device.machineFor || '',
            location: device.location || '',
            shelterId: shelterId,
            departmentIds: device.departmentIds || [],
        });
        setUpdateError(null);
        setIsUpdateModalOpen(true);
        // Fetch departments scoped to this device's facility
        fetchDepartments(shelterId || undefined);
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
            shelterId: '',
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

        // Company users must select a facility
        if (user?.role === 'company' && !addModalFacilityId) {
            setAddModalFacilityError('Please select a facility.');
            setIsSubmitting(false);
            return;
        }

        if (!formData.series || !formData.name || !formData.modelname) {
            setError('Please fill in all required fields: Series, Name, and Model Name');
            setIsSubmitting(false);
            return;
        }

        if (!formData.departmentIds || formData.departmentIds.length === 0) {
            setError('Please select at least one department');
            setIsSubmitting(false);
            return;
        }

        try {
            const payload: AddDeviceRequest = { ...formData };
            if (user?.role === 'company') {
                payload.facilityId = addModalFacilityId;
            }
            const response = await addDevice(payload);
            if (response.error) {
                // Backend returns the correct message for all 4 conflict cases
                toast.error(response.error);
                setError(response.error);
                setIsSubmitting(false);
                return;
            }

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
        setDeleteConfirmText('');
        setIsDeleteModalOpen(true);
    };

    const handleCloseDeleteModal = () => {
        setIsDeleteModalOpen(false);
        setDeviceToDelete(null);
        setDeleteConfirmText('');
    };

    // Handle delete confirmation
    const handleDeleteConfirm = async () => {
        if (!deviceToDelete) return;

        if (user?.role === 'admin' && deleteConfirmText.trim().toLowerCase() !== 'yes') {
            toast.error('Type "yes" to confirm deletion');
            return;
        }

        setIsDeleting(true);
        try {
            if (user?.role === 'admin') {
                // Admin can directly delete
                const response = await deleteDevice(deviceToDelete.series);
                if (response.error) {
                    toast.error(response.error);
                } else {
                    toast.success('Device deleted successfully!');
                    handleCloseDeleteModal();
                    await fetchDevices();
                }
            } else if (permissions.canDeleteDevice) {
                // Shelter/company sends delete request to admin
                const response = await requestDeviceDeletion(deviceToDelete.series);
                if (response.error) {
                    toast.error(response.error);
                } else {
                    toast.success('Delete request sent successfully! An email has been sent to the admin for review.', { duration: 5000 });
                    handleCloseDeleteModal();
                    await fetchDevices();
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

    const exportPDF = async () => {
        try {
            setIsExportingPDF(true);
            toast.loading('Generating PDF...', { id: 'pdf-export' });

            if (totalDevices === 0) {
                toast.error('No devices to export', { id: 'pdf-export' });
                setIsExportingPDF(false);
                return;
            }

            // Fetch all devices for export (no pagination limit)
            const shelterIdToUse = selectedShelterId || (
                (user?.role === 'shelter' || user?.role === 'staff' || user?.role === 'company') && user?.shelterId
                    ? user.shelterId
                    : undefined
            );
            const allResponse = await getDevices(shelterIdToUse, 1, 10000);
            const allDevices = allResponse.data?.data ?? devices;

            const doc = new jsPDF('landscape', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const generatedByName = user?.name || 'Admin';

            // Fetch logos and shelter details (same pattern as employees/attendance)
            let employeeOrganisationLogo: string | null = null;
            let employeeShelterLogo: string | null = null;
            let employeeOrganisationName: string | null = null;
            if (user?.role === 'employee' || user?.role === 'staff') {
                try {
                    const meRes = await getMe();
                    if (meRes.data?.shelterId && typeof meRes.data.shelterId === 'object') {
                        const shelterId = meRes.data.shelterId as any;
                        employeeShelterLogo = shelterId.logo || null;
                        employeeOrganisationLogo = shelterId.organisationId?.logo || null;
                        employeeOrganisationName = shelterId.organisationId?.name || null;
                    }
                } catch (error) {
                    console.error('Failed to fetch employee profile for logo:', error);
                }
            }

            let adminOrganisationLogo: string | null = null;
            let adminShelterLogo: string | null = null;
            let adminOrganisationName: string | null = null;
            if (user?.role === 'admin' && selectedShelterId) {
                try {
                    const { getShelterLogo } = await import('@/lib/api/logos');
                    const shelterLogoResponse = await getShelterLogo(selectedShelterId);
                    if (shelterLogoResponse.data) {
                        adminOrganisationLogo = (shelterLogoResponse.data as any).organisationLogo || null;
                        adminShelterLogo = shelterLogoResponse.data.logo || shelterLogoResponse.data.file || null;
                        adminOrganisationName = (shelterLogoResponse.data as any).organisationName || null;
                    }
                } catch (error) {
                    console.error('Failed to fetch shelter logos for admin:', error);
                }
            }

            let shelterUserLogo: string | null = null;
            let shelterUserDetails: any = null;
            let shelterOrganisationName: string | null = null;
            if (user?.role === 'shelter' && user?.shelterId) {
                try {
                    const shelterRes = await getCurrentShelter();
                    if (shelterRes.data) {
                        shelterUserDetails = shelterRes.data;
                        shelterUserLogo = shelterRes.data.logo || null;
                        shelterOrganisationName = (shelterRes.data as any).organisationId?.name || null;
                    }
                    // Always call getShelterLogo — returns shelter logo AND organisation logo
                    if (user.shelterId) {
                        const { getShelterLogo } = await import('@/lib/api/logos');
                        const logoRes = await getShelterLogo(user.shelterId);
                        if (logoRes.data) {
                            shelterUserLogo = shelterUserLogo || logoRes.data.logo || logoRes.data.file || null;
                            shelterOrganisationName = shelterOrganisationName || (logoRes.data as any).organisationName || null;
                            if (!adminOrganisationLogo && !employeeOrganisationLogo) {
                                adminOrganisationLogo = (logoRes.data as any).organisationLogo || null;
                            }
                        }
                    }
                } catch (error) {
                    console.error('Failed to fetch shelter logo for PDF:', error);
                }
            }

            let customShelter: any = null;
            if (user?.role === 'admin' && selectedShelterId) {
                try {
                    const shelterRes = await getShelterById(selectedShelterId);
                    if (shelterRes.data) customShelter = shelterRes.data;
                } catch (error) {
                    console.error('Failed to fetch shelter details for PDF:', error);
                }
            }

            const { yPos: headerYPos, currentShelter } = await setupPDFHeader({
                doc,
                user,
                reportTitle: 'Devices Report',
                pageWidth,
                pageHeight,
                headerY: 30,
                hideAdminLogo: true,
                useShelterLogoOnLeft: user?.role === 'shelter' || user?.role === 'employee' || user?.role === 'staff',
                customLeftLogo: adminOrganisationLogo || employeeOrganisationLogo || shelterUserLogo || null,
                customRightLogo: adminShelterLogo || employeeShelterLogo || shelterUserLogo || adminOrganisationLogo || null,
                customOrganisationName: adminOrganisationName || employeeOrganisationName || shelterOrganisationName || null,
                selectedShelterId: selectedShelterId || undefined,
                customShelter: customShelter || shelterUserDetails || undefined,
            });

            const organizationName = user?.role === 'admin'
                ? 'Ezattain'
                : (currentShelter?.name || 'Ezattain');

            const rightMargin = 10;
            let yPos = headerYPos;
            doc.setFontSize(8);
            doc.setFont('helvetica', 'normal');

            const reportTypeText = 'Report type: Devices Report';
            doc.text(reportTypeText, pageWidth - rightMargin - doc.getTextWidth(reportTypeText), yPos);
            yPos += 5;

            const totalText = `Total Records: ${allDevices.length}`;
            doc.text(totalText, pageWidth - rightMargin - doc.getTextWidth(totalText), yPos);
            yPos += 5;

            const generatedText = `Generated: ${formatFullDateTimeInTimezone(new Date(), timezone)}`;
            doc.text(generatedText, pageWidth - rightMargin - doc.getTextWidth(generatedText), yPos);
            yPos += 5;

            const generatedByText = `Generated by: ${generatedByName}`;
            doc.text(generatedByText, pageWidth - rightMargin - doc.getTextWidth(generatedByText), yPos);
            yPos += 8;

            const headers = ['#', 'Series', 'Name', 'Type', 'Model', 'Location', 'Device Type', 'Status', 'Created At'];

            const tableData = allDevices.map((device, index) => {
                const statusEntry = deviceStatuses[device.series];
                const statusText = statusEntry
                    ? (statusEntry.isLoading ? 'Loading...' : statusEntry.statusText)
                    : 'Unknown';
                return [
                    index + 1,
                    device.series,
                    device.name,
                    getDeviceTypeLabel(device.type),
                    device.modelname || '-',
                    device.location || '-',
                    device.machineType || '-',
                    statusText,
                    device.createdAt ? formatDateMDY(device.createdAt, timezone) : '-',
                ];
            });

            autoTable(doc, {
                startY: yPos,
                head: [headers],
                body: tableData,
                theme: 'grid',
                tableWidth: pageWidth - 20,
                margin: { left: 10, right: 10, bottom: 25 },
                headStyles: {
                    fillColor: [12, 95, 242],
                    textColor: [255, 255, 255],
                    fontStyle: 'bold',
                    fontSize: 7,
                    lineColor: [229, 231, 235],
                    lineWidth: 0.5,
                    cellPadding: 2,
                },
                bodyStyles: {
                    fillColor: [255, 255, 255],
                    textColor: [75, 85, 99],
                    fontSize: 7,
                    lineColor: [229, 231, 235],
                    lineWidth: 0.5,
                    cellPadding: 2,
                },
                alternateRowStyles: { fillColor: [255, 255, 255] },
                styles: {
                    fontSize: 7,
                    cellPadding: 2,
                    overflow: 'linebreak',
                },
                columnStyles: (() => {
                    const machinesTableWidth = pageWidth - 20;
                    const rawW = [8, 28, 28, 22, 22, 28, 22, 35, 18, 22];
                    const rawTotal = rawW.reduce((a, b) => a + b, 0);
                    const s = machinesTableWidth / rawTotal;
                    const scaled = rawW.map((w) => Math.round(w * s * 10) / 10);
                    return Object.fromEntries(scaled.map((w, i) => [i, { cellWidth: w }]));
                })(),
            });

            addPDFFooter(doc, {
                organizationName,
                reportType: 'Devices Report',
                format: 'column',
            });

            const filename = `devices-report-${formatFilenameTimestamp(new Date(), timezone)}.pdf`;
            doc.save(filename);
            toast.success(`PDF exported successfully! (${allDevices.length} records)`, { id: 'pdf-export' });
        } catch (err: any) {
            console.error('PDF export error:', err);
            toast.error('Failed to export PDF: ' + (err?.message || 'Unknown error'), { id: 'pdf-export' });
        } finally {
            setIsExportingPDF(false);
        }
    };

    return (
        <div>
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Devices</h1>
                    <p className="text-gray-600 dark:text-gray-400 mt-1">Manage devices and their assignments</p>
                </div>
                {permissions.canAddDevice && (
                    <button
                        onClick={handleOpenModal}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        Add Device
                    </button>
                )}
            </div>

            {/* Filters Section */}
            <div className="mb-6 bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 items-end">
                    <CompanyFacilityFilters
                        selectedCompanyId={selectedCompany?.id}
                        onCompanyChange={(company) => {
                            setSelectedCompany(company);
                            setSelectedShelterId('');
                            setCurrentPage(1);
                        }}
                        selectedShelterId={selectedShelterId}
                        onShelterChange={(shelterId) => {
                            setSelectedShelterId(shelterId);
                            setCurrentPage(1);
                        }}
                    />

                    <div className="flex items-center gap-2 h-10">
                        {user?.role === 'admin' && (
                            <button
                                onClick={() => { setSelectedShelterId(''); setSelectedCompany(null); setCurrentPage(1); }}
                                className="inline-flex items-center justify-center gap-2 px-4 border border-gray-300 dark:border-gray-600 rounded-md text-sm font-medium text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 h-10 transition-colors cursor-pointer"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                </svg>
                                Reset
                            </button>
                        )}
                        <button
                            onClick={exportPDF}
                            disabled={isExportingPDF || totalDevices === 0}
                            className="inline-flex items-center justify-center gap-2 px-4 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-md h-10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            {isExportingPDF ? 'Generating…' : 'Generate Report'}
                        </button>
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                {user?.role === 'admin' && (
                    <div className="flex border-b border-gray-200 dark:border-gray-700">
                        {(['devices', 'deleteRequests', 'deletedDevices'] as const).map((tab) => (
                            <button
                                key={tab}
                                onClick={() => {
                                    setActiveTab(tab);
                                    setCurrentPage(1);
                                }}
                                className={`px-6 py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${activeTab === tab
                                    ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400'
                                    : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                                    }`}
                            >
                                {tab === 'devices' ? 'Devices' : tab === 'deleteRequests' ? 'Delete Requests' : 'Deleted Devices'}
                            </button>
                        ))}
                    </div>
                )}
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                                {activeTab === 'deleteRequests' ? 'Delete Requests' : activeTab === 'deletedDevices' ? 'Deleted Devices' : 'Devices'}
                            </h2>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                                Total: {activeTab === 'deleteRequests' ? totalDeleteRequests : activeTab === 'deletedDevices' ? totalDeletedDevices : totalDevices} records | Page {currentPage} of {Math.ceil((activeTab === 'deleteRequests' ? totalDeleteRequests : activeTab === 'deletedDevices' ? totalDeletedDevices : totalDevices) / pageSize) || 1}
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">Show:</label>
                            <select
                                value={pageSize}
                                onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                                className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            >
                                <option value={15}>15</option>
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                                <option value={100}>100</option>
                                <option value={200}>200</option>
                                <option value={250}>250</option>
                            </select>
                            <span className="text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">per page</span>
                        </div>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    {activeTab === 'deletedDevices' && user?.role === 'admin' ? (
                        <table className="w-full">
                            <thead className="bg-gray-50 dark:bg-gray-900">
                                <tr>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">S.No.</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Serial No.</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Name</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Type</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Model</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Location</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Device Type</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Departments</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Facility</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Deleted At</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                {isLoading ? (
                                    <tr>
                                        <td colSpan={10} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                            Loading deleted devices...
                                        </td>
                                    </tr>
                                ) : deletedDevices.length === 0 ? (
                                    <tr>
                                        <td colSpan={10} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                            No deleted devices found
                                        </td>
                                    </tr>
                                ) : (
                                    deletedDevices.map((device, index) => (
                                        <tr key={device.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {(currentPage - 1) * pageSize + index + 1}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                                {device.series}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.name}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {getDeviceTypeLabel(device.type)}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.modelname || '-'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.location || '-'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.machineType || '-'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.departmentIds && device.departmentIds.length > 0 ? device.departmentIds.join(', ') : '-'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.shelterName || (() => {
                                                    const shelter = shelters.find(s => s.customerId === device.customerId || s._id === device.customerId?.toString());
                                                    return shelter ? shelter.name : (device.customerId ? `Customer ID: ${device.customerId}` : '-');
                                                })()}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.createdAt ? formatDateMDY(device.createdAt, timezone) : '-'}
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    ) : activeTab === 'deleteRequests' && user?.role === 'admin' ? (
                        <table className="w-full">
                            <thead className="bg-gray-50 dark:bg-gray-900">
                                <tr>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">S.No.</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Serial No.</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Name</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Type</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Model</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Location</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Facility</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Requested At</th>
                                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                {isLoading ? (
                                    <tr>
                                        <td colSpan={9} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                            Loading delete requests...
                                        </td>
                                    </tr>
                                ) : deleteRequests.length === 0 ? (
                                    <tr>
                                        <td colSpan={9} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                            No pending delete requests
                                        </td>
                                    </tr>
                                ) : (
                                    deleteRequests.map((request, index) => (
                                        <tr key={request._id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {(currentPage - 1) * pageSize + index + 1}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                                {request.series}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {request.name}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {getDeviceTypeLabel(request.type)}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {request.modelname || '-'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {request.location || '-'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {request.shelterName || '-'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {request.createdAt ? formatDateMDY(request.createdAt, timezone) : '-'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm font-medium">
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        onClick={() => handleDeleteRequestActionClick(request, 'approve')}
                                                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-md transition-colors cursor-pointer"
                                                        title="Approve and delete device"
                                                    >
                                                        Approve
                                                    </button>
                                                    {/* <button
                                                        onClick={() => handleDeleteRequestActionClick(request, 'reject')}
                                                        className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-900/20 hover:bg-gray-100 dark:hover:bg-gray-900/30 rounded-md transition-colors cursor-pointer"
                                                        title="Reject delete request"
                                                    >
                                                        Reject
                                                    </button> */}
                                                </div>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    ) : (
                    <table className="w-full">
                        <thead className="bg-gray-50 dark:bg-gray-900">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">S.No.</th>
                                <SortableHeader label="Serial No." field="series" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                <SortableHeader label="Name" field="name" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Type</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Model</th>
                                <SortableHeader label="Location" field="location" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                <SortableHeader label="Device Type" field="machineType" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Category</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Departments</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Facility</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                                <SortableHeader label="Created At" field="createdAt" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Updated At</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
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
                                <tr key={'header'}>
                                    <td colSpan={14} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                        No devices found
                                    </td>
                                </tr>
                            ) : (
                                devices.map((device, index) => {
                                    const deviceStatus = deviceStatuses[device.series];
                                    return (
                                        <tr key={device._id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {(currentPage - 1) * pageSize + index + 1}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                                {device.series}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.name}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {getDeviceTypeLabel(device.type)}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.modelname || '-'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.location || '-'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.machineType || '-'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400 capitalize">
                                                {device.machineFor || '-'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.departmentIds.length > 0 ? device.departmentIds.join(', ') : '-'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.shelterName || (() => {
                                                    const shelter = shelters.find(s => s.customerId === device.customerId || s._id === device.customerId?.toString());
                                                    return shelter ? shelter.name : `Customer ID: ${device.customerId}`;
                                                })()}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap">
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
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.createdAt ? formatDateMDY(device.createdAt, timezone) : '-'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {device.updatedAt ? formatDateMDY(device.updatedAt, timezone) : '-'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm font-medium">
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
                                                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 hover:bg-green-100 dark:hover:bg-green-900/30 rounded-md transition-colors cursor-pointer"
                                                            title="Update Device"
                                                        >
                                                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                            </svg>
                                                            Update
                                                        </button>
                                                    )}
                                                    {permissions.canAdminDeleteDevice && (
                                                        <button
                                                            onClick={() => handleDeleteClick(device)}
                                                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-md transition-colors cursor-pointer"
                                                            title="Delete Device"
                                                        >
                                                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                            </svg>
                                                            Delete
                                                        </button>
                                                    )}
                                                    {permissions.canDeleteDevice && !permissions.canAdminDeleteDevice && (
                                                        <button
                                                            onClick={() => handleDeleteClick(device)}
                                                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30 rounded-md transition-colors cursor-pointer"
                                                            title="Request Delete"
                                                        >
                                                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                                            </svg>
                                                            Request Delete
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
                    )}
                </div>
                {/* Pagination */}
                {(activeTab === 'deleteRequests' ? totalDeleteRequests : activeTab === 'deletedDevices' ? totalDeletedDevices : totalDevices) > 0 && (
                    <Pagination
                        currentPage={currentPage}
                        total={activeTab === 'deleteRequests' ? totalDeleteRequests : activeTab === 'deletedDevices' ? totalDeletedDevices : totalDevices}
                        pageSize={pageSize}
                        onPageChange={setCurrentPage}
                    />
                )}
            </div>

            <ConfirmationModal
                isOpen={!!deleteRequestToAction && !!deleteRequestActionType}
                onClose={handleCloseDeleteRequestActionModal}
                onConfirm={handleDeleteRequestActionConfirm}
                title={deleteRequestActionType === 'approve' ? 'Approve Delete Request' : 'Reject Delete Request'}
                message={
                    deleteRequestToAction
                        ? deleteRequestActionType === 'approve'
                            ? `Approve deletion of device "${deleteRequestToAction.name}" (Serial: ${deleteRequestToAction.series})? This will permanently remove the device.`
                            : `Reject the deletion request for device "${deleteRequestToAction.name}" (Serial: ${deleteRequestToAction.series})? The device will remain active.`
                        : ''
                }
                confirmText={deleteRequestActionType === 'approve' ? 'Approve & Delete' : 'Reject'}
                cancelText="Cancel"
                confirmButtonColor={deleteRequestActionType === 'approve' ? 'red' : 'yellow'}
                isLoading={isDeleteRequestActionLoading}
            />

            {/* Add Device Modal */}
            <Modal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                title="Add New Device"
                description="Enter the device information below (Maximum 50 devices)"
                maxWidth="xl"
                accent="blue"
                footer={
                    <div className="flex justify-end gap-3">
                        <button
                            type="button"
                            form="add-device-form"
                            onClick={handleCloseModal}
                            disabled={isSubmitting}
                            className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="add-device-form"
                            disabled={isSubmitting || !formData.departmentIds || formData.departmentIds.length === 0}
                            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                        >
                            {isSubmitting && (
                                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                </svg>
                            )}
                            {isSubmitting ? 'Adding…' : 'Add Device'}
                        </button>
                    </div>
                }
            >
                <form id="add-device-form" onSubmit={handleSubmit}>

                    {/* Error banner — inside the form so it scrolls with content */}
                    {error && (
                        <div ref={errorRef} className="mb-4 p-3 flex items-start gap-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                            <svg className="w-4 h-4 text-red-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
                        </div>
                    )}

                    {/* ── Facility selector (company role only) ── */}
                    {user?.role === 'company' && (
                        <div className="mb-5">
                            <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Facility</p>
                            <div className="relative">
                                <select
                                    value={addModalFacilityId}
                                    onChange={(e) => {
                                        setAddModalFacilityId(e.target.value);
                                        if (e.target.value) setAddModalFacilityError('');
                                        // Load departments scoped to the selected facility's customerId
                                        if (e.target.value) {
                                            const selected = shelters.find(s => s._id === e.target.value);
                                            if (selected?.customerId) {
                                                fetchDepartmentsByCustomerId(selected.customerId);
                                            } else {
                                                setDepartments([]);
                                            }
                                        } else {
                                            setDepartments([]);
                                        }
                                    }}
                                    className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none appearance-none pr-8 ${addModalFacilityError ? 'border-red-400 dark:border-red-500' : 'border-gray-300 dark:border-gray-600'
                                        }`}
                                >
                                    <option value="">— Select a facility —</option>
                                    {shelters.map((s) => (
                                        <option key={s._id} value={s._id}>{s.name}</option>
                                    ))}
                                </select>
                                <svg className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                                </svg>
                            </div>
                            {addModalFacilityError && (
                                <p className="mt-1 text-xs text-red-500">{addModalFacilityError}</p>
                            )}
                        </div>
                    )}

                    {/* ── Section: Device Identity ── */}
                    <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Device Identity</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 mb-5">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Serial Number <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text" required
                                value={formData.series}
                                onChange={(e) => setFormData({ ...formData, series: e.target.value })}
                                placeholder="Device serial number"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Device Name <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text" required
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                placeholder="Device name"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Model Name <span className="text-red-500">*</span>
                            </label>
                            <select
                                required
                                value={formData.modelname || ''}
                                onChange={(e) => setFormData({ ...formData, modelname: e.target.value })}
                                disabled={deviceModelNamesLoading}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition appearance-none"
                            >
                                <option value="">
                                    {deviceModelNamesLoading ? 'Loading models...' : 'Select model name'}
                                </option>
                                {deviceModelNames.map((option) => (
                                    <option key={option.id} value={option.name}>
                                        {option.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Location <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text" required
                                value={formData.location || ''}
                                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                                placeholder="e.g., Lobby – Front Desk"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            />
                        </div>
                    </div>

                    {/* ── Section: Configuration ── */}
                    <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Configuration</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 mb-5">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Category <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={formData.machineFor || ''}
                                onChange={(e) => setFormData({ ...formData, machineFor: e.target.value, machineType: '' })}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            >
                                <option value="">Select Category</option>
                                <option value="meals">Meals</option>
                                <option value="attendance">Attendance</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Device Type <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={formData.machineType || ''}
                                onChange={(e) => setFormData({ ...formData, machineType: e.target.value })}
                                disabled={!formData.machineFor}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <option value="">Select Device Type</option>
                                {formData.machineFor === 'meals' && (
                                    <option value="meals">Meals</option>
                                )}
                                {formData.machineFor === 'attendance' && (
                                    <>
                                        <option value="arrival">Arrival</option>
                                        <option value="departure">Departure</option>
                                    </>
                                )}
                            </select>
                        </div>
                    </div>

                    {/* ── Section: Departments ── */}
                    <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Departments <span className="text-red-500">*</span></p>
                    <div className="mb-5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-lg p-3 bg-gray-50 dark:bg-gray-800/50">
                            {user?.role === 'company' && !addModalFacilityId ? (
                                <p className="text-xs text-gray-500 dark:text-gray-400 px-1 py-1 col-span-2">
                                    Select a facility above to load its departments.
                                </p>
                            ) : departments.filter(d => d.parentId).length === 0 ? (
                                <p className="text-xs text-gray-500 dark:text-gray-400 px-1 py-1 col-span-2">
                                    No departments found. Please sync departments first.
                                </p>
                            ) : (
                                departments.filter(d => d.parentId).map((dept) => {
                                    const checked = formData.departmentIds.includes(dept.id);
                                    return (
                                        <label key={dept.id} className="inline-flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                className="h-4 w-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                                                checked={checked}
                                                onChange={(e) => {
                                                    setFormData({
                                                        ...formData,
                                                        departmentIds: e.target.checked
                                                            ? [...formData.departmentIds, dept.id]
                                                            : formData.departmentIds.filter((id) => id !== dept.id),
                                                    });
                                                }}
                                            />
                                            <span>{dept.name} <span className="text-xs text-gray-400">({dept.id})</span></span>
                                        </label>
                                    );
                                })
                            )}
                        </div>
                        <p className="mt-1 text-xs text-gray-400">Select one or more departments to assign to this device.</p>
                    </div>

                </form>
            </Modal>

            {/* Admin delete: type "yes" to confirm */}
            {user?.role === 'admin' ? (
                <Modal
                    isOpen={isDeleteModalOpen}
                    onClose={handleCloseDeleteModal}
                    title="Delete Device"
                    maxWidth="md"
                    accent="yellow"
                >
                    <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
                        {getDeleteModalMessage()}
                    </p>
                    <p className="text-sm text-gray-700 dark:text-gray-300 mb-2">
                        Type <strong>yes</strong> below to confirm permanent deletion:
                    </p>
                    <input
                        type="text"
                        value={deleteConfirmText}
                        onChange={(e) => setDeleteConfirmText(e.target.value)}
                        placeholder="yes"
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-red-500 focus:border-transparent outline-none mb-6"
                        autoComplete="off"
                    />
                    <div className="flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={handleCloseDeleteModal}
                            disabled={isDeleting}
                            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleDeleteConfirm}
                            disabled={isDeleting || deleteConfirmText.trim().toLowerCase() !== 'yes'}
                            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isDeleting ? 'Deleting...' : 'Delete'}
                        </button>
                    </div>
                </Modal>
            ) : (
                <ConfirmationModal
                    isOpen={isDeleteModalOpen}
                    onClose={handleCloseDeleteModal}
                    onConfirm={handleDeleteConfirm}
                    title="Request Device Deletion"
                    message={getDeleteModalMessage()}
                    confirmText="Send Request"
                    cancelText="Cancel"
                    confirmButtonColor="red"
                    isLoading={isDeleting}
                />
            )}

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
                    {user?.role === 'admin' && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Facility
                            </label>
                            <select
                                value={updateFormData.shelterId || ''}
                                onChange={(e) => setUpdateFormData({ ...updateFormData, shelterId: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            >
                                <option value="">Select Facility</option>
                                {shelters.map((shelter) => (
                                    <option key={shelter._id} value={shelter._id}>
                                        {shelter.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}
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
                                departments.filter((dept) => dept.parentId).map((dept) => {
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
                            Category <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={updateFormData.machineFor || ''}
                            onChange={(e) => setUpdateFormData({ ...updateFormData, machineFor: e.target.value, machineType: '' })}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        >
                            <option value="">Select Category</option>
                            <option value="meals">Meals</option>
                            <option value="attendance">Attendance</option>
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Device Type <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={updateFormData.machineType || ''}
                            onChange={(e) => setUpdateFormData({ ...updateFormData, machineType: e.target.value })}
                            disabled={!updateFormData.machineFor}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <option value="">Select Device Type</option>
                            {updateFormData.machineFor === 'meals' && (
                                <option value="meals">Meals</option>
                            )}
                            {updateFormData.machineFor === 'attendance' && (
                                <>
                                    <option value="arrival">Arrival</option>
                                    <option value="departure">Departure</option>
                                </>
                            )}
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