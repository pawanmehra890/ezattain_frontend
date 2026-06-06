'use client';

import { useState, useEffect, useRef } from 'react';
import { SortableHeader, SortOrder } from '@/components/SortableHeader';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import Modal from '@/components/Modal';
import ConfirmationModal from '@/components/ConfirmationModal';
import Pagination from '@/components/Pagination';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { formatDateTimeMMDDYYYYHHmmInTimezone, formatFullDateTimeInTimezone, formatFilenameTimestamp, formatDateTimeLocalInTimezone } from '@/lib/utils/timezone';
import { getPermissions } from '@/lib/permissions';
import { loadsCustomRolePermissions } from '@/types/auth';
import {
    getWorkOrders,
    createWorkOrder,
    updateWorkOrder,
    deleteWorkOrder,
    getWorkOrderById,
    sendWorkOrderEmail,
    getWorkOrderCategories,
    getWorkOrderEmailsByCategory,
    type WorkOrder,
    type CreateWorkOrderRequest,
    type UpdateWorkOrderRequest,
    type WorkOrderCategory,
    type WorkOrderEmail,
    type WorkOrderHistory,
    type GetWorkOrdersParams,
} from '@/lib/api/workOrders';
import { getRooms, type Room } from '@/lib/api/rooms';
import { getRoomBeds, type BedUser } from '@/lib/api/checkInOut';
import { getShelters, getShelterById, getCurrentShelter, getMyFacilities, type Shelter } from '@/lib/api/shelters';
import { setupPDFHeader, addPDFFooter } from '@/lib/utils/pdfHelpers';
import { getMe } from '@/lib/api/employees';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import CompanyFacilityFilters from '@/components/CompanyFacilityFilters';
import { type Company } from '@/lib/api/companies';
import moment from 'moment';

