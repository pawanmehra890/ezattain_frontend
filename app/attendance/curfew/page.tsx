'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { getAttendanceRecords, syncAttendance, type AttendanceRecord, type GetAttendanceRecordsParams } from '@/lib/api/attendance';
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

export default function MealsPage() {
    const { user } = useAuth();
    const [records, setRecords] = useState<AttendanceRecord[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isExportingPDF, setIsExportingPDF] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [totalRecords, setTotalRecords] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(15);
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
    const isInitialMount = useRef(true);
    const fetchTimerRef = useRef<NodeJS.Timeout | null>(null);
    const isAutoSyncingRef = useRef(false);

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
        remark: 'Curfew',
    });

    // State for rooms dropdown
    const [rooms, setRooms] = useState<string[]>([]);
    const [isLoadingRooms, setIsLoadingRooms] = useState(false);

    // Control when export is allowed (after a successful search with results)
    const [canExport, setCanExport] = useState(false);
    // Track if user has clicked Search at least once
    const [hasSearched, setHasSearched] = useState(false);

    // State for shelter and bed filters
    const [shelters, setShelters] = useState<Shelter[]>([]);
    const [selectedShelterId, setSelectedShelterId] = useState<string>('');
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
                    const sheltersData: Shelter[] = Array.isArray(response.data.data) ? response.data.data as Shelter[] : [response.data.data as Shelter];
                    // Deduplicate by _id
                    const uniqueShelters = Array.from(new Map(sheltersData.map(s => [s._id, s])).values());

                    // If user is a shelter or employee, filter to only show their shelter and auto-select it
                    if ((user?.role === 'shelter' || user?.role === 'employee') && user?.shelterId) {
                        // Find shelter by ID from user data
                        const userShelter = uniqueShelters.find(
                            (shelter) => shelter._id === user.shelterId
                        );

                        if (userShelter) {
                            // Only show the user's shelter
                            setShelters([userShelter]);
                            // Auto-select the shelter
                            setSelectedShelterId(user.shelterId);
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
                            // Fallback: try to match by name
                            const shelterByName = uniqueShelters.find(
                                (shelter) => shelter.name.toLowerCase() === user.name.toLowerCase()
                            );

                            if (shelterByName) {
                                setShelters([shelterByName]);
                                setSelectedShelterId(shelterByName._id);
                            } else {
                                console.warn('Could not find matching shelter for user:', user.name);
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
            if (!selectedShelterId) {
                setRooms([]);
                setSelectedShelterLogo(null);
                return;
            }

            setIsLoadingRooms(true);
            try {
                const response = await getAllBeds(selectedShelterId);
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
        // Only fetch logo for admin users (shelter/employee users already have their logo)
        if (user?.role === 'admin') {
            fetchShelterLogo();
        } else if (user?.role === 'shelter' || user?.role === 'employee') {
            // For shelter/employee users, fetch their own logo
            fetchShelterLogo();
        }
    }, [selectedShelterId, user?.role]);

    // Fetch full shelter details when admin selects a shelter (for PDF header center)
    useEffect(() => {
        if (!selectedShelterId || user?.role !== 'admin') {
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

    // Auto-sync on mount/refresh
    useEffect(() => {
        autoSyncAndScheduleFetch();
        // For shelter/employee users, wait for shelter to be selected before fetching
        if (user?.role === 'shelter' || user?.role === 'employee') {
            // Wait a bit for shelter selection to complete
            const timer = setTimeout(() => {
                fetchRecords();
                isInitialMount.current = false;
            }, 200);
            return () => clearTimeout(timer);
        } else {
            // For admin/other users, fetch immediately
            fetchRecords();
            isInitialMount.current = false;
        }

        // Cleanup timer on unmount
        return () => {
            if (fetchTimerRef.current) {
                clearTimeout(fetchTimerRef.current);
                fetchTimerRef.current = null;
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Handle page visibility change (refresh detection)
    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible' && !isInitialMount.current) {
                // Page became visible (user refreshed or switched back to tab)
                autoSyncAndScheduleFetch();
            }
        };

        const handleFocus = () => {
            if (!isInitialMount.current) {
                // Window regained focus (user refreshed or switched back)
                autoSyncAndScheduleFetch();
            }
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('focus', handleFocus);

        return () => {
            document.removeEventListener('visibilitychange', handleVisibilityChange);
            window.removeEventListener('focus', handleFocus);
        };
    }, []);

    // Fetch records when page, page size, or selected shelter changes (but not on initial mount)
    useEffect(() => {
        if (!isInitialMount.current) {
            fetchRecords();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentPage, pageSize, selectedShelterId, filters.remark]);

    // Fetch records whenever filters change (auto-search on select/change)
    useEffect(() => {
        if (!isInitialMount.current) {
            fetchRecords();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [filters.startdate, filters.enddate, filters.roomNumber, filters.machineType, filters.machineFor]);

    const fetchRecords = async () => {
        setIsLoading(true);
        setError(null);

        try {
            // Validate dates before making API call
            if (filters.startdate && filters.enddate) {
                const startDate = moment(filters.startdate, 'MM-DD-YYYY');
                const endDate = moment(filters.enddate, 'MM-DD-YYYY');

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
                ...filters,
                startdate: filters.startdate ? convertDateForAPI(filters.startdate) : undefined,
                enddate: filters.enddate ? convertDateForAPI(filters.enddate) : undefined,
                pageNum: currentPage,
                limit: pageSize,
                shelterId: selectedShelterId || undefined,
                meals: true, // Add 'meals' query parameter for meals page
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

    /**
     * Auto-sync and schedule fetch after 2 minutes
     */
    const autoSyncAndScheduleFetch = async () => {
        // Clear any existing timer
        if (fetchTimerRef.current) {
            clearTimeout(fetchTimerRef.current);
            fetchTimerRef.current = null;
        }

        // Don't sync if already syncing
        if (isAutoSyncingRef.current) {
            return;
        }

        isAutoSyncingRef.current = true;
        setIsSyncing(true);
        setError(null);

        try {
            // Step 1: Sync attendance from live server
            console.log('[Attendance Page] Auto-syncing on refresh...');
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
                    // Only show non-timeout and non-rate-limit errors
                    toast.error(syncResponse.error);
                    setError(syncResponse.error);
                } else {
                    console.log('[Attendance Page] Error suppressed (timeout or rate limit)');
                }
                setIsSyncing(false);
                isAutoSyncingRef.current = false;
                return;
            }

            console.log('[Attendance Page] Sync successful, scheduling fetch in 2 minutes...');

            // Step 2: Schedule fetch after 2 minutes (120000 ms)
            fetchTimerRef.current = setTimeout(() => {
                console.log('[Attendance Page] 2 minutes elapsed, fetching records...');
                fetchRecords();
                fetchTimerRef.current = null;
            }, 2 * 60 * 1000); // 2 minutes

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
            isAutoSyncingRef.current = false;
        }
    };

    /**
     * Manual sync and fetch records (for button click)
     */
    const syncAndFetchRecords = async () => {
        // Clear any existing timer
        if (fetchTimerRef.current) {
            clearTimeout(fetchTimerRef.current);
            fetchTimerRef.current = null;
        }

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

            // Step 2: Schedule fetch after 2 minutes
            fetchTimerRef.current = setTimeout(() => {
                console.log('[Attendance Page] 2 minutes elapsed, fetching records...');
                fetchRecords();
                fetchTimerRef.current = null;
            }, 2 * 60 * 1000); // 2 minutes

            // Also fetch immediately for manual sync
            if (filters.startdate && filters.enddate) {
                const startDate = moment(filters.startdate, 'MM-DD-YYYY');
                const endDate = moment(filters.enddate, 'MM-DD-YYYY');
                if (startDate.isValid() && endDate.isValid() && endDate.isSameOrAfter(startDate)) {
                    await fetchRecords();
                } else {
                    console.warn('[Attendance Page] Invalid date range, skipping fetch');
                    const errorMsg = 'Please set a valid date range (end date must be after start date)';
                    toast.error(errorMsg);
                    setError(errorMsg);
                }
            } else {
                await fetchRecords();
            }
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
            remark: 'Curfew',
        };
        setFilters(defaultFilters);
        setCurrentPage(1);
        setSelectedShelterId('');
        setRooms([]);
        setCanExport(false);
        setHasSearched(false);
        // Fetch with reset filters immediately
        setTimeout(() => fetchRecords(), 0);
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

    const parseArriveTime = (arriveTimeStr: string | undefined, arriveTime: string | undefined) => {
        const timeStr = arriveTimeStr || arriveTime || '';
        if (!timeStr) {
            return { date: '-', time: '-' };
        }

        // Check if it contains time (has space and time format)
        if (timeStr.includes(' ') && timeStr.includes(':')) {
            const parts = timeStr.split(' ');
            return {
                date: parts[0] || '-',
                time: parts[1] || '-'
            };
        }

        // Only date, no time
        return {
            date: timeStr,
            time: '-'
        };
    };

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
            allRecords = sortRecords(allRecords, sortOrder);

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

            const generatedText = `Generated: ${moment().format('MM/DD/YYYY HH:mm:ss')}`;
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
            const filename = `attendance-report-${filters.startdate || 'all'}-to-${filters.enddate || 'all'}-${moment().format('YYYYMMDD-HHmmss')}.pdf`;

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
                {/* {selectedShelterLogo && (
                    <div className="flex items-center">
                        <img
                            src={selectedShelterLogo}
                            alt="Facility Logo"
                            className="h-16 w-16 object-contain"
                            onError={(e) => {
                                // Hide image if it fails to load
                                e.currentTarget.style.display = 'none';
                            }}
                        />
                    </div>
                )} */}
            </div>

            {error && (
                <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
                    <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
                </div>
            )}

            {/* Filters Section */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 mb-6">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Filters</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                        {(user?.role !== 'shelter' && user?.role !== 'employee') && <div>
                            {/* <pre>{JSON.stringify(shelters, null, 2)}</pre> */}
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Facility
                            </label>
                            <select
                                value={selectedShelterId}
                                onChange={(e) => {
                                    setSelectedShelterId(e.target.value);
                                    setRooms([]);
                                }}
                                disabled={user?.role === 'shelter' || user?.role === 'employee'}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                {user?.role === 'shelter' || user?.role === 'employee' ? (
                                    // For shelter/employee users, only show their shelter (no "Select" option)
                                    shelters.length > 0 ? (
                                        shelters.map((shelter, i) => (
                                            <option key={shelter._id || i} value={shelter._id}>
                                                {shelter.name}
                                            </option>
                                        ))
                                    ) : (
                                        <option value="">No facility found</option>
                                    )
                                ) : (
                                    // For admin/other users, show all shelters with "All Shelters" option
                                    <>
                                        <option value="">All Facilities</option>
                                        {shelters.map((shelter, i) => (
                                            <option key={shelter._id || i} value={shelter._id}>
                                                {shelter.name}
                                            </option>
                                        ))}
                                    </>
                                )}
                            </select>
                        </div>}
                        {/* Meal Type */}

                        {/* Start Date */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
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
                                dateFormat="MM-dd-yyyy"
                                placeholderText="MM-DD-YYYY"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                                wrapperClassName="w-full"
                            />
                        </div>

                        {/* End Date */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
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
                                dateFormat="MM-dd-yyyy"
                                placeholderText="MM-DD-YYYY"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                                wrapperClassName="w-full"
                            />
                        </div>

                        {/* Enroll ID */}
                        {/* <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Client Number
              </label>
              <input
                type="number"
                value={filters.enrollId || ''}
                onChange={(e) => {
                  const value = e.target.value ? parseInt(e.target.value) : undefined;
                  handleFilterChange('enrollId', value);
                }}
                placeholder="Client registration number"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div> */}

                        {/* Room Number */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Room Number
                            </label>
                            <select
                                value={filters.roomNumber || ''}
                                onChange={(e) => handleFilterChange('roomNumber', e.target.value)}
                                disabled={isLoadingRooms || !selectedShelterId}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <option value="">All Rooms</option>
                                {rooms.map((roomNumber) => (
                                    <option key={roomNumber} value={roomNumber}>
                                        {roomNumber}
                                    </option>
                                ))}
                            </select>
                        </div>
                        {/* Device Type */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Device Type
                            </label>
                            <select
                                value={filters.machineType || ''}
                                onChange={(e) => handleFilterChange('machineType', e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            >
                                <option value="">All Types</option>
                                <option value="arrival">Arrival</option>
                                <option value="departure">Departure</option>
                            </select>
                        </div>

                        {/* Category */}
                        {/* <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Category
              </label>
              <select
                value={filters.machineFor || ''}
                onChange={(e) => handleFilterChange('machineFor', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              >
                <option value="">All</option>
                <option value="meals">Meals</option>
                <option value="attendance">Attendance</option>
              </select>
            </div> */}

                        {/* Shelter */}


                        {/* Bed Number */}

                    </div>

                    {/* Filter Actions */}
                    <div className="flex gap-3 mt-4 flex-wrap items-center">
                        <button
                            onClick={handleResetFilters}
                            className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            Reset
                        </button>
                        <button
                            onClick={handleExportPDF}
                            disabled={isExportingPDF || !canExport || (user?.role === 'admin' && !selectedShelterId)}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            title={user?.role === 'admin' && !selectedShelterId ? 'Please select a facility first' : 'Export Curfew Report as PDF'}
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            {isExportingPDF ? 'Exporting...' : 'Export PDF'}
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
                            <button
                                onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
                                className="flex items-center gap-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-sm hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors cursor-pointer"
                                title={`Sort by room: ${sortOrder === 'asc' ? 'Room 1 first' : 'Room last first'}`}
                            >
                                {sortOrder === 'asc' ? '↑' : '↓'} {sortOrder === 'asc' ? 'Room ↑' : 'Room ↓'}
                            </button>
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
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            S.No.
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Room no.
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Bed no.
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Client Name
                                        </th>
                                        {user?.role === 'admin' && (
                                            <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                                Facility
                                            </th>
                                        )}
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Arrive Date
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Arrive Time
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Departure Date
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Departure Time
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Device Type
                                        </th>
                                        {/* <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Category
                                        </th> */}
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Mode
                                        </th>
                                        {/* <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                      Entry Type
                    </th> */}
                                    </tr>
                                </thead>
                                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                    {sortRecords(filteredRecords, sortOrder).map((record, index) => {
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

