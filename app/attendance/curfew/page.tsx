'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { getAttendanceRecords, syncAttendance, type AttendanceRecord, type GetAttendanceRecordsParams } from '@/lib/api/attendance';
import { SortableHeader, SortOrder } from '@/components/SortableHeader';
import { getMe } from '@/lib/api/employees';
import { getAllBeds } from '@/lib/api/rooms';
import { getShelters, getShelterById, getCurrentShelter, type Shelter } from '@/lib/api/shelters';
import { getShelterLogo } from '@/lib/api/logos';
import { setupPDFHeader, addPDFFooter } from '@/lib/utils/pdfHelpers';
import Pagination from '@/components/Pagination';
import Link from 'next/link';
import toast from 'react-hot-toast';
import moment from 'moment';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { formatFullDateTimeInTimezone, formatFilenameTimestamp, formatDateInTimezone, getTodayInTimezone, parseArriveTimeInTimezone } from '@/lib/utils/timezone';
import CompanyDropdown from '@/components/CompanyDropdown';
import { type Company } from '@/lib/api/companies';

export default function MealsPage() {
    const { user } = useAuth();
    const timezone = useTimezone();
    const [records, setRecords] = useState<AttendanceRecord[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isExportingPDF, setIsExportingPDF] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [totalRecords, setTotalRecords] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(15);
    const isInitialMount = useRef(true);
    // fetchTimerRef removed — auto-sync disabled
    // isAutoSyncingRef removed — auto-sync disabled

    // Helper function to convert MM-DD-YYYY to YYYY-MM-DD for API
    const convertDateForAPI = (dateStr: string): string => {
        if (!dateStr) return '';
        // If already in YYYY-MM-DD format, return as is
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
            return dateStr;
        }
        // Convert MM-DD-YYYY to YYYY-MM-DD
        const parsed = moment(dateStr, 'MM-DD-YYYY');
        if (parsed.isValid()) {
            return parsed.format('YYYY-MM-DD');
        }
        return dateStr;
    };

    // Helper function to extract numeric part from room/bed number for sorting
    const extractNumericPart = (str: string): number => {
        if (!str || str === '-') return 0;
        const match = str.match(/\d+/);
        return match ? parseInt(match[0], 10) : 0;
    };

    // Helper function to sort bed numbers (handles formats like "101-A", "752-101-A")
    const sortBedNumbers = (a: string, b: string): number => {
        if (!a || a === '-') return 1;
        if (!b || b === '-') return -1;

        // Extract room number part if bed number includes it (e.g., "752-101-A")
        const aParts = a.split('-');
        const bParts = b.split('-');

        // Compare numeric parts first
        for (let i = 0; i < Math.max(aParts.length, bParts.length); i++) {
            const aPart = aParts[i] || '';
            const bPart = bParts[i] || '';

            const aNum = extractNumericPart(aPart);
            const bNum = extractNumericPart(bPart);

            if (aNum !== bNum) {
                return aNum - bNum;
            }

            // If numeric parts are equal, compare alphabetically
            if (aPart !== bPart) {
                return aPart.localeCompare(bPart);
            }
        }

        return 0;
    };

    // Sort records by room number, then bed number
    const sortRecords = (recordsToSort: AttendanceRecord[], direction: 'asc' | 'desc' = 'asc'): AttendanceRecord[] => {
        return [...recordsToSort].sort((a, b) => {
            // Sort by room number
            const aRoomNum = extractNumericPart(a.assignedRoomNumber || '');
            const bRoomNum = extractNumericPart(b.assignedRoomNumber || '');

            if (aRoomNum !== bRoomNum) {
                return direction === 'asc' ? aRoomNum - bRoomNum : bRoomNum - aRoomNum;
            }

            // If room numbers are equal, sort alphabetically by room number string
            const aRoomStr = a.assignedRoomNumber || '';
            const bRoomStr = b.assignedRoomNumber || '';
            const roomCompare = direction === 'asc'
                ? aRoomStr.localeCompare(bRoomStr)
                : bRoomStr.localeCompare(aRoomStr);
            if (roomCompare !== 0) {
                return roomCompare;
            }

            // If room numbers are equal, sort by bed number
            return sortBedNumbers(a.assignedBedNumber || '', b.assignedBedNumber || '');
        });
    };

    // Filter states
    const [filters, setFilters] = useState<GetAttendanceRecordsParams>({
        startdate: undefined,
        enddate: undefined,
        enrollId: undefined,
        staffNumber: '',
        staffName: '',
        series: '',
        pageNum: 1,
        limit: 15,
        queryPic: 0,
        departmentName: '',
        machineFor: '',
        machineType: '',
        checkIn: undefined,
        bedNumber: '',
        roomNumber: '',
        event: '4,5',
        phone: '',
    });

    // State for rooms dropdown
    const [rooms, setRooms] = useState<string[]>([]);
    const [isLoadingRooms, setIsLoadingRooms] = useState(false);

    // State for company filter
    const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);

    // Control when export is allowed (after a successful search with results)
    const [canExport, setCanExport] = useState(false);
    // Track if user has clicked Search at least once
    const [hasSearched, setHasSearched] = useState(false);

    // State for shelter and bed filters
    const [shelters, setShelters] = useState<Shelter[]>([]);
    const [selectedShelterId, setSelectedShelterId] = useState<string>(() => {
        if (typeof window === 'undefined') return '';
        try {
            const stored = localStorage.getItem('user');
            if (stored) {
                const parsed = JSON.parse(stored);
                if ((parsed.role === 'shelter' || parsed.role === 'employee' || parsed.role === 'company') && parsed.shelterId) {
                    return parsed.shelterId;
                }
            }
        } catch { /* ignore */ }
        return '';
    });
    const [selectedShelterLogo, setSelectedShelterLogo] = useState<string | null>(null);
    const [selectedShelterDetails, setSelectedShelterDetails] = useState<Shelter | null>(null);

    // Fetch shelters on mount
    useEffect(() => {
        const fetchShelters = async () => {
            try {
                const response = await getShelters({ noPagination: true });
                if (response.error) {
                    console.error('Failed to fetch facilities:', response.error);
                } else if (response.data?.data) {
                    const raw = response.data.data as any;
                    const sheltersData: Shelter[] = (Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [])
                        .map((s: any) => ({ ...s, _id: s._id || s.id })) as Shelter[];
                    // Deduplicate by resolved _id
                    const uniqueShelters = Array.from(new Map(sheltersData.map(s => [s._id, s])).values());

                    if ((user?.role === 'shelter' || user?.role === 'employee' || user?.role === 'company') && user?.shelterId) {
                        const userShelterId = typeof user.shelterId === 'string' ? user.shelterId : (user.shelterId as any)?._id || (user.shelterId as any)?.id;
                        const userShelter = uniqueShelters.find(
                            (shelter) => shelter._id === userShelterId || (shelter as any).id === userShelterId
                        );

                        if (userShelter) {
                            setShelters([userShelter]);
                            setSelectedShelterId(userShelter._id);
                            // Fetch logo for shelter/employee user
                            const fetchShelterLogo = async () => {
                                try {
                                    const logoResponse = await getShelterLogo(user.shelterId);
                                    if (logoResponse.data) {
                                        const logoUrl = logoResponse.data.logo || logoResponse.data.file || null;
                                        setSelectedShelterLogo(logoUrl);
                                    }
                                } catch (error) {
                                    console.error('Error fetching shelter logo:', error);
                                }
                            };
                            fetchShelterLogo();
                        } else {
                            // Fallback: try to match by shelterName stored in user context
                            const shelterByName = user.shelterName
                                ? uniqueShelters.find(
                                    (shelter) => shelter.name?.toLowerCase() === user.shelterName?.toLowerCase()
                                )
                                : undefined;

                            if (shelterByName) {
                                setShelters([shelterByName]);
                                setSelectedShelterId(shelterByName._id);
                            } else {
                                setShelters(uniqueShelters);
                            }
                        }
                    } else {
                        // Admin or other roles see all shelters
                        setShelters(uniqueShelters);
                    }
                }
            } catch (error) {
                console.error('Error fetching facilities:', error);
            }
        };

        fetchShelters();
    }, [user?.role, user?.name, user?.shelterId]);

    // Fetch rooms and logo when shelter is selected
    useEffect(() => {
        const fetchRooms = async () => {
            // Admin must have a shelter selected; non-admin uses JWT shelter (no param needed)
            const isAdmin = user?.role === 'admin';
            if (isAdmin && !selectedShelterId) {
                setRooms([]);
                setSelectedShelterLogo(null);
                return;
            }

            setIsLoadingRooms(true);
            try {
                const response = await getAllBeds(isAdmin ? selectedShelterId : undefined);
                if (response.error) {
                    console.error('Failed to fetch rooms:', response.error);
                } else if (response.data) {
                    // Extract unique room numbers
                    const roomNumbers: string[] = [];
                    response.data.bedrooms.forEach((bedroom) => {
                        if (bedroom.roomNumber && !roomNumbers.includes(bedroom.roomNumber)) {
                            roomNumbers.push(bedroom.roomNumber);
                        }
                    });
                    // Sort room numbers
                    roomNumbers.sort();
                    setRooms(roomNumbers);
                }
            } catch (error) {
                console.error('Error fetching rooms:', error);
            } finally {
                setIsLoadingRooms(false);
            }
        };

        const fetchShelterLogo = async () => {
            if (!selectedShelterId) {
                setSelectedShelterLogo(null);
                return;
            }

            try {
                const logoResponse = await getShelterLogo(selectedShelterId);
                if (logoResponse.data) {
                    // Use logo URL if available, otherwise use base64 file
                    const logoUrl = logoResponse.data.logo || logoResponse.data.file || null;
                    setSelectedShelterLogo(logoUrl);
                } else {
                    setSelectedShelterLogo(null);
                }
            } catch (error) {
                console.error('Error fetching shelter logo:', error);
                setSelectedShelterLogo(null);
            }
        };

        fetchRooms();
        // Only fetch logo for admin users (shelter/employee/company users already have their logo)
        if (user?.role === 'admin') {
            fetchShelterLogo();
        } else if (user?.role === 'shelter' || user?.role === 'employee' || user?.role === 'company') {
            fetchShelterLogo();
        }
    }, [selectedShelterId, user?.role]);

    // Fetch full shelter details when admin selects a shelter (for PDF header center)
    useEffect(() => {
        if (!selectedShelterId || !(user?.role === 'admin' || user?.role === 'company' || user?.role === 'staff')) {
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

    // Auto-sync on mount REMOVED — sync is manual only
    useEffect(() => {
        if (user?.role === 'shelter' || user?.role === 'employee') {
            const timer = setTimeout(() => {
                fetchRecords();
                isInitialMount.current = false;
            }, 200);
            return () => clearTimeout(timer);
        } else {
            fetchRecords();
            isInitialMount.current = false;
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // When company user switches facility from the header dropdown, update selectedShelterId and re-fetch
    useEffect(() => {
        if (user?.role !== 'company') return;
        const newShelterId = user?.shelterId || '';
        setSelectedShelterId(newShelterId);
        fetchRecords({ shelterIdOverride: newShelterId });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.shelterId]);

    // Visibility/focus auto-sync REMOVED — tab switching no longer triggers sync

    // Fetch records when page, page size, or selected shelter changes (but not on initial mount)
    useEffect(() => {
        if (!isInitialMount.current) {
            fetchRecords();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentPage, pageSize, selectedShelterId]);

    // Fetch records whenever filters change (auto-search on select/change)
    // Filter useEffect removed — use Search button instead

    const fetchRecords = async (overrides?: { sortBy?: string; sortOrder?: 'ASC' | 'DESC'; filtersOverride?: GetAttendanceRecordsParams; shelterIdOverride?: string }) => {
        setIsLoading(true);
        setError(null);
        const effectiveFilters = overrides?.filtersOverride ?? filters;
        const effectiveShelterId = overrides?.shelterIdOverride !== undefined ? overrides.shelterIdOverride : selectedShelterId;

        try {
            // Validate dates before making API call
            if (effectiveFilters.startdate && effectiveFilters.enddate) {
                const startDate = moment(effectiveFilters.startdate, 'MM-DD-YYYY');
                const endDate = moment(effectiveFilters.enddate, 'MM-DD-YYYY');

                if (!startDate.isValid() || !endDate.isValid()) {
                    const errorMsg = 'Please enter valid dates in MM-DD-YYYY format';
                    toast.error(errorMsg);
                    setError(errorMsg);
                    setIsLoading(false);
                    return;
                }

                if (endDate.isBefore(startDate)) {
                    const errorMsg = 'End date must be after start date';
                    toast.error(errorMsg);
                    setError(errorMsg);
                    setIsLoading(false);
                    return;
                }
            }

            // Convert dates from MM-DD-YYYY to YYYY-MM-DD for API
            const params: any = {
                ...effectiveFilters,
                startdate: effectiveFilters.startdate ? convertDateForAPI(effectiveFilters.startdate) : undefined,
                enddate: effectiveFilters.enddate ? convertDateForAPI(effectiveFilters.enddate) : undefined,
                pageNum: currentPage,
                limit: pageSize,
                shelterId: effectiveShelterId || undefined,
                sortBy: overrides?.sortBy ?? sortBy,
                sortOrder: overrides?.sortOrder ?? sortOrder,
            };

            console.log('[Attendance Page] Fetching records with params:', params);

            const response = await getAttendanceRecords(params);

            if (response.error) {
                // Check if it's a date validation error
                if (response.error.includes('End date must be after start date') ||
                    response.error.includes('end date') ||
                    response.error.includes('start date')) {
                    // Reset to default valid date range
                    const today = new Date();

                    setFilters(prev => ({
                        ...prev,
                        startdate: moment(today).format('MM-DD-YYYY'),
                        enddate: moment(today).format('MM-DD-YYYY'),
                    }));

                    const errorMsg = 'Date range was invalid. Reset to current date.';
                    toast.error(errorMsg);
                    setError(errorMsg);
                    // Retry with corrected dates
                    setTimeout(() => {
                        fetchRecords();
                    }, 100);
                    return;
                }

                toast.error(response.error);
                setError(response.error);
                setRecords([]);
                setTotalRecords(0);
            } else if (response.data) {
                const recordsData = response.data.data.rows || [];
                console.log('Records data:', recordsData);
                // Debug: Log first record to check bed assignment data
                if (recordsData.length > 0) {
                    console.log('First attendance record:', recordsData[0]);
                    console.log('Bed assignment data:', {
                        assignedRoomNumber: recordsData[0].assignedRoomNumber,
                        assignedBedNumber: recordsData[0].assignedBedNumber
                    });
                }
                setRecords(recordsData);
                setTotalRecords(response.data.data.total || 0);
                setError(null); // Clear any previous errors

                // Enable export only if we have records
                setCanExport(recordsData.length > 0);
            }
        } catch (err: any) {
            const errorMessage = err?.message || err?.response?.data?.error || err?.response?.data?.message || 'Failed to fetch attendance records';

            // Check if it's a timeout error - don't show it
            const isTimeoutError = errorMessage.toLowerCase().includes('timeout') ||
                errorMessage.toLowerCase().includes('time out') ||
                err?.code === 'ETIMEDOUT' ||
                err?.code === 'ECONNABORTED' ||
                err?.response?.status === 408;

            if (isTimeoutError) {
                console.log('[Attendance Page] Timeout error suppressed in fetchRecords');
                setIsLoading(false);
                return;
            }

            // Check if it's a date validation error
            if (errorMessage.includes('End date must be after start date') ||
                errorMessage.includes('end date') ||
                errorMessage.includes('start date')) {
                // Reset to default valid date range
                const today = new Date();

                setFilters(prev => ({
                    ...prev,
                    startdate: moment(today).format('MM-DD-YYYY'),
                    enddate: moment(today).format('MM-DD-YYYY'),
                }));

                const errorMsg = 'Date range was invalid. Reset to current date.';
                toast.error(errorMsg);
                setError(errorMsg);
                // Retry with corrected dates
                setTimeout(() => {
                    fetchRecords();
                }, 100);
                return;
            }

            toast.error(errorMessage);
            setError(errorMessage);
            setRecords([]);
            setTotalRecords(0);
        } finally {
            setIsLoading(false);
        }
    };

    // autoSyncAndScheduleFetch REMOVED — auto-sync on mount/focus/visibility is disabled.
    // Sync is now manual only (user clicks the Sync button).

    /**
     * Manual sync and fetch records (for button click)
     */
    const syncAndFetchRecords = async () => {
        setIsSyncing(true);
        setError(null);

        try {
            // Step 1: Sync attendance from live server
            console.log('[Attendance Page] Starting manual sync...');
            const syncResponse = await syncAttendance();

            if (syncResponse.error) {
                // Check if it's a timeout or rate limiting error - don't show it
                const isTimeoutError = syncResponse.error.toLowerCase().includes('timeout') ||
                    syncResponse.error.toLowerCase().includes('time out') ||
                    syncResponse.error.toLowerCase().includes('etimedout') ||
                    syncResponse.error.toLowerCase().includes('network error');

                const isRateLimitError = syncResponse.error.toLowerCase().includes('rate limit') ||
                    syncResponse.error.toLowerCase().includes('rate limiting') ||
                    syncResponse.error.toLowerCase().includes('too many requests');

                if (!isTimeoutError && !isRateLimitError) {
                    toast.error(syncResponse.error);
                    setError(syncResponse.error);
                } else {
                    console.log('[Attendance Page] Error suppressed (timeout or rate limit)');
                }
                setIsSyncing(false);
                return;
            }

            toast.success('Attendance synced successfully!');
            console.log('[Attendance Page] Sync successful, fetching records...');

            // Fetch immediately after sync
            await fetchRecords();
        } catch (err: any) {
            console.error('[Attendance Page] Sync error:', err);

            // Check if it's a timeout or rate limiting error - don't show it
            const errorMessage = err?.response?.data?.error || err?.response?.data?.message || err?.message || '';
            const isTimeoutError = errorMessage.toLowerCase().includes('timeout') ||
                errorMessage.toLowerCase().includes('time out') ||
                err?.code === 'ETIMEDOUT' ||
                err?.code === 'ECONNABORTED' ||
                err?.response?.status === 408;

            const isRateLimitError = errorMessage.toLowerCase().includes('rate limit') ||
                errorMessage.toLowerCase().includes('rate limiting') ||
                errorMessage.toLowerCase().includes('too many requests') ||
                err?.response?.status === 429;

            if (!isTimeoutError && !isRateLimitError) {
                const errorMsg = errorMessage || 'Failed to sync attendance data';
                toast.error(errorMsg);
                setError(errorMsg);
            } else {
                console.log('[Attendance Page] Error suppressed (timeout or rate limit)');
            }
        } finally {
            setIsSyncing(false);
        }
    };

    const handleFilterChange = (key: keyof GetAttendanceRecordsParams, value: any) => {
        setFilters((prev) => {
            let updated: GetAttendanceRecordsParams;
            // Format dates to MM-DD-YYYY format for display
            if (key === 'startdate' || key === 'enddate') {
                if (value === '' || !value) {
                    updated = { ...prev, [key]: undefined };
                } else {
                    const date = moment(value);
                    updated = date.isValid()
                        ? { ...prev, [key]: date.format('MM-DD-YYYY') }
                        : { ...prev, [key]: value };
                }
            } else {
                updated = { ...prev, [key]: value === '' ? undefined : value };
            }
            return updated;
        });
        setCurrentPage(1);
        setHasSearched(true);
        setCanExport(false);
    };

    const handleApplyFilters = () => {
        setCurrentPage(1);
        setHasSearched(true);
        setCanExport(false);
        fetchRecords();
    };

    const [sortBy, setSortBy] = useState<string>('arriveTime');
    const [sortOrder, setSortOrder] = useState<SortOrder>('DESC');

    const handleSort = (field: string, order: SortOrder) => {
        setSortBy(field);
        setSortOrder(order);
        setCurrentPage(1);
        fetchRecords({ sortBy: field, sortOrder: order });
    };

    const handleSearch = () => {
        setCurrentPage(1);
        fetchRecords();
    };

    const handleResetFilters = () => {
        const defaultFilters: GetAttendanceRecordsParams = {
            startdate: undefined,
            enddate: undefined,
            enrollId: undefined,
            staffNumber: '',
            staffName: '',
            series: '',
            pageNum: 1,
            limit: 15,
            queryPic: 0,
            departmentName: '',
            machineFor: '',
            machineType: '',
            checkIn: undefined,
            bedNumber: '',
            roomNumber: '',
            event: '4,5',
            phone: '',
        };
        setFilters(defaultFilters);
        setCurrentPage(1);
        const resetShelterId = (user?.role !== 'shelter' && user?.role !== 'employee') ? '' : selectedShelterId;
        if (user?.role !== 'shelter' && user?.role !== 'employee') {
            setSelectedShelterId('');
            setRooms([]);
        }
        setCanExport(false);
        setHasSearched(false);
        fetchRecords({ filtersOverride: defaultFilters, shelterIdOverride: resetShelterId });
    };

    const getTypeLabel = (type: number) => {
        switch (type) {
            case 0:
                return 'Equipment';
            case 1:
                return 'Geographic';
            case 2:
                return 'Supplementary';
            case 3:
                return 'Field';
            default:
                return 'Unknown';
        }
    };

    const getModeLabel = (mode: number) => {
        switch (mode) {
            case 0:
                return 'Fingerprint';
            case 1:
                return 'Card';
            case 2:
                return 'Password';
            default:
                return `Mode ${mode}`;
        }
    };

    const getModeDisplayLabel = (mode: number | null | undefined) => {
        // Check for null or undefined first
        if (mode === null || mode === undefined || !mode) {
            return 'Manual';
        }

        switch (mode) {
            case 1:
                return 'Fingerprint';
            case 8:
                return 'Face';
            default:
                return '-';
        }
    };

    const getEventLabel = (event: number) => {
        switch (event) {
            case 1:
                return 'On Duty';
            case 2:
                return 'Off Duty';
            case 3:
                return 'Overtime';
            case 4:
                return 'End';
            default:
                return `Event ${event}`;
        }
    };

    const getInOutLabel = (inout: number) => {
        return inout === 0 ? 'Host' : 'Slave';
    };

    // Helper function to format date as MM-DD-YYYY for display
    const formatDate = (date: Date | string): string => {
        if (typeof date === 'string') {
            // If already in MM-DD-YYYY format, return as is
            if (/^\d{2}-\d{2}-\d{4}$/.test(date)) {
                return date;
            }
            // Try to parse and format to MM-DD-YYYY
            const parsed = moment(date);
            if (parsed.isValid()) {
                return parsed.format('MM-DD-YYYY');
            }
            return '';
        }
        // If Date object, format it to MM-DD-YYYY
        return moment(date).format('MM-DD-YYYY');
    };

    const parseArriveTime = (arriveTimeStr: string | undefined, arriveTime: string | undefined) =>
        parseArriveTimeInTimezone(arriveTimeStr, arriveTime, timezone);

    // Calculate filtered records count for admin (excluding manual punch)
    const filteredRecords = user?.role === 'admin'
        ? records.filter((record) => record.mode !== null && record.mode !== undefined && record.mode !== 0)
        : records;
    const displayTotalRecords = user?.role === 'admin' ? filteredRecords.length : totalRecords;
    const totalPages = Math.ceil(displayTotalRecords / pageSize);

    const handleExportPDF = async () => {
        try {
            setIsExportingPDF(true);
            toast.loading('Generating PDF...', { id: 'pdf-export' });

            // Validate dates before making API call
            if (filters.startdate && filters.enddate) {
                const startDate = moment(filters.startdate, 'MM-DD-YYYY');
                const endDate = moment(filters.enddate, 'MM-DD-YYYY');

                if (!startDate.isValid() || !endDate.isValid()) {
                    toast.error('Please enter valid dates in MM-DD-YYYY format', { id: 'pdf-export' });
                    setIsLoading(false);
                    return;
                }

                if (endDate.isBefore(startDate)) {
                    toast.error('End date must be after start date', { id: 'pdf-export' });
                    setIsLoading(false);
                    return;
                }
            }

            // Fetch all records without pagination for PDF
            const params: any = {
                ...filters,
                startdate: filters.startdate ? convertDateForAPI(filters.startdate) : undefined,
                enddate: filters.enddate ? convertDateForAPI(filters.enddate) : undefined,
                pageNum: 1,
                limit: 10000, // Large limit to get all records
                shelterId: selectedShelterId || undefined,
                meals: true, // Add 'meals' query parameter for meals page PDF export
                sortBy,
                sortOrder,
            };

            const response = await getAttendanceRecords(params);

            if (response.error) {
                toast.error(response.error, { id: 'pdf-export' });
                setIsLoading(false);
                return;
            }

            let allRecords = response.data?.data?.rows || [];

            if (allRecords.length === 0) {
                toast.error('No records to export', { id: 'pdf-export' });
                setIsLoading(false);
                return;
            }

            // Filter out manual punch records for admin users
            if (user?.role === 'admin') {
                allRecords = allRecords.filter((record) => {
                    // Exclude records where mode is null/undefined/0 (Manual)
                    return record.mode !== null && record.mode !== undefined && record.mode !== 0;
                });
            }

            // Sort records by room number, then bed number

            // Get shelter name - show actual shelter name if selected
            // If admin generated without selecting shelter, show "Admin" instead of "All Shelters"
            const selectedShelter = selectedShelterId
                ? shelters.find(s => s._id === selectedShelterId)
                : null;
            const shelterName = selectedShelter?.name || (user?.role === 'admin' ? 'Admin' : 'All Facilities');

            // Create PDF in portrait mode
            const doc = new jsPDF('portrait', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();

            // Get user name from context
            const generatedByName = user?.name || 'Admin';

            // Format dates for display (MM/DD/YYYY)
            const formatDateForDisplay = (dateStr: string | undefined): string => {
                if (!dateStr) return 'N/A';
                const date = moment(dateStr, 'MM-DD-YYYY');
                if (date.isValid()) {
                    return date.format('MM/DD/YYYY');
                }
                return dateStr;
            };

            const startDateFormatted = formatDateForDisplay(filters.startdate);
            const endDateFormatted = formatDateForDisplay(filters.enddate);

            // For employee/staff: fetch employee profile for shelter and organisation logos + name
            let employeeShelterLogo: string | null = null;
            let employeeOrganisationLogo: string | null = null;
            let employeeOrganisationName: string | null = null;
            if (user?.role === 'employee' || user?.role === 'staff') {
                try {
                    const employeeProfileResponse = await getMe();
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

            // For admin: fetch logos and organisation name when shelter is selected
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

            const { yPos: headerYPos, currentShelter } = await setupPDFHeader({
                doc,
                user,
                reportTitle: 'Curfew Report',
                pageWidth,
                pageHeight,
                headerY: 20,
                hideAdminLogo: true,
                useShelterLogoOnLeft: user?.role === 'shelter' || user?.role === 'employee' || user?.role === 'staff',
                customLeftLogo: adminOrganisationLogo || employeeOrganisationLogo || shelterUserLogo || null,
                customRightLogo: adminShelterLogo || employeeShelterLogo || shelterUserLogo || adminOrganisationLogo || null,
                customOrganisationName: adminOrganisationName || employeeOrganisationName || shelterOrganisationName || null,
                selectedShelterId: selectedShelterId || undefined,
                customShelter: selectedShelterDetails || shelterUserDetails || undefined,
            });

            // Get organization name for footer
            const organizationName = user?.role === 'admin'
                ? 'Ezattain'
                : (currentShelter?.name || selectedShelter?.name || 'Ezattain');

            // Report details section - small text, real-PDF style (same as attendance)
            const rightMargin = 10;
            let yPos = headerYPos;
            doc.setFontSize(8);
            doc.setFont('helvetica', 'normal');

            const reportTypeText = `Report type: Curfew Report`;
            doc.text(reportTypeText, pageWidth - rightMargin - doc.getTextWidth(reportTypeText), yPos);
            yPos += 5;

            const hasDateRange = filters.startdate && filters.enddate && startDateFormatted !== 'N/A' && endDateFormatted !== 'N/A';
            if (hasDateRange) {
                const dateRangeText = `Date Range: ${startDateFormatted} - ${endDateFormatted}`;
                doc.text(dateRangeText, pageWidth - rightMargin - doc.getTextWidth(dateRangeText), yPos);
                yPos += 5;
            }

            const totalRecordsText = `Total Records: ${allRecords.length}`;
            doc.text(totalRecordsText, pageWidth - rightMargin - doc.getTextWidth(totalRecordsText), yPos);
            yPos += 5;

            const generatedText = `Generated: ${formatFullDateTimeInTimezone(new Date(), timezone)}`;
            doc.text(generatedText, pageWidth - rightMargin - doc.getTextWidth(generatedText), yPos);
            yPos += 5;

            const generatedByText = `Generated by: ${generatedByName}`;
            doc.text(generatedByText, pageWidth - rightMargin - doc.getTextWidth(generatedByText), yPos);
            yPos += 8;

            // Prepare table data - matching the mock-up format
            const tableData = allRecords.map((record, index) => {
                const machineType = record.machineType || '';
                const dateTime = parseArriveTime(record.arriveTimeStr, record.arriveTime);

                const normalizedMachineType = machineType === 'check in' ? 'arrival' :
                    machineType === 'check out' ? 'departure' : machineType;

                const isArrival = normalizedMachineType === 'arrival' || machineType === 'check in';
                const isDeparture = normalizedMachineType === 'departure' || machineType === 'check out';

                // Format dates as MM/DD/YYYY for display
                const formattedDate = dateTime.date && dateTime.date !== '-'
                    ? moment(dateTime.date).format('MM/DD/YYYY')
                    : '-';
                const formattedTime = dateTime.time && dateTime.time !== '-'
                    ? dateTime.time
                    : '-';

                const arriveDate = isArrival ? formattedDate : '-';
                const arriveTime = isArrival ? formattedTime : '-';
                const departureDate = isDeparture ? formattedDate : '-';
                const departureTime = isDeparture ? formattedTime : '-';

                // Client Name (just the name, not with number)
                const clientName = record.staffName || record.staffNumber || '-';

                // Mode display
                const modeDisplay = getModeDisplayLabel(record.mode);

                const baseRow = [
                    index + 1, // Srno
                    record.assignedRoomNumber || '-', // Room number
                    record.assignedBedNumber || '-', // Bed number
                    clientName, // Client Name
                ];

                // Add shelter name for admin users
                // const isAdmin = user?.role === 'admin';
                // if (isAdmin) {
                //     baseRow.push(record.shelterName || '-'); // Shelter
                // }

                baseRow.push(
                    arriveDate, // Arr Date
                    arriveTime, // Arr time
                    departureDate, // Dep Date
                    departureTime, // Dep time
                    modeDisplay, // mode
                );

                return baseRow;
            });

            // Max table width (same as attendance), centered on page
            const isAdmin = user?.role === 'admin';
            const pageMargin = 10;
            const maxTableWidth = pageWidth - pageMargin * 2;
            const rawWidthsAdmin = [15, 22, 22, 35, 18, 22, 18, 25, 25];
            const rawWidthsNonAdmin = [15, 22, 22, 35, 18, 22, 18, 25, 25];
            const rawSum = isAdmin ? rawWidthsAdmin.reduce((a, b) => a + b, 0) : rawWidthsNonAdmin.reduce((a, b) => a + b, 0);
            const scale = maxTableWidth / rawSum;
            const colWidths = isAdmin
                ? rawWidthsAdmin.map((w) => Math.round(w * scale * 10) / 10)
                : rawWidthsNonAdmin.map((w) => Math.round(w * scale * 10) / 10);
            const equalMargin = pageMargin;
            const tableFontSize = 7;

            const headers = isAdmin
                ? [['Sr. No.', 'Room No.', 'Bed No.', 'Client Name', 'Arrival Date', 'Arrival Time', 'Departure Date', 'Departure Time', 'Mode']]
                : [['Sr. No.', 'Room No.', 'Bed No.', 'Client Name', 'Arrival Date', 'Arrival Time', 'Departure Date', 'Departure Time', 'Mode']];

            const columnStylesAdmin: Record<number, { cellWidth: number; halign: 'left' | 'center' }> = {};
            const columnStylesNonAdmin: Record<number, { cellWidth: number; halign: 'left' | 'center' }> = {};
            colWidths.forEach((w, i) => {
                const style = { cellWidth: w, halign: (i === 3 || (isAdmin && i === 4) ? 'left' : 'center') as 'left' | 'center' };
                if (isAdmin) columnStylesAdmin[i] = style;
                else columnStylesNonAdmin[i] = style;
            });

            autoTable(doc, {
                startY: yPos,
                head: headers,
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
                columnStyles: isAdmin ? columnStylesAdmin : columnStylesNonAdmin,
            });

            addPDFFooter(doc, {
                organizationName,
                reportType: 'Curfew Report',
                format: 'column',
            });

            // Generate filename with date range
            const filename = `attendance-report-${filters.startdate || 'all'}-to-${filters.enddate || 'all'}-${formatFilenameTimestamp(new Date(), timezone)}.pdf`;

            // Save PDF
            doc.save(filename);

            toast.success(`PDF exported successfully! (${allRecords.length} records)`, { id: 'pdf-export' });
        } catch (err: any) {
            console.error('PDF export error:', err);
            toast.error('Failed to export PDF: ' + (err?.message || 'Unknown error'), { id: 'pdf-export' });
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div>
            <div className="mb-6 flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Curfew Violations</h1>
                    <p className="text-gray-600 dark:text-gray-400">View and filter client attendance records</p>
                </div>
                <button
                    onClick={handleExportPDF}
                    disabled={isExportingPDF || !canExport || (user?.role === 'admin' && !selectedShelterId)}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title={user?.role === 'admin' && !selectedShelterId ? 'Please select a facility first' : 'Export Curfew Report as PDF'}
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    {isExportingPDF ? 'Generating…' : 'Generate Report'}
                </button>
            </div>

            {error && (
                <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
                    <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
                </div>
            )}

            {/* Filters Section */}
            <div className="mb-6">
                <div className="flex flex-wrap items-end gap-3">
                    {/* Company filter — admin only */}
                    {user?.role === 'admin' && (
                        <div className="min-w-[200px] flex-1">
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Company
                            </label>
                            <CompanyDropdown
                                value={selectedCompany?.id}
                                onChange={(company) => {
                                    setSelectedCompany(company);
                                    setSelectedShelterId('');
                                    setRooms([]);
                                }}
                                placeholder="All Companies"
                            />
                        </div>
                    )}

                    {/* Facility filter — admin only */}
                    {user?.role === 'admin' && (
                        <div className="min-w-[200px] flex-1">
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Facility
                            </label>
                            <select
                                value={selectedShelterId}
                                onChange={(e) => {
                                    setSelectedShelterId(e.target.value);
                                    setRooms([]);
                                }}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm cursor-pointer"
                            >
                                <option value="">All Facilities</option>
                                {shelters
                                    .filter((s) => !selectedCompany || s.organisationId === selectedCompany.id)
                                    .map((shelter, i) => (
                                        <option key={shelter._id || i} value={shelter._id}>
                                            {shelter.name}
                                        </option>
                                    ))}
                            </select>
                        </div>
                    )}

                    {/* Room Number */}
                    <div className="min-w-[200px] flex-1">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Room Number
                        </label>
                        <select
                            value={filters.roomNumber || ''}
                            onChange={(e) => handleFilterChange('roomNumber', e.target.value)}
                            disabled={isLoadingRooms || (user?.role === 'admin' && !selectedShelterId)}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50 disabled:cursor-not-allowed text-sm cursor-pointer"
                        >
                            <option value="">All Rooms</option>
                            {rooms.map((roomNumber) => (
                                <option key={roomNumber} value={roomNumber}>
                                    {roomNumber}
                                </option>
                            ))}
                        </select>
                    </div>

                    {/* Bed Number */}
                    <div className="min-w-[200px] flex-1">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Bed Number
                        </label>
                        <input
                            type="text"
                            placeholder="Bed No."
                            value={filters.bedNumber || ''}
                            onChange={(e) => handleFilterChange('bedNumber', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm"
                        />
                    </div>

                    {/* Device Type */}
                    <div className="min-w-[200px] flex-1">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Device Type
                        </label>
                        <select
                            value={filters.machineType || ''}
                            onChange={(e) => handleFilterChange('machineType', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm cursor-pointer"
                        >
                            <option value="">All Types</option>
                            <option value="arrival">Arrival</option>
                            <option value="departure">Departure</option>
                        </select>
                    </div>

                    {/* Client ID */}
                    <div className="min-w-[200px] flex-1">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Client ID
                        </label>
                        <input
                            type="text"
                            placeholder="Client ID"
                            value={filters.enrollId || ''}
                            onChange={(e) => {
                                const val = e.target.value.replace(/\D/g, '');
                                handleFilterChange('enrollId', val ? parseInt(val) : undefined);
                            }}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm"
                        />
                    </div>

                    {/* CARES ID */}
                    <div className="min-w-[200px] flex-1">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            CARES ID
                        </label>
                        <input
                            type="text"
                            placeholder="CARES ID"
                            value={filters.staffNumber || ''}
                            onChange={(e) => handleFilterChange('staffNumber', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm"
                        />
                    </div>

                    {/* Client Name */}
                    <div className="min-w-[200px] flex-1">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Client Name
                        </label>
                        <input
                            type="text"
                            placeholder="Client Name"
                            value={filters.staffName || ''}
                            onChange={(e) => handleFilterChange('staffName', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm"
                        />
                    </div>

                    {/* Mobile Number */}
                    <div className="min-w-[200px] flex-1">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Mobile Number
                        </label>
                        <input
                            type="text"
                            placeholder="Mobile Number"
                            value={filters.phone || ''}
                            onChange={(e) => handleFilterChange('phone', e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm"
                        />
                    </div>

                    {/* Start Date */}
                    <div className="min-w-[200px] flex-1">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Start Date
                        </label>
                        <DatePicker
                            selected={filters.startdate ? moment(filters.startdate, 'MM-DD-YYYY').toDate() : null}
                            onChange={(date: Date | null) => {
                                if (date) {
                                    const formattedDate = moment(date).format('MM-DD-YYYY');
                                    handleFilterChange('startdate', formattedDate);
                                } else {
                                    handleFilterChange('startdate', '');
                                }
                            }}
                            selectsStart
                            startDate={filters.startdate ? moment(filters.startdate, 'MM-DD-YYYY').toDate() : undefined}
                            endDate={filters.enddate ? moment(filters.enddate, 'MM-DD-YYYY').toDate() : undefined}
                            maxDate={filters.enddate ? moment(filters.enddate, 'MM-DD-YYYY').toDate() : undefined}
                            dateFormat="MM-dd-yyyy"
                            placeholderText="MM-DD-YYYY"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm"
                            wrapperClassName="w-full"
                        />
                    </div>

                    {/* End Date */}
                    <div className="min-w-[200px] flex-1">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            End Date
                        </label>
                        <DatePicker
                            selected={filters.enddate ? moment(filters.enddate, 'MM-DD-YYYY').toDate() : null}
                            onChange={(date: Date | null) => {
                                if (date) {
                                    const formattedDate = moment(date).format('MM-DD-YYYY');
                                    handleFilterChange('enddate', formattedDate);
                                } else {
                                    handleFilterChange('enddate', '');
                                }
                            }}
                            selectsEnd
                            startDate={filters.startdate ? moment(filters.startdate, 'MM-DD-YYYY').toDate() : undefined}
                            endDate={filters.enddate ? moment(filters.enddate, 'MM-DD-YYYY').toDate() : undefined}
                            minDate={filters.startdate ? moment(filters.startdate, 'MM-DD-YYYY').toDate() : undefined}
                            dateFormat="MM-dd-yyyy"
                            placeholderText="MM-DD-YYYY"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm"
                            wrapperClassName="w-full"
                        />
                    </div>


                    {/* Actions */}
                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleSearch}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff2d78] hover:bg-[#e0266a] text-white font-medium rounded-md transition-colors"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            Search
                        </button>
                        <button
                            onClick={handleResetFilters}
                            className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            Reset
                        </button>
                    </div>
                </div>
            </div>

            {/* Records Table */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Attendance Records</h2>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                                Total: {displayTotalRecords} records | Page {currentPage} of {totalPages}
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">
                                Show:
                            </label>
                            <select
                                value={pageSize}
                                onChange={(e) => {
                                    setPageSize(Number(e.target.value));
                                    setCurrentPage(1);
                                }}
                                className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            >
                                <option value={15}>15</option>
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                                <option value={100}>100</option>
                                <option value={200}>200</option>
                                <option value={250}>250</option>
                            </select>
                            <span className="text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                                per page
                            </span>
                        </div>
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
                            Loading attendance records...
                        </div>
                    ) : records.length === 0 ? (
                        <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                            No attendance records found. Try adjusting your filters.
                        </div>
                    ) : (
                        <>
                            <table className="w-full min-w-full">
                                <thead className="bg-gray-50 dark:bg-gray-900">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">S.No.</th>
                                        <SortableHeader label="Room no." field="roomNumber" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Bed no.</th>
                                        <SortableHeader label="Client Name" field="staffName" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                        {user?.role === 'admin' && (
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Facility</th>
                                        )}
                                        <SortableHeader label="Arrive Date" field="arriveTime" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Arrive Time</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Departure Date</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Departure Time</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Device Type</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Mode</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                    {filteredRecords.map((record, index) => {
                                        const machineType = record.machineType || '';
                                        const dateTime = parseArriveTime(record.arriveTimeStr, record.arriveTime);

                                        // Normalize machine type: "check in" -> "arrival", "check out" -> "departure"
                                        const normalizedMachineType = machineType === 'check in' ? 'arrival' :
                                            machineType === 'check out' ? 'departure' :
                                                machineType;

                                        // Determine if this is an arrival or departure
                                        const isArrival = normalizedMachineType === 'arrival' || machineType === 'check in';
                                        const isDeparture = normalizedMachineType === 'departure' || machineType === 'check out';

                                        // Format date and time separately for display
                                        const formattedDate = dateTime.date && dateTime.date !== '-'
                                            ? moment(dateTime.date).format('MM-DD-YYYY')
                                            : '-';
                                        const formattedTime = dateTime.time && dateTime.time !== '-'
                                            ? dateTime.time
                                            : '-';

                                        // Show date/time in appropriate columns
                                        const arriveDate = isArrival ? formattedDate : '-';
                                        const arriveTime = isArrival ? formattedTime : '-';
                                        const departureDate = isDeparture ? formattedDate : '-';
                                        const departureTime = isDeparture ? formattedTime : '-';

                                        const displayMachineType = normalizedMachineType || '-';

                                        return (
                                            <tr key={record.id} className={
                                                record.passFlag === 'onTime'
                                                    ? 'bg-green-50 dark:bg-green-900/20 hover:bg-green-100 dark:hover:bg-green-900/30'
                                                    : 'bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30'
                                            }>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {(currentPage - 1) * pageSize + index + 1}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {record.assignedRoomNumber || '-'}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {record.assignedBedNumber || '-'}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                                    {record.staffName}
                                                </td>
                                                {user?.role === 'admin' && (
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                        {record.shelterName || '-'}
                                                    </td>
                                                )}
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {arriveDate}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {arriveTime}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {departureDate}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {departureTime}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {displayMachineType}
                                                </td>
                                                {/* <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {record.machineFor || 'attendance'}
                                                </td> */}
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {getModeDisplayLabel(record.mode)}
                                                </td>
                                                {/* <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          {record.entryType || '-'}
                        </td> */}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>

                            {/* Pagination */}
                            {totalPages > 0 && (
                                <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700">
                                    <Pagination
                                        currentPage={currentPage}
                                        totalPages={totalPages}
                                        onPageChange={setCurrentPage}
                                        pageSize={pageSize}
                                        total={displayTotalRecords}
                                    />
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

