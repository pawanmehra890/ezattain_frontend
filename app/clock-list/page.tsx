'use client';

import { SortableHeader, SortOrder } from '@/components/SortableHeader';
import { useState, useEffect, useRef } from 'react';
import { getManualAttendanceRecords, type AttendanceRecord, type GetAttendanceRecordsParams } from '@/lib/api/attendance';
import { getAllBeds, getRooms, type Room } from '@/lib/api/rooms';
import { getRoomBeds, getBedUser, checkIn, checkOut, type BedUser } from '@/lib/api/checkInOut';
import { getShelters, getShelterById, getCurrentShelter, type Shelter } from '@/lib/api/shelters';
import { getShelterLogo } from '@/lib/api/logos';
import { setupPDFHeader, addPDFFooter } from '@/lib/utils/pdfHelpers';
import { getMe } from '@/lib/api/employees';
import Modal from '@/components/Modal';
import ConfirmationModal from '@/components/ConfirmationModal';
import Pagination from '@/components/Pagination';
import toast from 'react-hot-toast';
import moment from 'moment';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import CompanyDropdown from '@/components/CompanyDropdown';
import { type Company } from '@/lib/api/companies';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { formatFullDateTimeInTimezone, formatFilenameTimestamp, formatDateInTimezone } from '@/lib/utils/timezone';
import { getPermissions } from '@/lib/permissions';