export default function WorkOrdersPage() {
    const { user } = useAuth();
    const timezone = useTimezone();
    const permissions = getPermissions(user);
    const staffUsesCustomPermissions = loadsCustomRolePermissions(user ?? undefined);
    const canCreateWorkOrder = staffUsesCustomPermissions
        ? !!(user?.permissions?.work_orders?.add)
        : permissions.canAddWorkOrder;
    const canEditWorkOrderAction = staffUsesCustomPermissions
        ? !!(user?.permissions?.work_orders?.edit)
        : permissions.canEditWorkOrder;
    const canDeleteWorkOrderAction = staffUsesCustomPermissions
        ? !!(user?.permissions?.work_orders?.delete)
        : permissions.canDeleteWorkOrder;
    const router = useRouter();
    const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isExportingPDF, setIsExportingPDF] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isFullEditModalOpen, setIsFullEditModalOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [isEmailModalOpen, setIsEmailModalOpen] = useState(false);
    const [selectedWorkOrder, setSelectedWorkOrder] = useState<WorkOrder | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [isSendingEmail, setIsSendingEmail] = useState(false);
    const [emailAddress, setEmailAddress] = useState<string>('');
    const [currentPage, setCurrentPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [totalCount, setTotalCount] = useState(0);
    const [limit, setLimit] = useState(15);

    // Room and bed dropdown states
    const [rooms, setRooms] = useState<Room[]>([]);
    const [beds, setBeds] = useState<BedUser[]>([]);
    const [selectedRoom, setSelectedRoom] = useState<string>('');
    const [selectedBed, setSelectedBed] = useState<string>('');
    const [isLoadingRooms, setIsLoadingRooms] = useState(false);
    const [isLoadingBeds, setIsLoadingBeds] = useState(false);

    // Shelter filter state (for admin)
    const [shelters, setShelters] = useState<Shelter[]>([]);
    const [selectedShelterId, setSelectedShelterId] = useState<string>('');
    const [createModalShelterId, setCreateModalShelterId] = useState<string>('');
    const [selectedShelterDetails, setSelectedShelterDetails] = useState<Shelter | null>(null);
    const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);

    // Date filter states
    const [startDate, setStartDate] = useState<string>('');
    const [endDate, setEndDate] = useState<string>('');

    // Status and priority filter states
    const [statusFilter, setStatusFilter] = useState<string>('');
    const [priorityFilter, setPriorityFilter] = useState<string>('');
    const [debouncedSearch, setDebouncedSearch] = useState<string>('');
    const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    // Tracks the shelterId of the work order being edited (needed for admin users who have no shelterId in JWT)
    const [editShelterId, setEditShelterId] = useState<string | undefined>(undefined);    // Category and email states
    const [categories, setCategories] = useState<WorkOrderCategory[]>([]);
    const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
    const [categoryEmails, setCategoryEmails] = useState<WorkOrderEmail[]>([]);
    const [selectedEmails, setSelectedEmails] = useState<string[]>([]); // Array of email IDs
    const [isLoadingCategories, setIsLoadingCategories] = useState(false);
    const [isLoadingCategoryEmails, setIsLoadingCategoryEmails] = useState(false);




    // Requester: firstName, lastName (for create & full edit)
    const [firstName, setFirstName] = useState<string>('');
    const [lastName, setLastName] = useState<string>('');
    // Work completed by: for full edit modal
    const [workCompletedByFirstName, setWorkCompletedByFirstName] = useState<string>('');
    const [workCompletedByLastName, setWorkCompletedByLastName] = useState<string>('');

    const [formData, setFormData] = useState<CreateWorkOrderRequest>({
        firstName: '',
        lastName: '',
        title: '',
        floor: undefined,
        roomNo: '',
        bedNo: '',
        priorityLevel: 'medium',
        requestDate: new Date().toISOString(),
        description: '',
    });

    const [editFormData, setEditFormData] = useState<UpdateWorkOrderRequest>({
        title: '',
        priorityLevel: 'medium',
        status: 'pending',
        workCompletedBy: '',
        completedDate: '',
        completedWorkInspected: false,
        completedWorkInspectedDate: '',
        description: '',
    });

    const [fullEditFormData, setFullEditFormData] = useState<UpdateWorkOrderRequest>({
        title: '',
        priorityLevel: 'medium',
        roomNo: '',
        bedNo: '',
        status: 'pending',
        workCompletedBy: '',
        completedDate: '',
        completedWorkInspected: false,
        completedWorkInspectedDate: '',
        description: '',
    });

    const isShelter = user?.role === 'shelter';
    const isAdmin = user?.role === 'admin';
    const Staff = user?.role === 'staff';

    // Helper function to get shelter name
    const getShelterName = (order: WorkOrder): string => {
        if (order.shelterName) {
            return order.shelterName;
        }
        if (typeof order.shelterId === 'object' && order.shelterId?.name) {
            return order.shelterId.name;
        }
        return '-';
    };

    const getRequesterDisplay = (order: WorkOrder): string => {
        if (order.firstName || order.lastName) {
            return `${(order.firstName || '').trim()} ${(order.lastName || '').trim()}`.trim();
        }
        return order.requesterName || '-';
    };

    // Helper function to format date as MM-DD-YYYY HH:mm (matching manual punch format)
    const formatRequestDate = (dateStr: string): string => {
        if (!dateStr) return '-';
        return formatDateTimeMMDDYYYYHHmmInTimezone(dateStr, timezone);
    };

    // Fetch facilities for filters and create modal
    useEffect(() => {
        if (isAdmin || user?.role === 'company' || isShelter || Staff) {
            const fetchShelters = async () => {
                try {
                    const response = Staff
                        ? await getMyFacilities()
                        : await getShelters({ noPagination: true });
                    if (response.error) {
                        console.error('Failed to fetch shelters:', response.error);
                    } else if (response.data?.data) {
                        const raw = response.data.data as Shelter[] | { data: Shelter[] };
                        const sheltersData = (Array.isArray(raw) ? raw : Array.isArray((raw as any)?.data) ? (raw as any).data : [])
                            .map((s: Shelter) => ({ ...s, _id: s._id || s.id || '' }))
                            .filter((s: Shelter) => s._id && s.isActive !== false);
                        setShelters(sheltersData);
                    }
                } catch (error) {
                    console.error('Error fetching shelters:', error);
                }
            };
            fetchShelters();
        }

        // For company users, do NOT auto-select a shelter
        // For shelter/staff, you may want to keep auto-select, but for company, leave blank
        if (!isAdmin && (isShelter || Staff) && user?.shelterId) {
            setSelectedShelterId(user.shelterId);
        }
    }, [isAdmin, isShelter, Staff, user?.role, user?.shelterId]);

    // Synchronize selectedShelterId with the globally active facility (user.shelterId)
    useEffect(() => {
        if (user?.role === 'company') {
            setSelectedShelterId(user.shelterId || '');
        } else if (user?.shelterId) {
            setSelectedShelterId(user.shelterId);
        }
    }, [user?.shelterId, user?.role]);

    useEffect(() => {
        if (!user) return;
        fetchWorkOrders();
    }, [currentPage, limit, selectedShelterId, user]);

    // Debounce removed — search triggered via Search button only

    // Fetch full shelter details when a shelter is selected (for PDF header center)
    useEffect(() => {
        if (!selectedShelterId) {
            setSelectedShelterDetails(null);
            return;
        }
        (async () => {
            try {
                const res = await getShelterById(selectedShelterId);
                if (res.data) setSelectedShelterDetails(res.data);
                else setSelectedShelterDetails(null);
            } catch {
                setSelectedShelterDetails(null);
            }
        })();
    }, [selectedShelterId, user?.role]);

    // Fetch rooms when create modal facility changes
    useEffect(() => {
        if (!isCreateModalOpen) {
            setRooms([]);
            setBeds([]);
            setSelectedRoom('');
            setSelectedBed('');
            setEditShelterId(undefined);
            setSelectedCategoryId('');
            setCategoryEmails([]);
            setSelectedEmails([]);
            return;
        }
        if (createModalShelterId) {
            fetchRooms(createModalShelterId);
        } else {
            setRooms([]);
            setBeds([]);
            setSelectedRoom('');
            setSelectedBed('');
        }
    }, [isCreateModalOpen, createModalShelterId]);

    // Fetch beds when room is selected
    useEffect(() => {
        if (selectedRoom) {
            const shelterIdForBeds = isCreateModalOpen ? createModalShelterId : editShelterId;
            fetchBeds(selectedRoom, shelterIdForBeds || undefined);
            // Update form data with room number and floor
            const room = rooms.find(r => r.roomNumber === selectedRoom);
            if (room) {
                setFormData(prev => ({
                    ...prev,
                    roomNo: room.roomNumber,
                    floor: room.floor,
                }));
            }
            // Reset bed selection when room changes
            setSelectedBed('');
            setFormData(prev => ({ ...prev, bedNo: '' }));
        } else {
            setBeds([]);
            setSelectedBed('');
        }
    }, [selectedRoom, rooms, isCreateModalOpen, createModalShelterId, editShelterId]);

    // Update form data when bed is selected
    useEffect(() => {
        if (selectedBed) {
            setFormData(prev => ({ ...prev, bedNo: selectedBed }));
        }
    }, [selectedBed]);

    // Fetch categories
    const fetchCategories = async () => {
        setIsLoadingCategories(true);
        try {
            const response = await getWorkOrderCategories();
            console.log('Raw categories response:', response.data);

            if (response.error) {
                toast.error(response.error);
            } else if (response.data) {
                // API structure: response.data could be:
                // 1. Direct array: [...]
                // 2. Nested object: { categories: [...] }
                // 3. With data wrapper: { data: { categories: [...] } }
                let categoriesData: any[] = [];

                // if (Array.isArray(response.data)) {
                //     categoriesData = response.data;
                // } else if (response.data && typeof response.data === 'object') {
                //     if (Array.isArray((response.data as any).categories)) {
                //         categoriesData = (response.data as any).categories;
                //     } else if (Array.isArray((response.data as any).data?.categories)) {
                //         categoriesData = (response.data as any).data.categories;
                //     } else if (Array.isArray((response.data as any).data)) {
                //         categoriesData = (response.data as any).data;
                //     }
                // }

                console.log('Extracted categories:', categoriesData);
                setCategories(categoriesData);
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to fetch categories');
        } finally {
            setIsLoadingCategories(false);
        }
    };

    // Fetch emails by category when category is selected
    useEffect(() => {
        if (selectedCategoryId) {
            fetchEmailsByCategory(selectedCategoryId);
            setSelectedEmails([]); // Reset selected emails when category changes
        } else {
            setCategoryEmails([]);
            setSelectedEmails([]);
        }
    }, [selectedCategoryId]);

    const fetchEmailsByCategory = async (categoryId: string) => {
        setIsLoadingCategoryEmails(true);
        try {
            const response = await getWorkOrderEmailsByCategory(categoryId);
            if (response.error) {
                toast.error(response.error);
                setCategoryEmails([]);
            } else if (response.data) {
                const activeEmails = response.data.filter(email => email.isActive);
                setCategoryEmails(activeEmails);
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to fetch emails for category');
            setCategoryEmails([]);
        } finally {
            setIsLoadingCategoryEmails(false);
        }
    };

    const fetchRooms = async (shelterId?: string) => {
        setIsLoadingRooms(true);
        try {
            const response = await getRooms(shelterId ? { shelterId, noPagination: true } : { noPagination: true });
            if (response.error) {
                toast.error(response.error);
            } else if (response.data) {
                setRooms(response.data.data);
            }
        } catch (error) {
            toast.error('Failed to fetch rooms');
        } finally {
            setIsLoadingRooms(false);
        }
    };

    const fetchBeds = async (roomNumber: string, shelterId?: string) => {
        setIsLoadingBeds(true);
        try {
            const response = await getRoomBeds(roomNumber, shelterId);
            if (response.error) {
                toast.error(response.error);
                setBeds([]);
            } else if (response.data) {
                const bedsData = Array.isArray(response.data) ? response.data : [response.data];
                setBeds(bedsData);
            } else {
                setBeds([]);
            }
        } catch (error) {
            toast.error('Failed to fetch beds');
            setBeds([]);
        } finally {
            setIsLoadingBeds(false);
        }
    };

    const fetchWorkOrders = async (sortByOverride?: string, sortOrderOverride?: 'ASC' | 'DESC') => {
        setIsLoading(true);
        try {
            const params: GetWorkOrdersParams = {
                page: currentPage,
                limit,
            };
            if (selectedShelterId) {
                params.shelterId = selectedShelterId;
            }
            if (startDate) params.startDate = startDate;
            if (endDate) params.endDate = endDate;
            if (statusFilter) params.status = statusFilter;
            if (priorityFilter) params.priority = priorityFilter;
            if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
            params.sortBy = sortByOverride ?? sortBy;
            params.sortOrder = sortOrderOverride ?? sortOrder;
            const response = await getWorkOrders(params);
            if (response.error) {
                toast.error(response.error);
                return;
            }
            if (response.data) {
                setWorkOrders(response.data.data || []);
                const total = response.data.total || 0;
                setTotalCount(total);
                setTotalPages(Math.ceil(total / limit));
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to fetch work orders');
        } finally {
            setIsLoading(false);
        }
    };

    const handleCreate = async () => {
        if (!createModalShelterId) {
            toast.error('Please select a facility');
            return;
        }
        if (!formData.title || !firstName || !lastName || !selectedRoom || !formData.description) {
            toast.error('Please fill in all required fields');
            return;
        }

        setIsSubmitting(true);
        try {
            const workOrderData: CreateWorkOrderRequest = {
                ...formData,
                firstName: firstName.trim(),
                lastName: lastName.trim(),
                requestDate: new Date().toISOString(), // Send current date/time
                shelterId: createModalShelterId,
                ...(selectedCategoryId && {
                    categoryId: selectedCategoryId,
                    emails: categoryEmails.filter(email => selectedEmails.includes(email._id)).map(email => email.email),
                }),
            };

            const response = await createWorkOrder(workOrderData);
            if (response.error) {
                toast.error(response.error);
                return;
            }
            toast.success('Work order created successfully');
            setIsCreateModalOpen(false);
            resetCreateForm();
            fetchWorkOrders();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to create work order');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleEdit = async () => {
        if (!selectedWorkOrder) return;

        const payload: UpdateWorkOrderRequest = {
            status: editFormData.status,
            ...(editFormData.status === 'completed' && editFormData.completedDate && { completedDate: editFormData.completedDate }),
        };

        setIsSubmitting(true);
        try {
            const response = await updateWorkOrder(selectedWorkOrder.id || selectedWorkOrder._id, payload);
            if (response.error) {
                toast.error(response.error);
                return;
            }

            toast.success('Work order updated successfully');
            setIsEditModalOpen(false);
            setSelectedWorkOrder(null);
            fetchWorkOrders();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to update work order');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleFullEdit = async () => {
        if (!selectedWorkOrder) return;

        const workCompletedBy = `${workCompletedByFirstName.trim()} ${workCompletedByLastName.trim()}`.trim();

        const payload: UpdateWorkOrderRequest = {
            firstName: firstName.trim(),
            lastName: lastName.trim(),
            title: fullEditFormData.title,
            description: fullEditFormData.description,
            roomNo: fullEditFormData.roomNo,
            bedNo: fullEditFormData.bedNo,
            priorityLevel: fullEditFormData.priorityLevel,
            status: fullEditFormData.status,
            workCompletedBy: workCompletedBy || undefined,
            ...(fullEditFormData.status === 'completed' && fullEditFormData.completedDate && { completedDate: fullEditFormData.completedDate }),
            completedWorkInspected: fullEditFormData.completedWorkInspected,
            ...(fullEditFormData.completedWorkInspectedDate && { completedWorkInspectedDate: fullEditFormData.completedWorkInspectedDate }),
        };

        setIsSubmitting(true);
        try {
            const response = await updateWorkOrder(selectedWorkOrder.id || selectedWorkOrder._id, payload);
            if (response.error) {
                toast.error(response.error);
                return;
            }

            toast.success('Work order updated successfully');
            setIsFullEditModalOpen(false);
            setSelectedWorkOrder(null);
            setFirstName('');
            setLastName('');
            setWorkCompletedByFirstName('');
            setWorkCompletedByLastName('');
            fetchWorkOrders();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to update work order');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!selectedWorkOrder) return;

        setIsDeleting(true);
        try {
            const response = await deleteWorkOrder(selectedWorkOrder.id || selectedWorkOrder._id);
            if (response.error) {
                toast.error(response.error);
                return;
            }
            toast.success('Work order deleted successfully');
            setIsDeleteModalOpen(false);
            setSelectedWorkOrder(null);
            fetchWorkOrders();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to delete work order');
        } finally {
            setIsDeleting(false);
        }
    };

    const openEditModal = (workOrder: WorkOrder) => {
        setSelectedWorkOrder(workOrder);
        setEditFormData({
            title: workOrder.title,
            priorityLevel: workOrder.priorityLevel,
            status: workOrder.status || 'pending',
            workCompletedBy: workOrder.workCompletedBy || '',
            completedDate: workOrder.completedDate ? formatDateTimeLocalInTimezone(workOrder.completedDate, timezone) : '',
            completedWorkInspected: workOrder.completedWorkInspected || false,
            completedWorkInspectedDate: workOrder.completedWorkInspectedDate
                ? formatDateTimeLocalInTimezone(workOrder.completedWorkInspectedDate, timezone)
                : '',
            description: workOrder.description || '',
        });
        setIsEditModalOpen(true);
    };

    const openFullEditModal = async (workOrder: WorkOrder) => {
        setSelectedWorkOrder(workOrder);
        setFullEditFormData({
            title: workOrder.title,
            priorityLevel: workOrder.priorityLevel,
            roomNo: workOrder.roomNo || '',
            bedNo: workOrder.bedNo || '',
            status: workOrder.status || 'pending',
            workCompletedBy: workOrder.workCompletedBy || '',
            completedDate: workOrder.completedDate ? formatDateTimeLocalInTimezone(workOrder.completedDate, timezone) : '',
            completedWorkInspected: workOrder.completedWorkInspected || false,
            completedWorkInspectedDate: workOrder.completedWorkInspectedDate
                ? formatDateTimeLocalInTimezone(workOrder.completedWorkInspectedDate, timezone)
                : '',
            description: workOrder.description || '',
        });

        // Requester: use firstName/lastName if from API, else split requesterName
        if (workOrder.firstName || workOrder.lastName) {
            setFirstName(workOrder.firstName || '');
            setLastName(workOrder.lastName || '');
        } else {
            const requesterParts = (workOrder.requesterName || '').split(' ');
            setFirstName(requesterParts[0] || '');
            setLastName(requesterParts.slice(1).join(' ') || '');
        }
        // Work completed by
        const wcByNameParts = (workOrder.workCompletedBy || '').split(' ');
        setWorkCompletedByFirstName(wcByNameParts[0] || '');
        setWorkCompletedByLastName(wcByNameParts.slice(1).join(' ') || '');

        // Set room and bed selections
        setSelectedRoom(workOrder.roomNo || '');
        setSelectedBed(workOrder.bedNo || '');

        // Fetch rooms for dropdown — pass shelterId so admin users get the right shelter's rooms
        const workOrderShelterId = typeof workOrder.shelterId === 'object'
            ? (workOrder.shelterId as any)?._id
            : workOrder.shelterId as string | undefined;

        setEditShelterId(workOrderShelterId);
        await fetchRooms(workOrderShelterId);

        // If room exists, fetch beds for that room
        if (workOrder.roomNo) {
            await fetchBeds(workOrder.roomNo, workOrderShelterId);
        }

        setIsFullEditModalOpen(true);
    };

    const openDeleteModal = (workOrder: WorkOrder) => {
        setSelectedWorkOrder(workOrder);
        setIsDeleteModalOpen(true);
    };

    const openHistoryPage = (workOrder: WorkOrder) => {
        router.push(`/work-orders/history/${workOrder.id || workOrder._id}`);
    };

    const openEmailModal = async (workOrder: WorkOrder) => {
        setSelectedWorkOrder(workOrder);
        setEmailAddress('');
        setSelectedEmails([]);
        setSelectedCategoryId('');
        setCategoryEmails([]);
        await fetchCategories(); // Load all categories for dropdown
        setIsEmailModalOpen(true);
    };

    const handleSendEmail = async () => {
        if (!selectedWorkOrder) {
            toast.error('No work order selected');
            return;
        }

        if (selectedEmails.length === 0) {
            toast.error('Please select at least one email');
            return;
        }

        setIsSendingEmail(true);
        try {
            // Get selected email addresses
            const emailsToSend = categoryEmails
                .filter(email => selectedEmails.includes(email._id))
                .map(email => email.email);

            // Single API call with emails array
            const result = await sendWorkOrderEmail({
                workOrderId: selectedWorkOrder.id || selectedWorkOrder._id,
                emails: emailsToSend,
            });

            if (result.error) {
                toast.error(result.error);
            } else {
                toast.success(`Email sent successfully to ${emailsToSend.length} recipient(s)`);
            }

            setIsEmailModalOpen(false);
            setEmailAddress('');
            setSelectedWorkOrder(null);
            setSelectedEmails([]);
            setCategoryEmails([]);
            setSelectedCategoryId('');
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to send email');
        } finally {
            setIsSendingEmail(false);
        }
    };


    const resetCreateForm = () => {
        setFirstName('');
        setLastName('');
        setFormData({
            firstName: '',
            lastName: '',
            title: '',
            floor: undefined,
            roomNo: '',
            bedNo: '',
            priorityLevel: 'medium',
            requestDate: new Date().toISOString(),
            description: '',
        });
        setSelectedRoom('');
        setSelectedBed('');
        setBeds([]);
        setSelectedCategoryId('');
        setCategoryEmails([]);
        setSelectedEmails([]);
        setCreateModalShelterId('');
    };

    const getPriorityColor = (priority: string) => {
        switch (priority) {
            case 'urgent':
                return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
            case 'high':
                return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200';
            case 'medium':
                return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
            case 'low':
                return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
            default:
                return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200';
        }
    };

    const getStatusColor = (status?: string) => {
        switch (status) {
            case 'completed':
                return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200';
            case 'in_progress':
                return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
            case 'cancelled':
                return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200';
            case 'pending':
            default:
                return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200';
        }
    };

    // All filtering is now server-side; workOrders contains the filtered+paginated results
    const filteredWorkOrders = workOrders;

    const [sortBy, setSortBy] = useState<string>('createdAt');
    const [sortOrder, setSortOrder] = useState<SortOrder>('DESC');

    const handleSort = (field: string, order: SortOrder) => {
        setSortBy(field);
        setSortOrder(order);
        setCurrentPage(1);
        fetchWorkOrders(field, order);
    };

    const handleSearch = () => {
        setDebouncedSearch(searchQuery);
        setCurrentPage(1);
        fetchWorkOrders();
    };

    const handleReset = async () => {
        // Admin and Company clears facility filter; other roles keep their own shelterId
        const resetShelterId = (isAdmin || user?.role === 'company') ? '' : (user?.shelterId ?? '');
        setSelectedShelterId(resetShelterId);
        setSelectedCompany(null);
        setStatusFilter('');
        setPriorityFilter('');
        setStartDate('');
        setEndDate('');
        setSearchQuery('');
        setDebouncedSearch('');
        setCurrentPage(1);
        // fetch directly with cleared values since state updates are async
        setIsLoading(true);
        try {
            const resetParams: GetWorkOrdersParams = { page: 1, limit };
            if (resetShelterId) resetParams.shelterId = resetShelterId;
            const response = await getWorkOrders(resetParams);
            if (response.data) {
                setWorkOrders(response.data.data || []);
                const total = response.data.total || 0;
                setTotalCount(total);
                setTotalPages(Math.ceil(total / limit));
            }
        } catch { } finally { setIsLoading(false); }
    };

    const handleExportPDF = async () => {
        try {
            setIsExportingPDF(true);
            toast.loading('Generating PDF...', { id: 'pdf-export' });

            if (filteredWorkOrders.length === 0) {
                toast.error('No work orders to export', { id: 'pdf-export' });
                setIsExportingPDF(false);
                return;
            }

            // Fetch ALL work orders for PDF (ignore current page / pagination)
            const pdfParams: GetWorkOrdersParams = { page: 1, limit: 10000 };
            if (selectedShelterId) pdfParams.shelterId = selectedShelterId;
            if (startDate) pdfParams.startDate = startDate;
            if (endDate) pdfParams.endDate = endDate;
            if (statusFilter) pdfParams.status = statusFilter;
            if (priorityFilter) pdfParams.priority = priorityFilter;
            if (debouncedSearch.trim()) pdfParams.search = debouncedSearch.trim();
            const pdfResponse = await getWorkOrders(pdfParams);
            const allWorkOrdersForPDF = pdfResponse.data?.data ?? filteredWorkOrders;

            // Create PDF in portrait mode
            const doc = new jsPDF('portrait', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();

            // Get user name from context
            const generatedByName = user?.name || 'Admin';

            let employeeShelterLogo: string | null = null;
            let employeeOrganisationLogo: string | null = null;
            let employeeOrganisationName: string | null = null;
            console.log("user", user)
            if (user?.role === 'employee' || user?.role === 'staff') {
                try {
                    const employeeProfileResponse = await getMe();
                    console.log("employeeProfileResponse", employeeProfileResponse)
                    if (employeeProfileResponse.data?.shelterId && typeof employeeProfileResponse.data.shelterId === 'object') {
                        const shelterId = employeeProfileResponse.data.shelterId as any;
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

            // Shelter user: fetch shelter details, right-side logo, and organisation name (from organisationId) for PDF
            let shelterUserLogo: string | null = null;
            let shelterUserDetails: Shelter | null = null;
            let shelterOrganisationName: string | null = null;
            let shelterOrganisationLogo: string | null = null;
            if (user?.role === 'shelter' && user?.shelterId) {
                try {
                    const shelterRes = await getCurrentShelter();
                    if (shelterRes.data) {
                        shelterUserDetails = shelterRes.data;
                        shelterUserLogo = shelterRes.data.logo || null;
                        shelterOrganisationName = (shelterRes.data as any).organisationId?.name || null;
                    }
                    // Always call getShelterLogo — it returns both shelter logo AND organisation logo
                    const { getShelterLogo } = await import('@/lib/api/logos');
                    const logoRes = await getShelterLogo(user.shelterId);
                    if (logoRes.data) {
                        shelterUserLogo = shelterUserLogo || logoRes.data.logo || logoRes.data.file || null;
                        shelterOrganisationLogo = (logoRes.data as any).organisationLogo || null;
                        shelterOrganisationName = shelterOrganisationName || (logoRes.data as any).organisationName || null;
                    }
                } catch (error) {
                    console.error('Failed to fetch shelter logo for PDF:', error);
                }
            }

            const { yPos: headerYPos, currentShelter } = await setupPDFHeader({
                doc,
                user,
                reportTitle: 'Work Orders Report',
                pageWidth,
                pageHeight,
                headerY: 30,
                hideAdminLogo: true,
                useShelterLogoOnLeft: user?.role === 'shelter' || user?.role === 'employee' || user?.role === 'staff',
                // For shelter users: prefer org logo on left, shelter logo on right.
                // Fall back to shelterUserLogo on both sides if org logo is absent.
                customLeftLogo: adminOrganisationLogo || employeeOrganisationLogo || shelterOrganisationLogo || shelterUserLogo || null,
                customRightLogo: adminShelterLogo || employeeShelterLogo || shelterUserLogo || shelterOrganisationLogo || null,
                customOrganisationName: adminOrganisationName || employeeOrganisationName || shelterOrganisationName || null,
                selectedShelterId: selectedShelterId || undefined,
                customShelter: selectedShelterDetails || shelterUserDetails || undefined,
            });

            // Get organization name for footer
            const organizationName = user?.role === 'admin'
                ? 'Ezattain'
                : (currentShelter?.name || 'Ezattain');

            // Report details section - small text (same as attendance)
            const rightMargin = 10;
            let yPos = headerYPos;
            doc.setFontSize(8);
            doc.setFont('helvetica', 'normal');

            doc.text(`Report type: Work Orders Report`, pageWidth - rightMargin - doc.getTextWidth(`Report type: Work Orders Report`), yPos);
            yPos += 5;

            doc.text(`Total Records: ${allWorkOrdersForPDF.length}`, pageWidth - rightMargin - doc.getTextWidth(`Total Records: ${allWorkOrdersForPDF.length}`), yPos);
            yPos += 5;

            const generatedText = `Generated: ${formatFullDateTimeInTimezone(new Date(), timezone)}`;
            const generatedTextWidth = doc.getTextWidth(generatedText);
            doc.text(generatedText, pageWidth - rightMargin - generatedTextWidth, yPos);
            yPos += 5;

            doc.text(`Generated by: ${generatedByName}`, pageWidth - rightMargin - doc.getTextWidth(`Generated by: ${generatedByName}`), yPos);
            yPos += 8;

            // Prepare table data
            const tableData = allWorkOrdersForPDF.map((order: any, index: number) => {
                const location = order.roomNo && order.bedNo
                    ? `${order.roomNo}/${order.bedNo}`
                    : order.roomNo || order.bedNo || '-';
                const priority = order.priorityLevel ? order.priorityLevel.charAt(0).toUpperCase() + order.priorityLevel.slice(1) : '-';
                const status = order.status ? order.status.replace('_', ' ').split(' ').map((word: string) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ') : 'Pending';
                const requestDate = formatRequestDate(order.requestDate);
                const workOrderId = order.workOrderNumber || order._id;

                const row = [
                    index + 1, // S. No
                    workOrderId, // Work Order ID
                    order.title || '-', // Work Title
                    location, // Location
                    status, // Status
                    priority, // Priority
                    requestDate, // Request Date
                    getRequesterDisplay(order), // Requester
                    getShelterName(order), // Facility
                ];

                return row;
            });

            // Define column headers
            const headers = ['S. No', 'Work Order ID', 'Work Order Title', 'Location', 'Status', 'Priority', 'Request Date', 'Requested By', 'Facility'];

            // Table spans full page width with 10mm margins on each side
            const pageMargin = 10;
            const maxTableWidth = pageWidth - pageMargin * 2;
            const rawWidths = [10, 20, 30, 22, 18, 16, 20, 24, 25];
            const rawSum = rawWidths.reduce((a, b) => a + b, 0);
            const scale = maxTableWidth / rawSum;
            const colWidths = rawWidths.map((w) => Math.round(w * scale * 10) / 10);
            const equalMargin = pageMargin;
            const tableFontSize = 7;

            const columnStyles: Record<number, { cellWidth: number; halign: 'left' | 'center' }> = {};
            colWidths.forEach((w, i) => {
                columnStyles[i] = { cellWidth: w, halign: (i === 0 ? 'center' : 'left') as 'left' | 'center' };
            });

            autoTable(doc, {
                startY: yPos,
                head: [headers],
                body: tableData,
                theme: 'grid',
                tableWidth: maxTableWidth,
                margin: { left: equalMargin, right: equalMargin, bottom: 25 },
                headStyles: {
                    fillColor: [12, 95, 242],
                    textColor: [255, 255, 255],
                    fontStyle: 'bold',
                    fontSize: tableFontSize,
                    lineColor: [229, 231, 235],
                    lineWidth: 0.5,
                    cellPadding: 2,
                },
                bodyStyles: {
                    fillColor: [255, 255, 255],
                    textColor: [75, 85, 99],
                    fontSize: tableFontSize,
                    lineColor: [229, 231, 235],
                    lineWidth: 0.5,
                    cellPadding: 2,
                },
                alternateRowStyles: { fillColor: [255, 255, 255] },
                styles: {
                    fontSize: tableFontSize,
                    cellPadding: 2,
                    lineColor: [229, 231, 235],
                    lineWidth: 0.5,
                    overflow: 'linebreak',
                },
                columnStyles,
            });

            addPDFFooter(doc, {
                organizationName,
                reportType: 'Work Orders Report',
                format: 'column',
            });

            // Save PDF
            const fileName = `work-orders-report-${formatFilenameTimestamp(new Date(), timezone)}.pdf`;
            doc.save(fileName);

            toast.success(`PDF exported successfully! (${allWorkOrdersForPDF.length} records)`, { id: 'pdf-export' });
        } catch (error) {
            console.error('Error exporting PDF:', error);
            toast.error('Failed to export PDF', { id: 'pdf-export' });
        } finally {
            setIsExportingPDF(false);
        }
    };

    return (
        <div className="">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Work Orders</h1>
                    <p className="text-gray-600 dark:text-gray-400 mt-1">Manage maintenance and facility requests</p>
                </div>
                <div className="flex gap-3">
                    <button
                        onClick={handleExportPDF}
                        disabled={isExportingPDF || filteredWorkOrders.length === 0 || (user?.role === 'admin' && !selectedShelterId)}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        title={user?.role === 'admin' && !selectedShelterId ? 'Please select a shelter first' : ''}
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        {isExportingPDF ? 'Generating…' : 'Generate Report'}
                    </button>
                    <button
                        onClick={() => router.push('/work-orders/history')}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-md transition-colors cursor-pointer"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        Work Order History
                    </button>
                    {canCreateWorkOrder && (
                        <button
                            onClick={() => {
                                setCreateModalShelterId('');
                                setIsCreateModalOpen(true);
                            }}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            New Work Order
                        </button>
                    )}
                </div>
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

                    {/* Search */}
                    <div className="w-full">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Search</label>
                        <div className="relative">
                            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                                placeholder="Search by ID, title, requester, room..."
                                className="w-full pl-9 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none h-10"
                            />
                        </div>
                    </div>

                    {/* Status */}
                    <div className="w-full">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Status</label>
                        <select
                            value={statusFilter}
                            onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none h-10 cursor-pointer"
                        >
                            <option value="">All Status</option>
                            <option value="pending">Pending</option>
                            <option value="in_progress">In Progress</option>
                            <option value="completed">Completed</option>
                            <option value="cancelled">Cancelled</option>
                        </select>
                    </div>

                    {/* Priority */}
                    <div className="w-full">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Priority</label>
                        <select
                            value={priorityFilter}
                            onChange={(e) => { setPriorityFilter(e.target.value); setCurrentPage(1); }}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none h-10 cursor-pointer"
                        >
                            <option value="">All Priorities</option>
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="urgent">Urgent</option>
                        </select>
                    </div>

                    {/* Start Date */}
                    <div className="w-full">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Start Date</label>
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => {
                                const newStart = e.target.value;
                                setStartDate(newStart);
                                setCurrentPage(1);
                                if (endDate && newStart && endDate < newStart) {
                                    setEndDate('');
                                }
                            }}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none h-10"
                        />
                    </div>

                    {/* End Date */}
                    <div className="w-full">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">End Date</label>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => { setEndDate(e.target.value); setCurrentPage(1); }}
                            min={startDate}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none h-10"
                        />
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 h-10">
                        <button
                            onClick={handleSearch}
                            className="inline-flex items-center justify-center gap-2 px-4 bg-[#ff2d78] hover:bg-[#e0266a] text-white text-sm font-medium rounded-md h-10 transition-colors"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            Search
                        </button>
                        <button
                            onClick={handleReset}
                            className="inline-flex items-center justify-center gap-2 px-4 border border-gray-300 dark:border-gray-600 rounded-md text-sm font-medium text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 h-10 transition-colors"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            Reset
                        </button>
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Work Orders</h2>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                                Total: {totalCount} records | Page {currentPage} of {totalPages}
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">Show:</label>
                            <select
                                value={limit}
                                onChange={(e) => { setLimit(Number(e.target.value)); setCurrentPage(1); }}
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
                    {isLoading ? (
                        <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                            <svg className="animate-spin h-8 w-8 mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Loading work orders...
                        </div>
                    ) : (
                        <>
                            <table className="w-full min-w-full">
                                <thead className="bg-gray-50 dark:bg-gray-900">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">S. No</th>
                                        <SortableHeader label="Work Order ID" field="workOrderNumber" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                        <SortableHeader label="Title" field="title" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Location</th>
                                        <SortableHeader label="Priority" field="priorityLevel" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                        <SortableHeader label="Status" field="status" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                        <SortableHeader label="Request Date" field="requestDate" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Requested By</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Facility</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                    {filteredWorkOrders.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={10}
                                                className="px-6 py-8 text-center text-gray-500 dark:text-gray-400"
                                            >
                                                No work orders found
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredWorkOrders.map((order, index) => (
                                            <tr key={order._id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {(currentPage - 1) * limit + index + 1}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400 font-mono">
                                                    {order.workOrderNumber || order._id}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                                    {order.title}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {order.roomNo && `Room ${order.roomNo}`}
                                                    {order.bedNo && `, Bed ${order.bedNo}`}
                                                    {!order.floor && !order.roomNo && !order.bedNo && '-'}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <span
                                                        className={`px-2 py-1 text-xs font-semibold rounded-full ${getPriorityColor(order.priorityLevel)}`}
                                                    >
                                                        {order.priorityLevel.toUpperCase()}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap">
                                                    <span
                                                        className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(order.status)}`}
                                                    >
                                                        {order.status?.toUpperCase().replace('_', ' ') || 'PENDING'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {formatRequestDate(order.requestDate)}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {getRequesterDisplay(order)}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {getShelterName(order)}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <button
                                                            onClick={() => openHistoryPage(order)}
                                                            className="inline-flex items-center gap-1 py-1.5 text-sm font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-md transition-colors cursor-pointer"
                                                            title="View history"
                                                        >
                                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path
                                                                    strokeLinecap="round"
                                                                    strokeLinejoin="round"
                                                                    strokeWidth={2}
                                                                    d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                                                                />
                                                                <path
                                                                    strokeLinecap="round"
                                                                    strokeLinejoin="round"
                                                                    strokeWidth={2}
                                                                    d="M2.458 12C3.732 7.943 7.523 5 12 5c4.477 0 8.268 2.943 9.542 7-1.274 4.057-5.065 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                                                                />
                                                            </svg>
                                                        </button>
                                                        {canEditWorkOrderAction && (
                                                            <button
                                                                onClick={() => openFullEditModal(order)}
                                                                className="inline-flex items-center gap-1 py-1.5 text-sm font-medium text-purple-600 dark:text-purple-400 hover:text-purple-800 dark:hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded-md transition-colors cursor-pointer"
                                                                title="Edit work order"
                                                            >
                                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                                                </svg>
                                                            </button>
                                                        )}
                                                        {canEditWorkOrderAction && (
                                                            <button
                                                                onClick={() => openEditModal(order)}
                                                                className="inline-flex items-center gap-1 py-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md transition-colors cursor-pointer"
                                                                title="Change status"
                                                            >
                                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                                                                </svg>
                                                            </button>
                                                        )}
                                                        <button
                                                            onClick={() => openEmailModal(order)}
                                                            className="inline-flex items-center gap-1 py-1.5 text-sm font-medium text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 rounded-md transition-colors cursor-pointer"
                                                            title="Send email"
                                                        >
                                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                <path
                                                                    strokeLinecap="round"
                                                                    strokeLinejoin="round"
                                                                    strokeWidth={2}
                                                                    d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                                                                />
                                                            </svg>
                                                        </button>
                                                        {canDeleteWorkOrderAction && (
                                                            <button
                                                                onClick={() => openDeleteModal(order)}
                                                                className="inline-flex items-center gap-1 py-1.5 text-sm font-medium text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md transition-colors cursor-pointer"
                                                                title="Delete work order"
                                                            >
                                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path
                                                                        strokeLinecap="round"
                                                                        strokeLinejoin="round"
                                                                        strokeWidth={2}
                                                                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                                                    />
                                                                </svg>
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>

                            {totalCount > 0 && (
                                <Pagination
                                    currentPage={currentPage}
                                    total={totalCount}
                                    pageSize={limit}
                                    onPageChange={setCurrentPage}
                                />
                            )}
                        </>
                    )}
                </div>
            </div>

            {/* Create Modal */}
            <Modal
                isOpen={isCreateModalOpen}
                accent="blue"
                onClose={() => {
                    setIsCreateModalOpen(false);
                    resetCreateForm();
                }}
                title="Create Work Order"
                maxWidth="lg"
            >
                <div className="space-y-4">
                    <div className="flex-1 min-w-[130px]">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Facility <span className="text-red-500">*</span>
                        </label>
                        <select
                            value={createModalShelterId}
                            onChange={(e) => {
                                setCreateModalShelterId(e.target.value);
                                setSelectedRoom('');
                                setSelectedBed('');
                                setBeds([]);
                            }}
                            required
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        >
                            <option value="">Select Facility</option>
                            {shelters.map((shelter) => (
                                <option key={shelter._id || shelter.id} value={shelter._id || shelter.id}>
                                    {shelter.name}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                First Name <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={firstName}
                                onChange={(e) => setFirstName(e.target.value)}
                                required
                                placeholder="Enter first name"
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Last Name <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={lastName}
                                onChange={(e) => setLastName(e.target.value)}
                                required
                                placeholder="Enter last name"
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            />
                        </div>
                    </div>



                    <div className="grid grid-cols-3 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Room No <span className="text-red-500">*</span></label>
                            <select
                                value={selectedRoom}
                                onChange={(e) => setSelectedRoom(e.target.value)}
                                disabled={isLoadingRooms || !createModalShelterId}
                                required
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <option value="">Select Room</option>
                                {rooms.map((room) => (
                                    <option key={room.id || room.roomNumber} value={room.roomNumber}>
                                        {room.roomNumber}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Bed No</label>
                            <select
                                value={selectedBed}
                                onChange={(e) => setSelectedBed(e.target.value)}
                                disabled={!selectedRoom || isLoadingBeds}
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <option value="">{selectedRoom ? (isLoadingBeds ? 'Loading beds...' : 'Select Bed') : 'Select Room First'}</option>
                                {beds.map((bed) => (
                                    <option key={bed.bedNumber} value={bed.bedNumber}>
                                        {bed.bedNumber}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Floor</label>
                            <input
                                type="number"
                                value={formData.floor || ''}
                                readOnly
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed"
                            />
                        </div>


                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Priority Level <span className="text-red-500">*</span>
                        </label>
                        <select
                            value={formData.priorityLevel}
                            onChange={(e) => setFormData({ ...formData, priorityLevel: e.target.value as any })}
                            required
                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>

                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Work    Order Title <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            value={formData.title}
                            onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                            required
                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Description <span className="text-red-500">*</span>
                        </label>
                        <textarea
                            value={formData.description}
                            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                            rows={4}
                            required
                            placeholder="Enter work order description"
                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            onClick={() => {
                                setIsCreateModalOpen(false);
                                resetCreateForm();
                            }}
                            className="px-4 py-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white rounded-md transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleCreate}
                            disabled={isSubmitting}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isSubmitting ? 'Creating...' : 'Create'}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Edit Modal - Status & Completed Date only */}
            <Modal
                isOpen={isEditModalOpen}
                accent="blue"
                onClose={() => {
                    setIsEditModalOpen(false);
                    setSelectedWorkOrder(null);
                }}
                title="Change Work Order Status"
                maxWidth="md"
            >
                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Status</label>
                        <select
                            value={editFormData.status}
                            onChange={(e) => {
                                const newStatus = e.target.value as any;
                                setEditFormData({
                                    ...editFormData,
                                    status: newStatus,
                                    completedDate: newStatus === 'completed'
                                        ? formatDateTimeLocalInTimezone(new Date(), timezone)
                                        : editFormData.completedDate,
                                });
                            }}
                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        >
                            <option value="Select">Select status</option>

                            <option value="in_progress">In Progress</option>
                            <option value="completed">Completed</option>
                        </select>
                    </div>

                    {editFormData.status === 'completed' && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Completed Date</label>
                            <input
                                type="datetime-local"
                                value={editFormData.completedDate}
                                readOnly
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-50 dark:bg-gray-600 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none cursor-not-allowed"
                            />
                        </div>
                    )}

                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            onClick={() => {
                                setIsEditModalOpen(false);
                                setSelectedWorkOrder(null);
                            }}
                            className="px-4 py-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white rounded-md transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleEdit}
                            disabled={isSubmitting}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isSubmitting ? 'Updating...' : 'Update'}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Full Edit Modal - All Fields */}
            <Modal
                isOpen={isFullEditModalOpen}
                accent="blue"
                onClose={() => {
                    setIsFullEditModalOpen(false);
                    setSelectedWorkOrder(null);
                    setFirstName('');
                    setLastName('');
                    setWorkCompletedByFirstName('');
                    setWorkCompletedByLastName('');
                }}
                title="Edit Work Order"
                maxWidth="2xl"
            >
                <div className="space-y-4">
                    {/* Requester and Room/Bed */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Requester First Name
                            </label>
                            <input
                                type="text"
                                value={firstName}
                                onChange={(e) => setFirstName(e.target.value)}
                                placeholder="First name"
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Requester Last Name
                            </label>
                            <input
                                type="text"
                                value={lastName}
                                onChange={(e) => setLastName(e.target.value)}
                                placeholder="Last name"
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Room Number
                            </label>
                            <select
                                value={selectedRoom}
                                onChange={(e) => {
                                    setSelectedRoom(e.target.value);
                                    setFullEditFormData({ ...fullEditFormData, roomNo: e.target.value, bedNo: '' });
                                    setSelectedBed('');
                                    if (e.target.value) {
                                        fetchBeds(e.target.value);
                                    } else {
                                        setBeds([]);
                                    }
                                }}
                                disabled={isLoadingRooms}
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <option value="">Select Room</option>
                                {rooms.map((room) => (
                                    <option key={room.id} value={room.roomNumber}>
                                        Room {room.roomNumber}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Bed Number
                            </label>
                            <select
                                value={selectedBed}
                                onChange={(e) => {
                                    setSelectedBed(e.target.value);
                                    setFullEditFormData({ ...fullEditFormData, bedNo: e.target.value });
                                }}
                                disabled={isLoadingBeds || !selectedRoom}
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <option value="">Select Bed</option>
                                {beds.map((bed, index) => (
                                    <option key={`${bed.bedNumber}-${index}`} value={bed.bedNumber}>
                                        Bed {bed.bedNumber}
                                    </option>
                                ))}
                            </select>
                        </div>

                    </div>

                    {/* Work Completed By */}


                    {/* Other fields */}
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Work Title <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                value={fullEditFormData.title}
                                onChange={(e) => setFullEditFormData({ ...fullEditFormData, title: e.target.value })}
                                required
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Priority Level <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={fullEditFormData.priorityLevel}
                                onChange={(e) => setFullEditFormData({ ...fullEditFormData, priorityLevel: e.target.value as any })}
                                required
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            >
                                <option value="low">Low</option>
                                <option value="medium">Medium</option>
                                <option value="high">High</option>
                                <option value="urgent">Urgent</option>
                            </select>
                        </div>




                        {fullEditFormData.status === 'completed' && (
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    Completed Date
                                </label>
                                <input
                                    type="datetime-local"
                                    value={fullEditFormData.completedDate}
                                    onChange={(e) => setFullEditFormData({ ...fullEditFormData, completedDate: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                                />
                            </div>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Description
                        </label>
                        <textarea
                            value={fullEditFormData.description}
                            onChange={(e) => setFullEditFormData({ ...fullEditFormData, description: e.target.value })}
                            rows={3}
                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none resize-none"
                        />
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            onClick={() => {
                                setIsFullEditModalOpen(false);
                                setSelectedWorkOrder(null);
                                setFirstName('');
                                setLastName('');
                                setWorkCompletedByFirstName('');
                                setWorkCompletedByLastName('');
                            }}
                            className="px-4 py-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white rounded-md transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleFullEdit}
                            disabled={isSubmitting || !fullEditFormData.title}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isSubmitting ? 'Updating...' : 'Update Work Order'}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Delete Confirmation Modal */}
            <ConfirmationModal
                isOpen={isDeleteModalOpen}
                onClose={() => {
                    setIsDeleteModalOpen(false);
                    setSelectedWorkOrder(null);
                }}
                onConfirm={handleDelete}
                title="Delete Work Order"
                message={`Are you sure you want to delete the work order "${selectedWorkOrder?.title}"? This action cannot be undone.`}
                confirmText="Delete"
                cancelText="Cancel"
                isLoading={isDeleting}
            />

            {/* Send Email Modal */}
            <Modal
                isOpen={isEmailModalOpen}
                accent="green"
                onClose={() => {
                    setIsEmailModalOpen(false);
                    setEmailAddress('');
                    setSelectedWorkOrder(null);
                    setCategoryEmails([]);
                    setSelectedCategoryId('');
                    setSelectedEmails([]);
                }}
                title="Send Work Order Email"
                maxWidth="md"
                description="Select a category and choose the recipients to notify."
                footer={
                    <div className="flex justify-end gap-3">
                        <button
                            onClick={() => {
                                setIsEmailModalOpen(false);
                                setEmailAddress('');
                                setSelectedWorkOrder(null);
                                setSelectedEmails([]);
                                setCategoryEmails([]);
                                setSelectedCategoryId('');
                            }}
                            className="px-4 py-2 bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-900 dark:text-white rounded-md transition-colors cursor-pointer text-sm font-medium"
                        >
                            Cancel
                        </button>
                        <button
                            onClick={handleSendEmail}
                            disabled={isSendingEmail || selectedEmails.length === 0}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                        >
                            {isSendingEmail ? (
                                <>
                                    <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                    </svg>
                                    Sending...
                                </>
                            ) : (
                                <>
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                    </svg>
                                    Send to {selectedEmails.length > 0 ? `${selectedEmails.length} Recipient${selectedEmails.length !== 1 ? 's' : ''}` : 'Recipients'}
                                </>
                            )}
                        </button>
                    </div>
                }
            >
                <div className="space-y-5">
                    {/* Work Order Info */}
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-3">Work Order Details</p>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Work Order #</label>
                                <div className="px-3 py-2 border border-gray-200 dark:border-gray-600 rounded-md bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-sm font-mono truncate">
                                    {selectedWorkOrder?.workOrderNumber || selectedWorkOrder?._id || '—'}
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">Title</label>
                                <div className="px-3 py-2 border border-gray-200 dark:border-gray-600 rounded-md bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-sm truncate">
                                    {selectedWorkOrder?.title || '—'}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Category */}
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-3">Email Category</p>
                        <select
                            value={selectedCategoryId}
                            onChange={(e) => setSelectedCategoryId(e.target.value)}
                            disabled={isLoadingCategories}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none disabled:opacity-50 disabled:cursor-not-allowed text-sm"
                        >
                            <option value="">{isLoadingCategories ? 'Loading categories...' : 'Select a category'}</option>
                            {categories.filter(cat => cat.isActive !== false).map((category) => (
                                <option key={category._id} value={category._id}>
                                    {category.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Email Recipients */}
                    {selectedCategoryId && (
                        <div>
                            <div className="flex items-center justify-between mb-3">
                                <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                                    Recipients
                                    {!isLoadingCategoryEmails && categoryEmails.length > 0 && (
                                        <span className="ml-2 text-gray-400 font-normal normal-case">({categoryEmails.length} available)</span>
                                    )}
                                </p>
                                {!isLoadingCategoryEmails && categoryEmails.length > 0 && (
                                    <button
                                        onClick={() => {
                                            if (selectedEmails.length === categoryEmails.length) {
                                                setSelectedEmails([]);
                                            } else {
                                                setSelectedEmails(categoryEmails.map(e => e._id));
                                            }
                                        }}
                                        className="text-xs font-medium text-green-600 dark:text-green-400 hover:text-green-700 dark:hover:text-green-300 transition-colors cursor-pointer"
                                    >
                                        {selectedEmails.length === categoryEmails.length ? 'Deselect All' : 'Select All'}
                                    </button>
                                )}
                            </div>

                            {isLoadingCategoryEmails ? (
                                <div className="flex items-center gap-2 px-3 py-4 border border-gray-200 dark:border-gray-600 rounded-md bg-gray-50 dark:bg-gray-800/50">
                                    <svg className="animate-spin h-4 w-4 text-gray-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                    </svg>
                                    <span className="text-sm text-gray-500 dark:text-gray-400">Loading recipients...</span>
                                </div>
                            ) : categoryEmails.length === 0 ? (
                                <div className="flex items-center gap-2 px-3 py-4 border border-red-200 dark:border-red-800 rounded-md bg-red-50 dark:bg-red-900/20">
                                    <svg className="w-4 h-4 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                    </svg>
                                    <span className="text-sm text-red-600 dark:text-red-400">No active recipients found for this category.</span>
                                </div>
                            ) : (
                                <div className="border border-gray-200 dark:border-gray-600 rounded-md overflow-hidden">
                                    <div className="max-h-52 overflow-y-auto divide-y divide-gray-100 dark:divide-gray-700">
                                        {categoryEmails.map((email) => (
                                            <label
                                                key={email._id}
                                                className="flex items-center gap-3 px-3 py-2.5 hover:bg-gray-50 dark:hover:bg-gray-700/50 cursor-pointer transition-colors"
                                            >
                                                <input
                                                    type="checkbox"
                                                    checked={selectedEmails.includes(email._id)}
                                                    onChange={(e) => {
                                                        if (e.target.checked) {
                                                            setSelectedEmails([...selectedEmails, email._id]);
                                                        } else {
                                                            setSelectedEmails(selectedEmails.filter(id => id !== email._id));
                                                        }
                                                    }}
                                                    className="h-4 w-4 rounded border-gray-300 text-green-600 focus:ring-green-500 flex-shrink-0"
                                                />
                                                <div className="flex-1 min-w-0">
                                                    <p className="text-sm text-gray-900 dark:text-white truncate">{email.email}</p>
                                                    {email.name && (
                                                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">{email.name}</p>
                                                    )}
                                                </div>
                                                {selectedEmails.includes(email._id) && (
                                                    <svg className="w-4 h-4 text-green-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                                    </svg>
                                                )}
                                            </label>
                                        ))}
                                    </div>
                                    {selectedEmails.length > 0 && (
                                        <div className="px-3 py-2 bg-green-50 dark:bg-green-900/20 border-t border-green-100 dark:border-green-800">
                                            <p className="text-xs text-green-700 dark:text-green-300 font-medium">
                                                {selectedEmails.length} of {categoryEmails.length} recipient{selectedEmails.length !== 1 ? 's' : ''} selected
                                            </p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </Modal>


        </div>
    );
}
