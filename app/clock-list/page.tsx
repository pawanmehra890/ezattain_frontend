'use client';

import { useState, useEffect, useRef } from 'react';
import { getManualAttendanceRecords, type AttendanceRecord, type GetAttendanceRecordsParams } from '@/lib/api/attendance';
import { getAllBeds, getRooms, type Room } from '@/lib/api/rooms';
import { getRoomBeds, getBedUser, checkIn, checkOut, type BedUser } from '@/lib/api/checkInOut';
import { getFacilities, getFacilityById, getCurrentFacility, type Facility } from '@/lib/api/facilities';
import { getFacilityLogo } from '@/lib/api/logos';
import { setupPDFHeader, addPDFFooter } from '@/lib/utils/pdfHelpers';
import { getMe } from '@/lib/api/employees';
import Pagination from '@/components/Pagination';
import Modal from '@/components/Modal';
import ConfirmationModal from '@/components/ConfirmationModal';
import toast from 'react-hot-toast';
import moment from 'moment';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { useAuth } from '@/contexts/AuthContext';

export default function ClockListPage() {
    const { user } = useAuth();
    const [records, setRecords] = useState<AttendanceRecord[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [totalRecords, setTotalRecords] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(15);
    const isInitialMount = useRef(true);

    // Filter states
    // NOTE: Do NOT send start/end date by default.
    // They will only be added to the API when the user selects them.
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
    });

    // State for rooms dropdown
    const [rooms, setRooms] = useState<string[]>([]);
    const [isLoadingRooms, setIsLoadingRooms] = useState(false);

    // State for facility and bed filters
    const [facilities, setFacilities] = useState<Facility[]>([]);
    const [selectedFacilityId, setSelectedFacilityId] = useState<string>('');
    const [selectedFacilityLogo, setSelectedFacilityLogo] = useState<string | null>(null);
    const [selectedFacilityDetails, setSelectedFacilityDetails] = useState<Facility | null>(null);

    // State for Add Manual Punch Modal
    const [isAddPunchModalOpen, setIsAddPunchModalOpen] = useState(false);
    const [actionType, setActionType] = useState<'check-in' | 'check-out'>('check-in');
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

    // Fetch facilities on mount
    useEffect(() => {
        const fetchFacilities = async () => {
            try {
                const response = await getFacilities();
                if (response.error) {
                    console.error('Failed to fetch facilities:', response.error);
                } else if (response.data?.data) {
                    const facilitiesData = Array.isArray(response.data.data) ? response.data.data : [response.data.data];

                    // If user is a facility, filter to only show their facility and auto-select it
                    if (user?.role === 'facility' && user?.facilityId) {
                        // Find facility by ID from user data
                        const userFacility = facilitiesData.find(
                            (facility) => facility._id === user.facilityId
                        );

                        if (userFacility) {
                            // Only show the user's facility
                            setFacilities([userFacility]);
                            // Auto-select the facility
                            setSelectedFacilityId(user.facilityId);
                            // Fetch logo for facility user
                            const fetchFacilityLogo = async () => {
                                try {
                                    const logoResponse = await getFacilityLogo(user.facilityId);
                                    if (logoResponse.data) {
                                        const logoUrl = logoResponse.data.logo || logoResponse.data.file || null;
                                        setSelectedFacilityLogo(logoUrl);
                                    }
                                } catch (error) {
                                    console.error('Error fetching facility logo:', error);
                                }
                            };
                            fetchFacilityLogo();
                        } else {
                            // Fallback: try to match by name
                            const facilityByName = facilitiesData.find(
                                (facility) => facility.name.toLowerCase() === user.name.toLowerCase()
                            );

                            if (facilityByName) {
                                setFacilities([facilityByName]);
                                setSelectedFacilityId(facilityByName._id);
                            } else {
                                console.warn('Could not find matching facility for user:', user.name);
                                setFacilities(facilitiesData);
                            }
                        }
                    } else {
                        // Admin or other roles see all facilities
                        setFacilities(facilitiesData);
                    }
                }
            } catch (error) {
                console.error('Error fetching facilities:', error);
            }
        };

        fetchFacilities();
    }, [user?.role, user?.name, user?.facilityId]);

    useEffect(() => {
        const fetchRooms = async () => {
            if (!user?.facilityId) {
                setPunchRooms([]);
                setIsLoadingPunchRooms(false);
                return;
            }

            setIsLoadingPunchRooms(true);
            try {
                const response = await getAllBeds(user.facilityId);
                if (response.error) {
                    console.error('Failed to fetch rooms:', response.error);
                    setPunchRooms([]);
                } else if (response.data && response.data.bedrooms) {
                    // Extract unique rooms from bedrooms
                    const roomMap = new Map<string, Room>();
                    response.data.bedrooms.forEach((bedroom) => {
                        if (bedroom.roomNumber && !roomMap.has(bedroom.roomNumber)) {
                            roomMap.set(bedroom.roomNumber, {
                                _id: bedroom.roomId,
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
    }, [user?.facilityId, user?.role]);

    // Fetch rooms for filter dropdown and logo when facility is selected
    useEffect(() => {
        const fetchRoomsForFilter = async () => {
            if (!selectedFacilityId) {
                setRooms([]);
                setSelectedFacilityLogo(null);
                return;
            }

            setIsLoadingRooms(true);
            try {
                const response = await getAllBeds(selectedFacilityId);
                if (response.error) {
                    console.error('Failed to fetch rooms:', response.error);
                    setRooms([]);
                } else if (response.data?.bedrooms) {
                    const roomNumbers: string[] = [];
                    response.data.bedrooms.forEach((bedroom: { roomNumber?: string }) => {
                        if (bedroom.roomNumber && !roomNumbers.includes(bedroom.roomNumber)) {
                            roomNumbers.push(bedroom.roomNumber);
                        }
                    });
                    roomNumbers.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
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

        const fetchFacilityLogo = async () => {
            if (!selectedFacilityId) {
                setSelectedFacilityLogo(null);
                return;
            }
            try {
                const logoResponse = await getFacilityLogo(selectedFacilityId);
                if (logoResponse.data) {
                    const logoUrl = logoResponse.data.logo || logoResponse.data.file || null;
                    setSelectedFacilityLogo(logoUrl);
                } else {
                    setSelectedFacilityLogo(null);
                }
            } catch (error) {
                console.error('Error fetching facility logo:', error);
                setSelectedFacilityLogo(null);
            }
        };

        fetchRoomsForFilter();
        if (user?.role === 'admin' || user?.role === 'facility') {
            fetchFacilityLogo();
        }
    }, [selectedFacilityId, user?.role]);

    // Fetch full facility details when admin selects a facility (for PDF header center)
    useEffect(() => {
        if (!selectedFacilityId || user?.role !== 'admin') {
            setSelectedFacilityDetails(null);
            return;
        }
        (async () => {
            try {
                const res = await getFacilityById(selectedFacilityId);
                if (res.data) setSelectedFacilityDetails(res.data);
                else setSelectedFacilityDetails(null);
            } catch {
                setSelectedFacilityDetails(null);
            }
        })();
    }, [selectedFacilityId, user?.role]);

    // Fetch records on mount
    useEffect(() => {
        fetchRecords();
        isInitialMount.current = false;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Fetch records when page, page size, or selected facility changes (but not on initial mount)
    useEffect(() => {
        if (!isInitialMount.current) {
            fetchRecords();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [currentPage, pageSize, selectedFacilityId]);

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

            // Convert dates from MM-DD-YYYY to YYYY-MM-DD for API (only if user set them)
            const params: any = {
                ...filters,
                startdate: filters.startdate ? convertDateForAPI(filters.startdate) : undefined,
                enddate: filters.enddate ? convertDateForAPI(filters.enddate) : undefined,
                pageNum: currentPage,
                limit: pageSize,
                facilityId: selectedFacilityId || undefined,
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
        };
        setFilters(defaultFilters);
        setCurrentPage(1);
        setSelectedFacilityId('');
        setRooms([]);
    };

    const getModeDisplayLabel = (mode: number) => {
        switch (mode) {
            case 1:
                return 'Fingerprint';
            case 8:
                return 'Face';
            default:
                return '-';
        }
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
    const fetchPunchRooms = async () => {
        if (!user?.facilityId) {
            setPunchRooms([]);
            setIsLoadingPunchRooms(false);
            return;
        }

        setIsLoadingPunchRooms(true);
        try {
            const response = await getAllBeds(user.facilityId);
            if (response.error) {
                console.error('Failed to fetch rooms:', response.error);
                setPunchRooms([]);
            } else if (response.data && response.data.bedrooms) {
                // Extract unique rooms from bedrooms
                const roomMap = new Map<string, Room>();
                response.data.bedrooms.forEach((bedroom) => {
                    if (bedroom.roomNumber && !roomMap.has(bedroom.roomNumber)) {
                        roomMap.set(bedroom.roomNumber, {
                            _id: bedroom.roomId,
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
        fetchPunchRooms();
        const now = new Date();
        setPunchAttendanceDate(formatPunchDate(now));
        const hours = String(now.getHours()).padStart(2, '0');
        const minutes = String(now.getMinutes()).padStart(2, '0');
        setPunchAttendanceTime(`${hours}:${minutes}`);
    };

    // Close Add Manual Punch Modal
    const handleCloseAddPunchModal = () => {
        setIsAddPunchModalOpen(false);
        setActionType('check-in');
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
            const attendanceDateTime = punchAttendanceDate && punchAttendanceTime
                ? new Date(`${punchAttendanceDate}T${punchAttendanceTime}:00`).toISOString()
                : new Date().toISOString();

            const response = actionType === 'check-in'
                ? await checkIn({
                    roomNumber: selectedPunchRoom,
                    bedNumber: selectedPunchBed,
                    enrollId: enrollId,
                    attendanceTime: attendanceDateTime,
                })
                : await checkOut({
                    roomNumber: selectedPunchRoom,
                    bedNumber: selectedPunchBed,
                    enrollId: enrollId,
                    attendanceTime: attendanceDateTime,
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
            setIsLoading(true);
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
                facilityId: selectedFacilityId || undefined,
            };

            const response = await getManualAttendanceRecords(params);

            if (response.error) {
                toast.error(response.error, { id: 'pdf-export' });
                setIsLoading(false);
                return;
            }

            const allRecords = response.data?.data?.rows || [];

            if (allRecords.length === 0) {
                toast.error('No records to export', { id: 'pdf-export' });
                setIsLoading(false);
                return;
            }

            // Get facility name
            const selectedFacility = selectedFacilityId
                ? facilities.find(s => s._id === selectedFacilityId)
                : null;
            const facilityName = selectedFacility?.name || (user?.role === 'admin' ? 'Admin' : 'All Facilities');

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

            let employeeFacilityLogo: string | null = null;
            let employeeOrganisationLogo: string | null = null;
            let employeeOrganisationName: string | null = null;
            if (user?.role === 'employee' || user?.role === 'staff') {
                try {
                    const employeeProfileResponse = await getMe();
                    if (employeeProfileResponse.data?.facilityId && typeof employeeProfileResponse.data.facilityId === 'object') {
                        const facilityId = employeeProfileResponse.data.facilityId as any;
                        employeeFacilityLogo = facilityId.logo || null;
                        employeeOrganisationLogo = facilityId.organisationId?.logo || null;
                        employeeOrganisationName = facilityId.organisationId?.name || null;
                    }
                } catch (error) {
                    console.error('Failed to fetch employee profile for logo:', error);
                }
            }

            let adminOrganisationLogo: string | null = null;
            let adminFacilityLogo: string | null = null;
            let adminOrganisationName: string | null = null;
            if (user?.role === 'admin' && selectedFacilityId) {
                try {
                    const { getFacilityLogo } = await import('@/lib/api/logos');
                    const facilityLogoResponse = await getFacilityLogo(selectedFacilityId);
                    if (facilityLogoResponse.data) {
                        adminOrganisationLogo = (facilityLogoResponse.data as any).organisationLogo || null;
                        adminFacilityLogo = facilityLogoResponse.data.logo || facilityLogoResponse.data.file || null;
                        adminOrganisationName = (facilityLogoResponse.data as any).organisationName || null;
                    }
                } catch (error) {
                    console.error('Failed to fetch facility logos for admin:', error);
                }
            }

            // Facility user: fetch facility details, right-side logo, and organisation name (from organisationId) for PDF
            let facilityUserLogo: string | null = null;
            let facilityUserDetails: Facility | null = null;
            let facilityOrganisationName: string | null = null;
            if (user?.role === 'facility' && user?.facilityId) {
                try {
                    const facilityRes = await getCurrentFacility();
                    if (facilityRes.data) {
                        facilityUserDetails = facilityRes.data;
                        facilityUserLogo = facilityRes.data.logo || null;
                        facilityOrganisationName = (facilityRes.data as any).organisationId?.name || null;
                    }
                    if (!facilityUserLogo && user.facilityId) {
                        const { getFacilityLogo } = await import('@/lib/api/logos');
                        const logoRes = await getFacilityLogo(user.facilityId);
                        if (logoRes.data) facilityUserLogo = logoRes.data.logo || logoRes.data.file || null;
                    }
                } catch (error) {
                    console.error('Failed to fetch facility logo for PDF:', error);
                }
            }

            const { yPos: headerYPos, currentFacility } = await setupPDFHeader({
                doc,
                user,
                reportTitle: 'Manual Punch Report',
                pageWidth,
                pageHeight,
                headerY: 15,
                hideAdminLogo: true,
                useFacilityLogoOnLeft: user?.role === 'facility' || user?.role === 'employee' || user?.role === 'staff',
                customLeftLogo: adminOrganisationLogo || employeeOrganisationLogo || null,
                customRightLogo: adminFacilityLogo || employeeFacilityLogo || facilityUserLogo || null,
                customOrganisationName: adminOrganisationName || employeeOrganisationName || facilityOrganisationName || null,
                selectedFacilityId: selectedFacilityId || undefined,
                customFacility: selectedFacilityDetails || facilityUserDetails || undefined,
            });

            // Get organization name for footer - use the actual facility name
            const organizationName = facilityName || (user?.role === 'admin'
                ? 'Ezattain'
                : (currentFacility?.name || selectedFacility?.name || 'Ezattain'));

            // Report details section - small text (same as attendance)
            let yPos = headerYPos;
            doc.setFontSize(8);
            doc.setFont('helvetica', 'normal');

            doc.text(`Report type: Manual Punch Report`, 20, yPos);
            yPos += 5;

            doc.text(`Date Range: ${startDateFormatted} - ${endDateFormatted}`, 20, yPos);
            yPos += 5;

            doc.text(`Total Records: ${allRecords.length}`, 20, yPos);

            const generatedText = `Generated: ${moment().format('MM/DD/YYYY HH:mm:ss')}`;
            const generatedTextWidth = doc.getTextWidth(generatedText);
            doc.text(generatedText, pageWidth - 20 - generatedTextWidth, yPos);
            yPos += 5;

            doc.text(`Generated by: ${generatedByName}`, 20, yPos);
            yPos += 8;

            const showCreatedByColumn = user?.role !== 'staff';
            const showFacilityColumn = user?.role === 'admin'; // Only show facility column for admin users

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
                    ? moment(displayDate).format('MM/DD/YYYY')
                    : '-';

                const clientName = record.staffName || record.staffNumber || '-';
                // Use entryType to match the table display
                const modeDisplay = record.entryType || '-';

                // Created By label: "Name (type)"
                const createdByLabel = record.createdByName
                    ? record.createdByType
                        ? `${record.createdByName} (${record.createdByType})`
                        : record.createdByName
                    : '-';

                const row: (string | number)[] = [
                    index + 1, // Srno
                    record.assignedRoomNumber || '-', // Room number
                    record.assignedBedNumber || '-', // Bed number
                    clientName, // Client Name
                ];

                if (showCreatedByColumn) {
                    row.push(createdByLabel); // Created By
                }

                if (showFacilityColumn) {
                    row.push(record.facilityName || '-'); // Facility Name
                }

                row.push(
                    formattedDate, // Date
                    displayTime, // Time
                    normalizedMachineType || '-', // Device Type
                    record.machineFor || 'attendance', // Category
                    modeDisplay || '-' // Mode
                );

                return row;
            });

            // Max table width 175mm, centered (same as attendance)
            const maxTableWidth = 175;
            const rawWidthsWithFacility = [10, 12, 12, 20, 20, 20, 16, 12, 18, 18, 18]; // admin: Created By + Facility
            const rawWidthsWithCreatedBy = [10, 12, 12, 28, 25, 16, 12, 18, 18, 18]; // facility: Created By, no Facility
            const rawWidthsStaff = [10, 12, 12, 28, 16, 12, 18, 18, 18]; // staff: no Created By, no Facility
            const rawWidths = showFacilityColumn ? rawWidthsWithFacility : showCreatedByColumn ? rawWidthsWithCreatedBy : rawWidthsStaff;
            const rawSum = rawWidths.reduce((a, b) => a + b, 0);
            const scale = maxTableWidth / rawSum;
            const colWidths = rawWidths.map((w) => Math.round(w * scale * 10) / 10);
            const equalMargin = (pageWidth - maxTableWidth) / 2;
            const tableFontSize = 7;

            const headerArray = ['Sr no.', 'Room no.', 'Bed no.', 'Client Name'];
            if (showCreatedByColumn) headerArray.push('Created By');
            if (showFacilityColumn) headerArray.push('Facility Name');
            headerArray.push('Date', 'Time', 'Device Type', 'Category', 'Mode');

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
            const filename = `clock-list-report-${filters.startdate || 'all'}-to-${filters.enddate || 'all'}-${moment().format('YYYYMMDD-HHmmss')}.pdf`;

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
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Manual Punch</h1>
                    <p className="text-gray-600 dark:text-gray-400">View and filter manual attendance records</p>
                </div>
                <div className="flex items-center gap-3">
                    {/* {selectedFacilityLogo && (
                        <div className="flex items-center">
                            <img
                                src={selectedFacilityLogo}
                                alt="Facility Logo"
                                className="h-16 w-16 object-contain"
                                onError={(e) => {
                                    // Hide image if it fails to load
                                    e.currentTarget.style.display = 'none';
                                }}
                            />
                        </div>
                    )} */}
                    {
                        user?.role !== 'admin' && (
                            <button
                                onClick={handleOpenAddPunchModal}
                                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                                Add Manual Punch
                            </button>
                        )
                    }

                    <button
                        onClick={handleExportPDF}
                        disabled={isLoading || records.length === 0 || (user?.role === 'admin' && !selectedFacilityId)}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        title={user?.role === 'admin' && !selectedFacilityId ? 'Please select a facility first' : ''}
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        Export PDF
                    </button>
                </div>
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
                    {/* All filters in one row */}
                    <div className="flex flex-wrap items-end gap-4 mb-4">
                        <div className="flex-1 min-w-[150px]">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Facility
                            </label>
                            <select
                                value={selectedFacilityId}
                                onChange={(e) => {
                                    setSelectedFacilityId(e.target.value);
                                    setRooms([]);
                                }}
                                disabled={user?.role === 'facility'}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                {user?.role === 'facility' ? (
                                    // For facility users, only show their facility (no "Select" option)
                                    facilities.length > 0 ? (
                                        facilities.map((facility) => (
                                            <option key={facility._id} value={facility._id}>
                                                {facility.name}
                                            </option>
                                        ))
                                    ) : (
                                        <option value="">No facility found</option>
                                    )
                                ) : (
                                    // For admin/other users, show all facilities with "All Facilities" option
                                    <>
                                        <option value="">All Facilities</option>
                                        {facilities.map((facility) => (
                                            <option key={facility._id} value={facility._id}>
                                                {facility.name}
                                            </option>
                                        ))}
                                    </>
                                )}
                            </select>
                        </div>
                        {/* Start Date */}
                        <div className="flex-1 min-w-[150px]">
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
                        <div className="flex-1 min-w-[150px]">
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

                        {/* Room Number */}
                        <div className="flex-1 min-w-[150px]">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Room Number
                            </label>
                            <select
                                value={filters.roomNumber || ''}
                                onChange={(e) => handleFilterChange('roomNumber', e.target.value)}
                                disabled={isLoadingRooms || !selectedFacilityId}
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
                    </div>

                    {/* Filter Actions - Reset and Search buttons in one row */}
                    <div className="flex gap-3">
                        <button
                            onClick={handleResetFilters}
                            className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            Reset
                        </button>
                        <button
                            onClick={handleApplyFilters}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            Search
                        </button>
                    </div>
                </div>
            </div>

            {/* Records Table */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <div>
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Manual Attendance Records</h2>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                            Total: {totalRecords} records | Page {currentPage} of {totalPages}
                        </p>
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
                                        {user?.role !== 'staff' && (
                                            <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                                Created By
                                            </th>
                                        )}
                                        {user?.role === 'admin' && (
                                            <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                                Facility Name
                                            </th>
                                        )}
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Date
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Time
                                        </th>

                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Device Type
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Category
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Mode
                                        </th>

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
                                            machineType === 'check in' || machineType === 'check out') ? dateTime.date : '-';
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
                                                {user?.role !== 'staff' && (
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                        {record.createdByName
                                                            ? record.createdByType
                                                                ? `${record.createdByName} (${record.createdByType})`
                                                                : record.createdByName
                                                            : '-'}
                                                    </td>
                                                )}
                                                {user?.role === 'admin' && (
                                                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                        {record.facilityName || '-'}
                                                    </td>
                                                )}
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {displayDate}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {displayTime}
                                                </td>

                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {displayMachineType}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {record.machineFor || 'attendance'}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {record.entryType || '-'}
                                                </td>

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
                                        total={totalRecords}
                                    />
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>

            {/* Add Manual Punch Modal */}
            <Modal
                isOpen={isAddPunchModalOpen}
                onClose={handleCloseAddPunchModal}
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
                                    placeholder="Search or select a room"
                                    disabled={isLoadingPunchRooms}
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
                                                    key={room._id}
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
                message="Once this attendance is submitted it cannot be undone or deleted. Are you sure you want to continue?"
                confirmText={actionType === 'check-in' ? 'Yes, Arrive' : 'Yes, Departure'}
                cancelText="No, Go Back"
                confirmButtonColor={actionType === 'check-in' ? 'blue' : 'red'}
                isLoading={isSubmittingPunch}
            />
        </div>
    );
}