export default function ClockListPage() {
    const { user } = useAuth();
    const timezone = useTimezone();
    const permissions = getPermissions(user);
    const [records, setRecords] = useState<AttendanceRecord[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isExportingPDF, setIsExportingPDF] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [totalRecords, setTotalRecords] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(15);
    const isInitialMount = useRef(true);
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
        phone: '',
    });

    // State for rooms dropdown
    const [rooms, setRooms] = useState<string[]>([]);
    const [isLoadingRooms, setIsLoadingRooms] = useState(false);

    // State for shelter and bed filters
    const [shelters, setShelters] = useState<Shelter[]>([]);
    const [selectedShelterId, setSelectedShelterId] = useState<string>('');
    const [selectedShelterLogo, setSelectedShelterLogo] = useState<string | null>(null);
    const [selectedShelterDetails, setSelectedShelterDetails] = useState<Shelter | null>(null);
    const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);

    // State for Add Manual Punch Modal
    const [isAddPunchModalOpen, setIsAddPunchModalOpen] = useState(false);
    const [actionType, setActionType] = useState<'check-in' | 'check-out'>('check-in');
    const [selectedPunchShelterId, setSelectedPunchShelterId] = useState<string>('');
    const [punchRooms, setPunchRooms] = useState<Room[]>([]);
    const [selectedPunchRoom, setSelectedPunchRoom] = useState<string>('');
    const [selectedPunchBed, setSelectedPunchBed] = useState<string>('');
    const [punchBeds, setPunchBeds] = useState<BedUser[]>([]);
    const [punchBedUserDetails, setPunchBedUserDetails] = useState<BedUser | null>(null);
    const [isLoadingPunchRooms, setIsLoadingPunchRooms] = useState(false);
    const [isLoadingPunchBeds, setIsLoadingPunchBeds] = useState(false);
    const [isLoadingPunchBedUser, setIsLoadingPunchBedUser] = useState(false);
    const [isSubmittingPunch, setIsSubmittingPunch] = useState(false);
    const [punchAttendanceDate, setPunchAttendanceDate] = useState<string>('');
    const [punchAttendanceTime, setPunchAttendanceTime] = useState<string>('');
    const [punchRoomSearch, setPunchRoomSearch] = useState<string>('');
    const [punchBedSearch, setPunchBedSearch] = useState<string>('');
    const [showPunchRoomDropdown, setShowPunchRoomDropdown] = useState(false);
    const [showPunchBedDropdown, setShowPunchBedDropdown] = useState(false);
    const [isPunchConfirmOpen, setIsPunchConfirmOpen] = useState(false);

    // Helper function to convert MM-DD-YYYY to YYYY-MM-DD for API
    const convertDateForAPI = (dateStr: string): string => {
        if (!dateStr) return '';
        if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
            return dateStr;
        }
        const parsed = moment(dateStr, 'MM-DD-YYYY');
        if (parsed.isValid()) {
            return parsed.format('YYYY-MM-DD');
        }
        return dateStr;
    };

    // Sort records by arrive time
    const sortRecords = (recordsToSort: AttendanceRecord[], direction: 'asc' | 'desc' = 'desc'): AttendanceRecord[] => {
        return [...recordsToSort].sort((a, b) => {
            const aTimeStr = a.arriveTimeStr || a.arriveTime || '';
            const bTimeStr = b.arriveTimeStr || b.arriveTime || '';
            const aTime = aTimeStr ? moment(aTimeStr).valueOf() : 0;
            const bTime = bTimeStr ? moment(bTimeStr).valueOf() : 0;
            if (!aTime && !bTime) return 0;
            if (!aTime) return 1;
            if (!bTime) return -1;
            return direction === 'desc' ? bTime - aTime : aTime - bTime;
        });
    };

    // Fetch shelters on mount
    useEffect(() => {
        const fetchShelters = async () => {
            try {
                const response = await getShelters({ noPagination: true });
                if (response.error) {
                    console.error('Failed to fetch facilities:', response.error);
                } else if (response.data?.data) {
                    // response.data.data may be a paginated object { data: [], total } or a plain array
                    const raw = response.data.data as any;
                    const sheltersData: Shelter[] =
                        Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];

                    // If user is a shelter, filter to only show their shelter and auto-select it
                    if (user?.role === 'shelter' && user?.shelterId) {
                        // Find shelter by ID from user data
                        const userShelter = sheltersData.find(
                            (shelter) => shelter._id === user.shelterId
                        );

                        if (userShelter) {
                            // Only show the user's shelter
                            setShelters([userShelter]);
                            // Auto-select the shelter
                            setSelectedShelterId(user.shelterId);
                            // Fetch logo for shelter user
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
                                ? sheltersData.find(
                                    (shelter) => shelter.name?.toLowerCase() === user.shelterName?.toLowerCase()
                                )
                                : undefined;

                            if (shelterByName) {
                                setShelters([shelterByName]);
                                setSelectedShelterId(shelterByName._id);
                            } else {
                                // Still couldn't match — show all shelters so the page isn't broken
                                setShelters(sheltersData);
                            }
                        }
                    } else if (user?.role === 'company') {
                        // Company user: show all their managed shelters, do NOT auto-select any
                        setShelters(sheltersData);
                        setSelectedShelterId('');
                    } else {
                        // Admin or other roles see all shelters
                        setShelters(sheltersData);
                    }
                }
            } catch (error) {
                console.error('Error fetching facilities:', error);
            }
        };

        fetchShelters();
    }, [user?.role, user?.name, user?.shelterId]);

    useEffect(() => {
        const fetchRooms = async () => {
            if (!user?.shelterId) {
                setPunchRooms([]);
                setIsLoadingPunchRooms(false);
                return;
            }

            setIsLoadingPunchRooms(true);
            try {
                const response = await getAllBeds(user.shelterId);
                if (response.error) {
                    console.error('Failed to fetch rooms:', response.error);
                    setPunchRooms([]);
                } else if (response.data && response.data.bedrooms) {
                    // Extract unique rooms from bedrooms
                    const roomMap = new Map<string, Room>();
                    response.data.bedrooms.forEach((bedroom) => {
                        if (bedroom.roomNumber && !roomMap.has(bedroom.roomNumber)) {
                            roomMap.set(bedroom.roomNumber, {
                                id: bedroom.roomId,
                                roomNumber: bedroom.roomNumber,
                                floor: bedroom.floor,
                                beds: [],
                            });
                        }
                    });
                    // Convert map to array and sort by room number
                    const sortedRooms = Array.from(roomMap.values()).sort((a, b) => {
                        return a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true, sensitivity: 'base' });
                    });
                    setPunchRooms(sortedRooms);
                }
            } catch (error) {
                console.error('Error fetching rooms:', error);
                setPunchRooms([]);
            } finally {
                setIsLoadingPunchRooms(false);
            }
        };

        fetchRooms();
    }, [user?.shelterId, user?.role]);

    // Fetch rooms for filter dropdown and logo when shelter is selected
    useEffect(() => {
        const fetchRoomsForFilter = async () => {
            if (!selectedShelterId) {
                setRooms([]);
                setSelectedShelterLogo(null);
                return;
            }

            setIsLoadingRooms(true);
            try {
                const response = await getRooms({ shelterId: selectedShelterId, noPagination: true, sortBy: 'roomNumber', sortOrder: 'ASC' });
                if (response.error) {
                    console.error('Failed to fetch rooms:', response.error);
                    setRooms([]);
                } else if (response.data) {
                    const roomNumbers = response.data.data
                        .map(r => r.roomNumber)
                        .filter(Boolean)
                        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
                    setRooms(roomNumbers);
                } else {
                    setRooms([]);
                }
            } catch (error) {
                console.error('Error fetching rooms:', error);
                setRooms([]);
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

        fetchRoomsForFilter();
        if (user?.role === 'admin' || user?.role === 'shelter' || user?.role === 'company') {
            fetchShelterLogo();
        }
    }, [selectedShelterId, user?.role]);

    // Fetch full shelter details when admin selects a shelter (for PDF header center)
    useEffect(() => {
        if (!selectedShelterId || (user?.role !== 'admin' && user?.role !== 'company')) {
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

    // Fetch records on mount and when selected shelter changes
    useEffect(() => {
        if (!user) return;
        if (user.role === 'company' && user.shelterId && !selectedShelterId) return;
        if ((user.role === 'shelter' || user.role === 'staff') && user.shelterId && !selectedShelterId) return;

        setCurrentPage(1);
        fetchRecordsWithParams(filters, 1, selectedShelterId);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedShelterId, user]);

    // Synchronize selectedShelterId with the globally active facility (user.shelterId)
    useEffect(() => {
        if (user?.role === 'company') {
            setSelectedShelterId(user.shelterId || '');
        } else if (user?.shelterId) {
            setSelectedShelterId(user.shelterId);
        }
    }, [user?.shelterId, user?.role]);

    const handlePageChange = (page: number) => {
        setCurrentPage(page);
        fetchRecordsWithParams(filters, page, selectedShelterId);
    };

    const fetchRecords = async () => {
        await fetchRecordsWithParams(filters, currentPage, selectedShelterId);
    };

    const fetchRecordsWithParams = async (
        activeFilters: GetAttendanceRecordsParams,
        page: number,
        shelterId: string,
        sortByOverride?: string,
        sortOrderOverride?: 'ASC' | 'DESC'
    ) => {
        setIsLoading(true);
        setError(null);

        try {
            // Validate dates before making API call
            if (activeFilters.startdate && activeFilters.enddate) {
                const startDate = moment(activeFilters.startdate, 'MM-DD-YYYY');
                const endDate = moment(activeFilters.enddate, 'MM-DD-YYYY');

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

            // Convert dates from MM-DD-YYYY to YYYY-MM-DD for API (only if user set them)
            const params: any = {
                ...activeFilters,
                startdate: activeFilters.startdate ? convertDateForAPI(activeFilters.startdate) : undefined,
                enddate: activeFilters.enddate ? convertDateForAPI(activeFilters.enddate) : undefined,
                pageNum: page,
                limit: pageSize,
                shelterId: shelterId || undefined,
                sortBy: sortByOverride ?? sortBy,
                sortOrder: sortOrderOverride ?? sortOrder,
            };

            console.log('[Manual Punch Page] Fetching records with params:', params);

            const response = await getManualAttendanceRecords(params);

            if (response.error) {
                toast.error(response.error);
                setError(response.error);
                setRecords([]);
                setTotalRecords(0);
            } else if (response.data) {
                const recordsData = response.data.data.rows || [];
                setRecords(recordsData);
                setTotalRecords(response.data.data.total || 0);
                setError(null);
            }
        } catch (err: any) {
            const errorMessage = err?.message || err?.response?.data?.error || err?.response?.data?.message || 'Failed to fetch manual attendance records';
            toast.error(errorMessage);
            setError(errorMessage);
            setRecords([]);
            setTotalRecords(0);
        } finally {
            setIsLoading(false);
        }
    };

    const handleFilterChange = (key: keyof GetAttendanceRecordsParams, value: any) => {
        setFilters((prev) => {
            // Format dates to MM-DD-YYYY format for display
            if (key === 'startdate' || key === 'enddate') {
                if (value === '' || !value) {
                    return { ...prev, [key]: undefined };
                }
                // Convert to MM-DD-YYYY format
                const date = moment(value);
                if (date.isValid()) {
                    return { ...prev, [key]: date.format('MM-DD-YYYY') };
                }
                return { ...prev, [key]: value };
            }
            return {
                ...prev,
                [key]: value === '' ? undefined : value,
            };
        });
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

    const handleApplyFilters = () => {
        setCurrentPage(1);
        fetchRecordsWithParams(filters, 1, selectedShelterId);
    };

    const [sortBy, setSortBy] = useState<string>('arriveTime');
    const [sortOrder, setSortOrder] = useState<SortOrder>('DESC');

    const handleSort = (field: string, order: SortOrder) => {
        setSortBy(field);
        setSortOrder(order);
        setCurrentPage(1);
        fetchRecordsWithParams(filters, 1, selectedShelterId, field, order);
    };

    const handleSearch = () => {
        setCurrentPage(1);
        // If only one date is set, fill the other to match (single-day filter)
        let searchFilters = { ...filters };
        if (searchFilters.startdate && !searchFilters.enddate) {
            searchFilters = { ...searchFilters, enddate: searchFilters.startdate };
            setFilters(searchFilters);
        } else if (!searchFilters.startdate && searchFilters.enddate) {
            searchFilters = { ...searchFilters, startdate: searchFilters.enddate };
            setFilters(searchFilters);
        }
        fetchRecordsWithParams(searchFilters, 1, selectedShelterId);
    };

    const handleResetFilters = () => {
        setSelectedCompany(null);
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
            phone: '',
        };
        setFilters(defaultFilters);
        setCurrentPage(1);

        // Admin: clear shelter selection too. Non-admin: preserve their shelter context
        if (user?.role === 'admin') {
            setSelectedShelterId('');
            setRooms([]);
            // Fetch records with cleared filters directly (no shelter)
            fetchRecordsWithParams(defaultFilters, 1, '');
        } else if (user?.role === 'company') {
            // Company: reset to their default (login) shelter
            const defaultShelterId = user?.shelterId || '';
            setSelectedShelterId(defaultShelterId);
            setRooms([]);
            fetchRecordsWithParams(defaultFilters, 1, defaultShelterId);
        } else {
            // Shelter/staff: keep selectedShelterId, just reset rooms dropdown selection
            setFilters(prev => ({ ...defaultFilters, roomNumber: '' }));
            fetchRecordsWithParams(defaultFilters, 1, selectedShelterId);
        }
    };

    const getModeDisplayLabel = (mode: number, isManual?: boolean) => {
        if (isManual) return 'Manual';
        switch (mode) {
            case 1:
                return 'Fingerprint';
            case 8:
                return 'Face';
            default:
                return '-';
        }
    };

    /**
     * Parse arrive time and return { date, time } strings formatted in the user's profile timezone.
     *
     * Strategy:
     *  1. If arriveTime is a numeric epoch ms (UTC ground-truth) → convert via Intl to profile tz.
     *  2. Else if arriveTimeStr looks like "YYYY-MM-DD HH:mm:ss" (wall-clock, no tz info) →
     *     treat it as already being in the profile timezone (backward-compat for old records).
     *  3. Else if arriveTimeStr is an ISO string with tz offset → parse as UTC, convert to profile tz.
     */
    const parseArriveTime = (arriveTimeStr: string | undefined, arriveTimeRaw: string | number | undefined): { date: string; time: string } => {
        // Case 1: numeric epoch ms — the most reliable path for new records
        const epochNum = typeof arriveTimeRaw === 'number'
            ? arriveTimeRaw
            : typeof arriveTimeRaw === 'string' && /^\d{10,13}$/.test(arriveTimeRaw.trim())
                ? Number(arriveTimeRaw)
                : null;

        if (epochNum !== null && !isNaN(epochNum)) {
            const d = new Date(epochNum);
            if (!isNaN(d.getTime())) {
                try {
                    const parts = new Intl.DateTimeFormat('en-US', {
                        timeZone: timezone,
                        year: 'numeric', month: '2-digit', day: '2-digit',
                        hour: '2-digit', minute: '2-digit', second: '2-digit',
                        hour12: false,
                    }).formatToParts(d);
                    const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
                    const h = g('hour') === '24' ? '00' : g('hour');
                    return {
                        date: `${g('month')}-${g('day')}-${g('year')}`,
                        time: `${h}:${g('minute')}:${g('second')}`,
                    };
                } catch { /* fall through */ }
            }
        }

        // Case 2 / 3: fall back to arriveTimeStr
        const timeStr = arriveTimeStr || (typeof arriveTimeRaw === 'string' ? arriveTimeRaw : '') || '';
        if (!timeStr) return { date: '-', time: '-' };

        // Case 3: ISO string with timezone info (has 'T' and 'Z'/'+'/'-')
        if (timeStr.includes('T')) {
            try {
                const d = new Date(timeStr);
                if (!isNaN(d.getTime())) {
                    const parts = new Intl.DateTimeFormat('en-US', {
                        timeZone: timezone,
                        year: 'numeric', month: '2-digit', day: '2-digit',
                        hour: '2-digit', minute: '2-digit', second: '2-digit',
                        hour12: false,
                    }).formatToParts(d);
                    const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
                    const h = g('hour') === '24' ? '00' : g('hour');
                    return {
                        date: `${g('month')}-${g('day')}-${g('year')}`,
                        time: `${h}:${g('minute')}:${g('second')}`,
                    };
                }
            } catch { /* fall through */ }
        }

        // Case 2: "YYYY-MM-DD HH:mm:ss" wall-clock string (old records stored in local time already)
        if (timeStr.includes(' ') && timeStr.includes(':')) {
            const parts = timeStr.split(' ');
            const datePart = parts[0] || '-';
            const timePart = parts[1] || '-';
            // Re-format date from YYYY-MM-DD → MM-DD-YYYY for display consistency
            if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
                const [y, m, d] = datePart.split('-');
                return { date: `${m}-${d}-${y}`, time: timePart };
            }
            return { date: datePart, time: timePart };
        }

        return { date: timeStr, time: '-' };
    };

    const totalPages = Math.ceil(totalRecords / pageSize);

    // Helper function to format date as YYYY-MM-DD
    const formatPunchDate = (date: Date | string): string => {
        if (typeof date === 'string') {
            if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
                return date;
            }
            const parsed = new Date(date);
            if (!isNaN(parsed.getTime())) {
                const year = parsed.getFullYear();
                const month = String(parsed.getMonth() + 1).padStart(2, '0');
                const day = String(parsed.getDate()).padStart(2, '0');
                return `${year}-${month}-${day}`;
            }
            return '';
        }
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    };

    // Fetch rooms for punch modal
    const fetchPunchRooms = async (shelterId: string) => {
        if (!shelterId) {
            setPunchRooms([]);
            setIsLoadingPunchRooms(false);
            return;
        }

        setIsLoadingPunchRooms(true);
        try {
            const response = await getAllBeds(shelterId);
            if (response.error) {
                console.error('Failed to fetch rooms:', response.error);
                setPunchRooms([]);
            } else if (response.data && response.data.bedrooms) {
                // Extract unique rooms from bedrooms
                const roomMap = new Map<string, Room>();
                response.data.bedrooms.forEach((bedroom) => {
                    if (bedroom.roomNumber && !roomMap.has(bedroom.roomNumber)) {
                        roomMap.set(bedroom.roomNumber, {
                            id: bedroom.roomId,
                            roomNumber: bedroom.roomNumber,
                            floor: bedroom.floor,
                            beds: [],
                        });
                    }
                });
                // Convert map to array and sort by room number
                const sortedRooms = Array.from(roomMap.values()).sort((a, b) => {
                    return a.roomNumber.localeCompare(b.roomNumber, undefined, { numeric: true, sensitivity: 'base' });
                });
                setPunchRooms(sortedRooms);
            }
        } catch (error) {
            console.error('Error fetching rooms:', error);
            setPunchRooms([]);
        } finally {
            setIsLoadingPunchRooms(false);
        }
    };

    // Open Add Manual Punch Modal
    const handleOpenAddPunchModal = () => {
        setIsAddPunchModalOpen(true);
        let initialShelterId = '';
        if ((user?.role === 'shelter' || user?.role === 'staff' || user?.role === 'company') && user?.shelterId) {
            initialShelterId = user.shelterId;
        } else if (selectedShelterId) {
            initialShelterId = selectedShelterId;
        }
        setSelectedPunchShelterId(initialShelterId);
        if (initialShelterId) {
            fetchPunchRooms(initialShelterId);
        } else {
            setPunchRooms([]);
        }
        // Default date/time to "now" in the user's profile timezone, not browser OS time
        const now = new Date();
        const tzParts = new Intl.DateTimeFormat('en-US', {
            timeZone: timezone,
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit', hour12: false,
        }).formatToParts(now);
        const gp = (t: string) => tzParts.find((p) => p.type === t)?.value ?? '00';
        setPunchAttendanceDate(`${gp('year')}-${gp('month')}-${gp('day')}`);
        const h = gp('hour') === '24' ? '00' : gp('hour');
        setPunchAttendanceTime(`${h}:${gp('minute')}`);
    };

    // Close Add Manual Punch Modal
    const handleCloseAddPunchModal = () => {
        setIsAddPunchModalOpen(false);
        setActionType('check-in');
        setSelectedPunchShelterId('');
        setSelectedPunchRoom('');
        setSelectedPunchBed('');
        setPunchBeds([]);
        setPunchBedUserDetails(null);
        setPunchRoomSearch('');
        setPunchBedSearch('');
    };

    // Fetch beds for selected room in punch modal
    const fetchPunchBeds = async (roomNumber: string) => {
        setIsLoadingPunchBeds(true);
        try {
            const response = await getRoomBeds(roomNumber);
            if (response.error) {
                toast.error(response.error);
                setPunchBeds([]);
            } else if (response.data) {
                const bedsData = Array.isArray(response.data) ? response.data : [response.data];
                setPunchBeds(bedsData);
            } else {
                setPunchBeds([]);
            }
        } catch (error) {
            toast.error('Failed to fetch beds');
            setPunchBeds([]);
        } finally {
            setIsLoadingPunchBeds(false);
        }
    };

    // Fetch bed user details in punch modal
    const fetchPunchBedUser = async (roomNumber: string, bedNumber: string) => {
        setIsLoadingPunchBedUser(true);
        try {
            const response = await getBedUser(roomNumber, bedNumber);
            if (response.error) {
                setPunchBedUserDetails(null);
            } else if (response.data) {
                setPunchBedUserDetails(response.data);
            }
        } catch (error) {
            setPunchBedUserDetails(null);
        } finally {
            setIsLoadingPunchBedUser(false);
        }
    };

    // Handle room selection change in punch modal
    useEffect(() => {
        if (selectedPunchRoom) {
            fetchPunchBeds(selectedPunchRoom);
            setSelectedPunchBed('');
            setPunchBedUserDetails(null);
            setPunchBedSearch('');
        } else {
            setPunchBeds([]);
            setSelectedPunchBed('');
            setPunchBedUserDetails(null);
            setPunchBedSearch('');
        }
    }, [selectedPunchRoom]);

    // Handle bed selection change in punch modal
    useEffect(() => {
        if (selectedPunchRoom && selectedPunchBed) {
            fetchPunchBedUser(selectedPunchRoom, selectedPunchBed);
        } else {
            setPunchBedUserDetails(null);
        }
    }, [selectedPunchRoom, selectedPunchBed]);

    // Handle submit manual punch
    const handleSubmitManualPunch = async () => {
        setIsPunchConfirmOpen(false);

        if (!selectedPunchRoom || !selectedPunchBed) {
            toast.error('Please select a room and bed');
            return;
        }

        if (!punchBedUserDetails || !punchBedUserDetails.assignedUser) {
            toast.error('Bed is not assigned to any user. Please assign a user to the bed first.');
            return;
        }

        const enrollId = typeof punchBedUserDetails.assignedUser.enrollId === 'string'
            ? parseInt(punchBedUserDetails.assignedUser.enrollId, 10)
            : parseInt(punchBedUserDetails.assignedUser.enrollId || '0', 10);

        if (isNaN(enrollId)) {
            toast.error('Invalid user enroll ID');
            return;
        }

        setIsSubmittingPunch(true);
        try {
            // Compute UTC offset in minutes from the user's PROFILE timezone (IANA),
            // not the browser OS timezone, so arriveTimeStr is stored in the correct local time.
            const getProfileTzOffsetMinutes = (tz: string): number => {
                try {
                    const now = new Date();
                    const parts = new Intl.DateTimeFormat('en-US', {
                        timeZone: tz,
                        year: 'numeric', month: '2-digit', day: '2-digit',
                        hour: '2-digit', minute: '2-digit', second: '2-digit',
                        hour12: false,
                    }).formatToParts(now);
                    const g = (type: string) => parts.find((p) => p.type === type)?.value ?? '0';
                    const localMs = Date.UTC(
                        parseInt(g('year')), parseInt(g('month')) - 1, parseInt(g('day')),
                        parseInt(g('hour') === '24' ? '0' : g('hour')), parseInt(g('minute')), parseInt(g('second'))
                    );
                    return Math.round((localMs - now.getTime()) / 60000);
                } catch {
                    return -new Date().getTimezoneOffset();
                }
            };
            const tzOffsetMinutes = getProfileTzOffsetMinutes(timezone);

            // Build a UTC ISO string by treating the entered date+time as being in the
            // user's PROFILE timezone, then converting to UTC.
            const buildLocalISO = (date: string, time: string): string => {
                const offsetMin = tzOffsetMinutes;
                const sign = offsetMin >= 0 ? '+' : '-';
                const absMin = Math.abs(offsetMin);
                const hh = String(Math.floor(absMin / 60)).padStart(2, '0');
                const mm = String(absMin % 60).padStart(2, '0');
                return new Date(`${date}T${time}:00${sign}${hh}:${mm}`).toISOString();
            };
            const attendanceDateTime = punchAttendanceDate && punchAttendanceTime
                ? buildLocalISO(punchAttendanceDate, punchAttendanceTime)
                : new Date().toISOString();

            const response = actionType === 'check-in'
                ? await checkIn({
                    roomNumber: selectedPunchRoom,
                    bedNumber: selectedPunchBed,
                    enrollId: enrollId,
                    shelterId: selectedPunchShelterId || undefined,
                    attendanceTime: attendanceDateTime,
                    tzOffsetMinutes,
                    ...(selectedShelterId ? { shelterId: selectedShelterId } : {}),
                })
                : await checkOut({
                    roomNumber: selectedPunchRoom,
                    bedNumber: selectedPunchBed,
                    enrollId: enrollId,
                    shelterId: selectedPunchShelterId || undefined,
                    attendanceTime: attendanceDateTime,
                    tzOffsetMinutes,
                    ...(selectedShelterId ? { shelterId: selectedShelterId } : {}),
                });

            if (response.error) {
                toast.error(response.error);
            } else {
                toast.success(actionType === 'check-in' ? 'Arrive successful!' : 'Departure successful!');
                handleCloseAddPunchModal();
                fetchRecords(); // Refresh the list
            }
        } catch (error) {
            toast.error(actionType === 'check-in' ? 'Failed to check in' : 'Failed to check out');
        } finally {
            setIsSubmittingPunch(false);
        }
    };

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
                    setIsExportingPDF(false);
                    return;
                }

                if (endDate.isBefore(startDate)) {
                    toast.error('End date must be after start date', { id: 'pdf-export' });
                    setIsExportingPDF(false);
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
                sortBy,
                sortOrder,
            };

            const response = await getManualAttendanceRecords(params);

            if (response.error) {
                toast.error(response.error, { id: 'pdf-export' });
                setIsExportingPDF(false);
                return;
            }

            const allRecords = response.data?.data?.rows || [];

            if (allRecords.length === 0) {
                toast.error('No records to export', { id: 'pdf-export' });
                setIsExportingPDF(false);
                return;
            }

            // Get shelter name
            const selectedShelter = selectedShelterId
                ? shelters.find(s => s._id === selectedShelterId)
                : null;
            const shelterName = selectedShelter?.name || (user?.role === 'admin' ? 'Admin' : 'All Facilities');

            // Create PDF in portrait mode
            const doc = new jsPDF('portrait', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();

            const generatedByName = user?.name || 'Admin';

            // Format dates for display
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
                reportTitle: 'Manual Punch Report',
                pageWidth,
                pageHeight,
                headerY: 30,
                hideAdminLogo: true,
                useShelterLogoOnLeft: user?.role === 'shelter' || user?.role === 'employee' || user?.role === 'staff',
                customLeftLogo: adminOrganisationLogo || employeeOrganisationLogo || shelterUserLogo || null,
                customRightLogo: adminShelterLogo || employeeShelterLogo || shelterUserLogo || adminOrganisationLogo || null,
                customOrganisationName: adminOrganisationName || employeeOrganisationName || shelterOrganisationName || null,
                selectedShelterId: selectedShelterId || undefined,
                customShelter: selectedShelterDetails || shelterUserDetails || undefined,
            });

            // Get organization name for footer - use the actual shelter name
            const organizationName = shelterName || (user?.role === 'admin'
                ? 'Ezattain'
                : (currentShelter?.name || selectedShelter?.name || 'Ezattain'));

            // Report details section - small text (same as attendance)
            const rightMargin = 10;
            let yPos = headerYPos;
            doc.setFontSize(8);
            doc.setFont('helvetica', 'normal');

            doc.text(`Report type: Manual Punch Report`, pageWidth - rightMargin - doc.getTextWidth(`Report type: Manual Punch Report`), yPos);
            yPos += 5;

            doc.text(`Date Range: ${startDateFormatted} - ${endDateFormatted}`, pageWidth - rightMargin - doc.getTextWidth(`Date Range: ${startDateFormatted} - ${endDateFormatted}`), yPos);
            yPos += 5;

            doc.text(`Total Records: ${allRecords.length}`, pageWidth - rightMargin - doc.getTextWidth(`Total Records: ${allRecords.length}`), yPos);
            yPos += 5;

            const generatedText = `Generated: ${formatFullDateTimeInTimezone(new Date(), timezone)}`;
            const generatedTextWidth = doc.getTextWidth(generatedText);
            doc.text(generatedText, pageWidth - rightMargin - generatedTextWidth, yPos);
            yPos += 5;

            doc.text(`Generated by: ${generatedByName}`, pageWidth - rightMargin - doc.getTextWidth(`Generated by: ${generatedByName}`), yPos);
            yPos += 8;

            const showCreatedByColumn = user?.role !== 'staff';
            // No Shelter/Facility column in PDF — same widths for all non-staff roles

            // Prepare table data
            const tableData = allRecords.map((record, index) => {
                const machineType = record.machineType || '';
                const dateTime = parseArriveTime(record.arriveTimeStr, record.arriveTime);

                const normalizedMachineType = machineType === 'check in' ? 'arrival' :
                    machineType === 'check out' ? 'departure' : machineType;

                const displayDate = (normalizedMachineType === 'arrival' || normalizedMachineType === 'departure' ||
                    machineType === 'check in' || machineType === 'check out') ? dateTime.date : '-';
                const displayTime = (normalizedMachineType === 'arrival' || normalizedMachineType === 'departure' ||
                    machineType === 'check in' || machineType === 'check out') ? dateTime.time : '-';

                const formattedDate = displayDate && displayDate !== '-'
                    ? moment(displayDate, ['MM-DD-YYYY', 'YYYY-MM-DD']).format('MM/DD/YYYY')
                    : '-';

                const clientName = record.staffName || record.staffNumber || '-';
                // Use entryType to match the table display
                const modeDisplay = record.entryType || '-';

                // Created By label: name only
                const createdByLabel = record.createdByName || '-';

                const row: (string | number)[] = [
                    index + 1, // Srno
                    record.assignedRoomNumber || '-', // Room number
                    record.assignedBedNumber || '-', // Bed number
                    clientName, // Client Name
                ];

                row.push(
                    formattedDate, // Date
                    displayTime, // Time
                    normalizedMachineType || '-', // Device Type
                    modeDisplay || '-' // Mode
                );
                if (showCreatedByColumn) {
                    row.push(createdByLabel); // Created By
                }

                return row;
            });

            // Table spans full page width with 10mm margins on each side
            const pageMargin = 10;
            const maxTableWidth = pageWidth - pageMargin * 2;
            const rawWidthsWithCreatedBy = [10, 12, 12, 28, 25, 16, 12, 18]; // with Created By column
            const rawWidthsStaff = [10, 12, 12, 28, 16, 12, 18]; // staff: no Created By
            const rawWidths = showCreatedByColumn ? rawWidthsWithCreatedBy : rawWidthsStaff;
            const rawSum = rawWidths.reduce((a, b) => a + b, 0);
            const scale = maxTableWidth / rawSum;
            const colWidths = rawWidths.map((w) => Math.round(w * scale * 10) / 10);
            const equalMargin = pageMargin;
            const tableFontSize = 7;

            const headerArray = ['Sr no.', 'Room no.', 'Bed no.', 'Client Name'];
            headerArray.push('Date', 'Time', 'Device Type', 'Mode');
            if (showCreatedByColumn) headerArray.push('Created By');

            const columnStyles: Record<number, { cellWidth: number; halign: 'left' | 'center' }> = {};
            colWidths.forEach((w, i) => {
                const halign = (i <= 2 || (i >= headerArray.length - 5 && i <= headerArray.length - 1)) ? 'center' : 'left';
                columnStyles[i] = { cellWidth: w, halign: halign as 'left' | 'center' };
            });

            autoTable(doc, {
                startY: yPos,
                head: [headerArray],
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

            // Add Footer with column format
            addPDFFooter(doc, {
                organizationName,
                reportType: 'Manual Punch Report',
                format: 'column',
            });

            // Generate filename
            const filename = `clock-list-report-${filters.startdate || 'all'}-to-${filters.enddate || 'all'}-${formatFilenameTimestamp(new Date(), timezone)}.pdf`;

            // Save PDF
            doc.save(filename);

            toast.success(`PDF exported successfully! (${allRecords.length} records)`, { id: 'pdf-export' });
        } catch (err: any) {
            console.error('PDF export error:', err);
            toast.error('Failed to export PDF: ' + (err?.message || 'Unknown error'), { id: 'pdf-export' });
        } finally {
            setIsExportingPDF(false);
        }
    };

    if (!permissions.canViewClockList) {
        return (
            <div className="text-center py-8">
                <p className="text-gray-600 dark:text-gray-400">You don&apos;t have permission to access this page.</p>
            </div>
        );
    }

    return (
        <div>
            <div className="mb-6 flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Manual Punch</h1>
                    <p className="text-gray-600 dark:text-gray-400">View and filter manual attendance records</p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={handleExportPDF}
                        disabled={isExportingPDF || records.length === 0 || ((user?.role === 'admin' || user?.role === 'company') && !selectedShelterId)}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        title={(user?.role === 'admin' || user?.role === 'company') && !selectedShelterId ? 'Please select a shelter first' : ''}
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        {isExportingPDF ? 'Generating…' : 'Generate Report'}
                    </button>
                    {(user?.role === 'company' || user?.role === 'staff') && (
                        <button
                            onClick={handleOpenAddPunchModal}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            Add Manual Punch
                        </button>
                    )}
                </div>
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
                        <div className="min-w-[300px] flex-1">
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Company
                            </label>
                            <CompanyDropdown
                                value={selectedCompany?.id}
                                onChange={(company) => {
                                    setSelectedCompany(company);
                                    setSelectedShelterId('');
                                    setRooms([]);
                                    setCurrentPage(1);
                                }}
                                placeholder="All Companies"
                            />
                        </div>
                    )}

                    {/* Facility filter — admin only */}
                    {(user?.role === 'admin') && (
                        <div className="min-w-[200px] flex-1">
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Facility
                            </label>
                            <select
                                value={selectedShelterId}
                                onChange={(e) => {
                                    setSelectedShelterId(e.target.value);
                                    setRooms([]);
                                    setCurrentPage(1);
                                }}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm cursor-pointer"
                            >
                                <option value="">All Facilities</option>
                                {shelters
                                    .filter((s) => !selectedCompany || s.organisationId === selectedCompany.id)
                                    .map((shelter) => (
                                        <option key={shelter._id} value={shelter._id}>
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
                            onChange={(e) => {
                                const newFilters = { ...filters, roomNumber: e.target.value || undefined };
                                setFilters(newFilters);
                                setCurrentPage(1);
                                fetchRecordsWithParams(newFilters, 1, selectedShelterId);
                            }}
                            disabled={isLoadingRooms || !selectedShelterId}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50 disabled:cursor-not-allowed text-sm cursor-pointer"
                        >
                            <option value="">All Rooms</option>
                            {[...new Set(rooms)].map((roomNumber) => (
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
                            onChange={(e) => setFilters(prev => ({ ...prev, bedNumber: e.target.value }))}
                            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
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
                            onChange={(e) => {
                                const newFilters = { ...filters, machineType: e.target.value || '' };
                                setFilters(newFilters);
                                setCurrentPage(1);
                                fetchRecordsWithParams(newFilters, 1, selectedShelterId);
                            }}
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
                                const newFilters = { ...filters, enrollId: val ? parseInt(val) : undefined };
                                setFilters(newFilters);
                            }}
                            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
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
                            onChange={(e) => setFilters(prev => ({ ...prev, staffNumber: e.target.value }))}
                            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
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
                            onChange={(e) => setFilters(prev => ({ ...prev, staffName: e.target.value }))}
                            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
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
                            onChange={(e) => setFilters(prev => ({ ...prev, phone: e.target.value }))}
                            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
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
                                const formattedDate = date ? moment(date).format('MM-DD-YYYY') : undefined;
                                setFilters(prev => ({ ...prev, startdate: formattedDate }));
                                setCurrentPage(1);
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
                                const formattedDate = date ? moment(date).format('MM-DD-YYYY') : undefined;
                                setFilters(prev => ({ ...prev, enddate: formattedDate }));
                                setCurrentPage(1);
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
                            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Manual Attendance Records</h2>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                                Total: {totalRecords} records | Page {currentPage} of {totalPages}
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
                                        <SortableHeader label="Date" field="arriveTime" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Time</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Device Type</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Mode</th>
                                        {user?.role === 'admin' && (
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Facility Name</th>
                                        )}
                                        {user?.role !== 'staff' && (
                                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Created By</th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                    {records.map((record, index) => {
                                        const machineType = record.machineType || '';
                                        const dateTime = parseArriveTime(record.arriveTimeStr, record.arriveTime);

                                        // Normalize machine type: "check in" -> "arrival", "check out" -> "departure"
                                        const normalizedMachineType = machineType === 'check in' ? 'arrival' :
                                            machineType === 'check out' ? 'departure' :
                                                machineType;

                                        // Show date/time based on machine type (support both old and new values)
                                        const displayDate = (normalizedMachineType === 'arrival' || normalizedMachineType === 'departure' ||
                                            machineType === 'check in' || machineType === 'check out') ? formatDate(dateTime.date) : '-';
                                        const displayTime = (normalizedMachineType === 'arrival' || normalizedMachineType === 'departure' ||
                                            machineType === 'check in' || machineType === 'check out') ? dateTime.time : '-';
                                        const displayMachineType = normalizedMachineType || '-';

                                        return (
                                            <tr key={record.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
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

                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {displayDate}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {displayTime}
                                                </td>

                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {displayMachineType}
                                                </td>
                                                {/* <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {record.machineFor || 'attendance'}
                                                </td> */}
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {record.entryType || '-'}
                                                </td>
                                                {user?.role === 'admin' && (
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                        {record.shelterName || '-'}
                                                    </td>
                                                )}
                                                {user?.role !== 'staff' && (
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                        {record.createdByName || '-'}
                                                    </td>
                                                )}
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>

                            {/* Pagination */}
                            {totalRecords > 0 && (
                                <Pagination
                                    currentPage={currentPage}
                                    total={totalRecords}
                                    pageSize={pageSize}
                                    onPageChange={handlePageChange}
                                />
                            )}
                        </>
                    )}
                </div>
            </div>

            {/* Add Manual Punch Modal */}
            <Modal
                isOpen={isAddPunchModalOpen}
                onClose={handleCloseAddPunchModal}
                accent="blue"
                title="Add Manual Punch"
                description="Record a manual arrive or departure"
                maxWidth="2xl"
            >
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        setIsPunchConfirmOpen(true);
                    }}
                    className="space-y-4"
                >
                    {/* Action Type Selection */}
                    {/* Facility Selection (for admin/company) */}
                    {(user?.role === 'admin' || user?.role === 'company') && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Facility <span className="text-red-500">*</span>
                            </label>
                            <select
                                value={selectedPunchShelterId}
                                onChange={(e) => {
                                    const newShelterId = e.target.value;
                                    setSelectedPunchShelterId(newShelterId);
                                    setSelectedPunchRoom('');
                                    setSelectedPunchBed('');
                                    setPunchRoomSearch('');
                                    setPunchBedSearch('');
                                    setPunchBeds([]);
                                    setPunchBedUserDetails(null);
                                    fetchPunchRooms(newShelterId);
                                }}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            >
                                <option value="" disabled>Select a facility</option>
                                {shelters.map((s) => (
                                    <option key={s._id} value={s._id}>{s.name}</option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Action Type <span className="text-red-500">*</span>
                        </label>
                        <select
                            value={actionType}
                            onChange={(e) => {
                                const newActionType = e.target.value as 'check-in' | 'check-out';
                                setActionType(newActionType);
                                setSelectedPunchBed('');
                                setPunchBedUserDetails(null);
                            }}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        >
                            <option value="check-in">Arrive</option>
                            <option value="check-out">Departure</option>
                        </select>
                    </div>


                    {/* Room and Bed Selection */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Room Selection */}
                        <div className="relative">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Room Number <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    value={punchRoomSearch !== '' ? punchRoomSearch : (selectedPunchRoom ? punchRooms.find(r => r.roomNumber === selectedPunchRoom)?.roomNumber || '' : '')}
                                    onChange={(e) => {
                                        setPunchRoomSearch(e.target.value);
                                        setShowPunchRoomDropdown(true);
                                        if (!e.target.value) {
                                            setSelectedPunchRoom('');
                                        }
                                    }}
                                    onFocus={() => {
                                        if (selectedPunchRoom && !punchRoomSearch) {
                                            setPunchRoomSearch(selectedPunchRoom);
                                        }
                                        setShowPunchRoomDropdown(true);
                                    }}
                                    onBlur={() => setTimeout(() => setShowPunchRoomDropdown(false), 200)}
                                    placeholder={selectedPunchShelterId ? "Search or select a room" : "Select a facility first"}
                                    disabled={isLoadingPunchRooms || !selectedPunchShelterId}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50"
                                />
                                {showPunchRoomDropdown && (
                                    <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-60 overflow-auto">
                                        {punchRooms
                                            .filter((room) =>
                                                room.roomNumber.toLowerCase().includes(punchRoomSearch.toLowerCase()) ||
                                                room.floor.toString().includes(punchRoomSearch)
                                            )
                                            .map((room) => (
                                                <div
                                                    key={room.id}
                                                    onClick={() => {
                                                        setSelectedPunchRoom(room.roomNumber);
                                                        setPunchRoomSearch('');
                                                        setShowPunchRoomDropdown(false);
                                                    }}
                                                    className="px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer text-gray-900 dark:text-white"
                                                >
                                                    {room.roomNumber} (Floor {room.floor})
                                                </div>
                                            ))}
                                        {punchRooms.filter((room) =>
                                            room.roomNumber.toLowerCase().includes(punchRoomSearch.toLowerCase()) ||
                                            room.floor.toString().includes(punchRoomSearch)
                                        ).length === 0 && (
                                                <div className="px-4 py-2 text-gray-500 dark:text-gray-400 text-sm">
                                                    No rooms found
                                                </div>
                                            )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Bed Selection */}
                        <div className="relative">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Bed Number <span className="text-red-500">*</span>
                            </label>
                            <div className="relative">
                                <input
                                    type="text"
                                    value={punchBedSearch !== '' ? punchBedSearch : (selectedPunchBed ? punchBeds.find(b => b.bedNumber === selectedPunchBed)?.bedNumber || '' : '')}
                                    onChange={(e) => {
                                        setPunchBedSearch(e.target.value);
                                        setShowPunchBedDropdown(true);
                                        if (!e.target.value) {
                                            setSelectedPunchBed('');
                                            setPunchBedUserDetails(null);
                                        }
                                    }}
                                    onFocus={() => {
                                        if (selectedPunchBed && !punchBedSearch) {
                                            setPunchBedSearch(selectedPunchBed);
                                        }
                                        if (selectedPunchRoom) {
                                            setShowPunchBedDropdown(true);
                                        }
                                    }}
                                    onBlur={() => setTimeout(() => setShowPunchBedDropdown(false), 200)}
                                    placeholder={selectedPunchRoom ? "Search or select a bed" : "Select a room first"}
                                    disabled={!selectedPunchRoom || isLoadingPunchBeds}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50"
                                />
                                {showPunchBedDropdown && selectedPunchRoom && (
                                    <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-60 overflow-auto">
                                        {punchBeds
                                            .filter((bed) =>
                                                bed.bedNumber.toLowerCase().includes(punchBedSearch.toLowerCase())
                                            )
                                            .map((bed) => (
                                                <div
                                                    key={bed.bedNumber}
                                                    onClick={() => {
                                                        setSelectedPunchBed(bed.bedNumber);
                                                        setPunchBedSearch('');
                                                        setShowPunchBedDropdown(false);
                                                    }}
                                                    className="px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer text-gray-900 dark:text-white"
                                                >
                                                    {bed.bedNumber}
                                                </div>
                                            ))}
                                        {punchBeds.filter((bed) =>
                                            bed.bedNumber.toLowerCase().includes(punchBedSearch.toLowerCase())
                                        ).length === 0 && (
                                                <div className="px-4 py-2 text-gray-500 dark:text-gray-400 text-sm">
                                                    No beds found
                                                </div>
                                            )}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Attendance Date and Time */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Attendance Date <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="date"
                                value={punchAttendanceDate}
                                disabled
                                readOnly
                                required
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Attendance Time <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="time"
                                value={punchAttendanceTime}
                                onChange={(e) => setPunchAttendanceTime(e.target.value)}
                                required
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            />
                        </div>
                    </div>

                    {/* Bed User Details Preview */}
                    {selectedPunchBed && (
                        <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
                            <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Bed Details Preview</h3>
                            {isLoadingPunchBedUser ? (
                                <div className="text-center py-4 text-gray-500 dark:text-gray-400">Loading bed details...</div>
                            ) : punchBedUserDetails && punchBedUserDetails.assignedUser ? (
                                <div className="space-y-3">
                                    <div>
                                        <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                                            Client Name
                                        </label>
                                        <input
                                            type="text"
                                            value={punchBedUserDetails.assignedUser.name}
                                            disabled
                                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed"
                                        />
                                    </div>
                                </div>
                            ) : (
                                <div>
                                    <span className="px-2 py-1 text-xs rounded-full bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200">
                                        Available - No user assigned
                                    </span>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Submit Buttons */}
                    <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
                        <button
                            type="button"
                            onClick={handleCloseAddPunchModal}
                            disabled={isSubmittingPunch}
                            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmittingPunch || !selectedPunchRoom || !selectedPunchBed}
                            className={`px-6 py-2 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${actionType === 'check-in'
                                ? 'bg-blue-600 hover:bg-blue-700'
                                : 'bg-red-600 hover:bg-red-700'
                                }`}
                        >
                            {isSubmittingPunch ? (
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
                                    Processing...
                                </span>
                            ) : actionType === 'check-in' ? (
                                'Arrive'
                            ) : (
                                'Departure'
                            )}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Confirmation Modal for Manual Punch */}
            <ConfirmationModal
                isOpen={isPunchConfirmOpen}
                onClose={() => {
                    if (!isSubmittingPunch) setIsPunchConfirmOpen(false);
                }}
                onConfirm={() => {
                    if (!isSubmittingPunch) {
                        void handleSubmitManualPunch();
                    }
                }}
                title={actionType === 'check-in' ? 'Confirm Arrive' : 'Confirm Departure'}
                message="Submission is final and cannot be edited or deleted. Proceed?"
                confirmText={'Submit'}
                cancelText="No, Go Back"
                confirmButtonColor={'blue'}
                isLoading={isSubmittingPunch}
            />
        </div>
    );
}
