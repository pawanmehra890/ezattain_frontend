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
import { formatFullDateTimeInTimezone, formatFilenameTimestamp, formatDateTimeInTimezone, formatDateInTimezone, getTodayInTimezone, parseArriveTimeInTimezone } from '@/lib/utils/timezone';
import { formatPhoneNumber } from '@/lib/utils/phone';
import CompanyDropdown from '@/components/CompanyDropdown';
import { type Company } from '@/lib/api/companies';

export default function AttendancePage() {
  const { user } = useAuth();
  const timezone = useTimezone();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isExportingPDF, setIsExportingPDF] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalRecords, setTotalRecords] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const inFlightFetchKeyRef = useRef<string | null>(null);
  const inFlightBedsShelterRef = useRef<string | null>(null);
  const syncStartedRef = useRef(false);
  const lastFetchedShelterRef = useRef<string | null>(null);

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

  // Sort records by latest time (arriveTime/arriveTimeStr), with direction support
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
  const [hasSearched, setHasSearched] = useState(true);

  // State for shelter and bed filters
  const [shelters, setShelters] = useState<Shelter[]>([]);
  // Initialize selectedShelterId from localStorage for shelter/employee users.
  // user from useAuth() is null on the very first render (async hydration), so we
  // read the persisted user object directly so rooms & the initial fetch are correct.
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

  /** Company: header facility or all (empty); admin/shelter: page dropdown */
  const getEffectiveShelterId = useCallback(() => {
    if (user?.role === 'company') return user.shelterId || selectedShelterId || '';
    return selectedShelterId;
  }, [user?.role, user?.shelterId, selectedShelterId]);

  /** Stable key for fetch dedup — company "All Facilities" uses __all__ */
  const getAttendanceScopeKey = useCallback(() => {
    if (user?.role === 'company') return user.shelterId || '__all__';
    return getEffectiveShelterId() || '';
  }, [user?.role, user?.shelterId, getEffectiveShelterId]);

  const fetchShelters = async () => {
    try {
      const response = await getShelters({ noPagination: true });
      if (response.data && response.data.data) {
        const sheltersData: Shelter[] = (Array.isArray(response.data.data) ? response.data.data : [response.data.data])
          .map((s: any) => ({ ...s, _id: s._id || s.id })) as Shelter[];
        setShelters(sheltersData);
      }
    } catch (err) {
      console.error('Failed to fetch facilities:', err);
    }
  };

  // Fetch shelters on mount — only needed for admin (shelter/employee/company use shelterId directly)
  useEffect(() => {
    if (user?.role !== 'shelter' && user?.role !== 'employee' && user?.role !== 'company') {
      fetchShelters();
    }
  }, [user?.role, user?.name, user?.shelterId]);

  // For shelter/employee/company: set selectedShelterId directly from user object on mount
  // For admin: auto-select by shelterId or shelterName once the shelter list loads
  useEffect(() => {
    if (user?.role === 'shelter' || user?.role === 'employee' || user?.role === 'company') {
      if (user?.shelterId && !selectedShelterId) {
        setSelectedShelterId(user.shelterId);
      }
    } else if (shelters.length > 0 && !selectedShelterId) {
      let myShelter: Shelter | undefined;
      if (user?.shelterId) {
        const uid = typeof user.shelterId === 'string' ? user.shelterId : (user.shelterId as any)?._id || (user.shelterId as any)?.id;
        myShelter = shelters.find((s) => s._id === uid || (s as any).id === uid);
      } else if (user?.shelterName) {
        myShelter = shelters.find((s) => s.name === user.shelterName);
      }
      if (myShelter) {
        setSelectedShelterId(myShelter._id);
      }
    }
  }, [shelters, user?.role, user?.shelterId, user?.shelterName]);

  // Fetch rooms and logo when shelter is selected
  useEffect(() => {
    const bedsShelterId = getEffectiveShelterId();

    const fetchRooms = async () => {
      if (!bedsShelterId) {
        setRooms([]);
        setSelectedShelterLogo(null);
        inFlightBedsShelterRef.current = null;
        return;
      }

      if (inFlightBedsShelterRef.current === bedsShelterId) return;
      inFlightBedsShelterRef.current = bedsShelterId;

      setIsLoadingRooms(true);
      try {
        const response = await getAllBeds(bedsShelterId);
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
        if (inFlightBedsShelterRef.current === bedsShelterId) {
          inFlightBedsShelterRef.current = null;
        }
      }
    };

    const fetchShelterLogo = async () => {
      if (!bedsShelterId) {
        setSelectedShelterLogo(null);
        return;
      }

      try {
        const logoResponse = await getShelterLogo(bedsShelterId);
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
    // Fetch facility logo when a shelter is selected (admin dropdown or company header)
    if (bedsShelterId && (user?.role === 'admin' || user?.role === 'shelter' || user?.role === 'employee' || user?.role === 'company')) {
      fetchShelterLogo();
    } else if (!bedsShelterId) {
      setSelectedShelterLogo(null);
    }
  }, [selectedShelterId, user?.shelterId, user?.role, getEffectiveShelterId]);

  // Fetch shelter details for PDF header (admin/company facility picker or header dropdown)
  useEffect(() => {
    const detailsShelterId = getEffectiveShelterId();
    if (!detailsShelterId) {
      setSelectedShelterDetails(null);
      return;
    }
    if (user?.role === 'shelter' || user?.role === 'employee') {
      const shelterFromList = shelters.find((s) => s._id === detailsShelterId);
      setSelectedShelterDetails(shelterFromList || null);
      return;
    }
    const fetchShelterDetails = async () => {
      try {
        const res = await getShelterById(detailsShelterId);
        if (res.data) {
          setSelectedShelterDetails(res.data);
        } else {
          const shelterFromList = shelters.find((s) => s._id === detailsShelterId);
          setSelectedShelterDetails(shelterFromList || null);
        }
      } catch {
        const shelterFromList = shelters.find((s) => s._id === detailsShelterId);
        setSelectedShelterDetails(shelterFromList || null);
      }
    };
    fetchShelterDetails();
  }, [selectedShelterId, user?.shelterId, user?.role, shelters, getEffectiveShelterId]);

  // Company header dropdown: keep page state aligned with auth facility
  useEffect(() => {
    if (user?.role !== 'company') return;
    setSelectedShelterId(user?.shelterId || '');
  }, [user?.shelterId, user?.role]);

  // Fetch when user, facility (incl. company header / all facilities), page, or page size changes
  useEffect(() => {
    if (!user) return;
    const rolesRequiringShelter = ['shelter', 'employee'];
    const effectiveShelterId = getEffectiveShelterId();
    if (rolesRequiringShelter.includes(user.role) && !effectiveShelterId) return;

    const scopeKey = getAttendanceScopeKey();
    const shelterIdForApi =
      user.role === 'company' && !user.shelterId ? undefined : effectiveShelterId || undefined;

    if (lastFetchedShelterRef.current !== scopeKey) {
      inFlightFetchKeyRef.current = null;
      inFlightBedsShelterRef.current = null;
      lastFetchedShelterRef.current = scopeKey;
      if (user.role === 'company') setCurrentPage(1);
    }

    fetchRecords({ shelterIdOverride: shelterIdForApi });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.email, user?.role, user?.shelterId, selectedShelterId, currentPage, pageSize]);

  // sync-now once per browser tab session (also avoids Strict Mode double-fire)
  useEffect(() => {
    if (!user?.email || syncStartedRef.current) return;
    syncStartedRef.current = true;
    syncAttendanceInBackground();
  }, [user?.email]);

  // Filters are applied only when Search button is clicked (handleSearch)

  const fetchRecords = async (overrides?: { sortBy?: string; sortOrder?: 'ASC' | 'DESC'; filtersOverride?: GetAttendanceRecordsParams; shelterIdOverride?: string }) => {
    const effectiveFilters = overrides?.filtersOverride ?? filters;
    const effectiveShelterId =
      overrides?.shelterIdOverride !== undefined
        ? overrides.shelterIdOverride
        : user?.role === 'company' && !user?.shelterId
          ? undefined
          : getEffectiveShelterId() || undefined;
    const scopeKeyForFetch =
      user?.role === 'company' && !effectiveShelterId ? '__all__' : (effectiveShelterId ?? '');
    const fetchKey = [
      scopeKeyForFetch,
      currentPage,
      pageSize,
      overrides?.sortBy ?? sortBy,
      overrides?.sortOrder ?? sortOrder,
      effectiveFilters.startdate,
      effectiveFilters.enddate,
      effectiveFilters.staffName,
      effectiveFilters.roomNumber,
      effectiveFilters.bedNumber,
    ].join('|');

    if (inFlightFetchKeyRef.current === fetchKey) return;
    inFlightFetchKeyRef.current = fetchKey;

    setIsLoading(true);
    setError(null);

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

      // Convert dates from MM-DD-YYYY to YYYY-MM-DD for API (only if user set them)
      const params: any = {
        ...effectiveFilters,
        startdate: effectiveFilters.startdate ? convertDateForAPI(effectiveFilters.startdate) : undefined,
        enddate: effectiveFilters.enddate ? convertDateForAPI(effectiveFilters.enddate) : undefined,
        pageNum: currentPage,
        limit: pageSize,
        shelterId: effectiveShelterId || undefined,
        atten: true,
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
          // Clear invalid dates instead of forcing today's date
          setFilters(prev => ({
            ...prev,
            startdate: undefined,
            enddate: undefined,
          }) as GetAttendanceRecordsParams);

          const errorMsg = 'Date range was invalid. Please select dates again.';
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
        // Clear invalid dates instead of forcing today's date
        setFilters(prev => ({
          ...prev,
          startdate: undefined,
          enddate: undefined,
        }) as GetAttendanceRecordsParams);

        const errorMsg = 'Date range was invalid. Please select dates again.';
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
      if (inFlightFetchKeyRef.current === fetchKey) {
        inFlightFetchKeyRef.current = null;
      }
    }
  };

  /** Fire-and-forget sync-now — no loader, no await, UI does not wait for response. */
  const syncAttendanceInBackground = () => {
    void syncAttendance().catch((err) => {
      console.warn('[Attendance Page] Background sync failed:', err);
    });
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

  const handleApplyFilters = () => {
    setCurrentPage(1);
    setHasSearched(true);
    setCanExport(false);
    fetchRecords();
    // export will be enabled inside fetchRecords when data is loaded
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
      phone: '',
    };
    setFilters(defaultFilters);
    setCurrentPage(1);
    // Preserve shelter ID for shelter/employee users — they can't change it
    const resetShelterId = (user?.role !== 'shelter' && user?.role !== 'employee') ? '' : selectedShelterId;
    if (user?.role !== 'shelter' && user?.role !== 'employee') {
      setSelectedShelterId('');
      setRooms([]);
    }
    setCanExport(false);
    setHasSearched(false);
    // Re-fetch with cleared filters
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

  const getModeDisplayLabel = (mode: number | null | undefined, isManual?: boolean) => {
    // Manual punch-ins have no mode — use the isManual flag from source
    if (isManual) {
      return 'Manual';
    }

    switch (mode) {
      case 1:
        return 'Fingerprint';
      case 8:
        return 'Face';
      case 2:
        return 'Password';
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

  const totalPages = Math.ceil(totalRecords / pageSize);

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

      const pdfShelterId = getEffectiveShelterId() || undefined;

      // Fetch all records without pagination for PDF
      const params: any = {
        ...filters,
        startdate: filters.startdate ? convertDateForAPI(filters.startdate) : undefined,
        enddate: filters.enddate ? convertDateForAPI(filters.enddate) : undefined,
        pageNum: 1,
        limit: 10000, // Large limit to get all records
        shelterId: pdfShelterId,
        atten: true, // Add 'atten' query parameter for attendance page PDF export
        sortBy,
        sortOrder,
      };

      const response = await getAttendanceRecords(params);

      if (response.error) {
        toast.error(response.error, { id: 'pdf-export' });
        setIsExportingPDF(false);
        return;
      }

      let allRecords = response.data?.data?.rows || [];

      // Get shelter name - show actual shelter name if selected
      const selectedShelter = pdfShelterId
        ? shelters.find((s) => s._id === pdfShelterId) || selectedShelterDetails
        : null;

      // For admin/company with a facility: filter records to that shelter only
      if (pdfShelterId && selectedShelter && (user?.role === 'admin' || user?.role === 'company')) {
        allRecords = allRecords.filter((r: AttendanceRecord) => {
          const recShelterId = (r as any).shelterId;
          const recShelterName = r.shelterName;
          const shelterName = selectedShelter.name;
          return (
            (typeof recShelterId === 'string' && recShelterId === pdfShelterId) ||
            (recShelterId && typeof recShelterId === 'object' && recShelterId._id === pdfShelterId) ||
            (recShelterName && shelterName && recShelterName === shelterName)
          );
        });
      }

      if (allRecords.length === 0) {
        toast.error('No records to export', { id: 'pdf-export' });
        setIsExportingPDF(false);
        return;
      }

      // Sort records by time

      const shelterName =
        selectedShelter?.name ||
        selectedShelterDetails?.name ||
        user?.shelterName ||
        (user?.role === 'admin' || user?.role === 'company' ? 'All Facilities' : 'Attendance');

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

      // For employee/staff users: fetch employee profile to get shelter and organisation logos + name
      let employeeShelterLogo: string | null = null; // For RIGHT side
      let employeeOrganisationLogo: string | null = null; // For LEFT side
      let employeeOrganisationName: string | null = null; // Below left logo
      if (user?.role === 'employee' || user?.role === 'staff') {
        try {
          const employeeProfileResponse = await getMe();
          if (employeeProfileResponse.data) {
            const employeeProfile = employeeProfileResponse.data;
            if (employeeProfile.shelterId && typeof employeeProfile.shelterId === 'object') {
              const shelterId = employeeProfile.shelterId as any;
              employeeShelterLogo = shelterId.logo || null;
              employeeOrganisationLogo = shelterId.organisationId?.logo || null;
              employeeOrganisationName = shelterId.organisationId?.name || null;
            }
          }
        } catch (error) {
          console.error('Failed to fetch employee profile for logo:', error);
        }
      }

      // Admin / company: fetch organisation + facility logos when a facility is selected
      let adminOrganisationLogo: string | null = null; // LEFT
      let adminShelterLogo: string | null = selectedShelterLogo; // RIGHT (may already be loaded)
      let adminOrganisationName: string | null = null;
      if ((user?.role === 'admin' || user?.role === 'company') && pdfShelterId) {
        try {
          const shelterLogoResponse = await getShelterLogo(pdfShelterId);
          if (shelterLogoResponse.data) {
            adminOrganisationLogo = (shelterLogoResponse.data as any).organisationLogo || null;
            adminShelterLogo =
              shelterLogoResponse.data.logo || shelterLogoResponse.data.file || selectedShelterLogo || null;
            adminOrganisationName = (shelterLogoResponse.data as any).organisationName || null;
          }
        } catch (error) {
          console.error('Failed to fetch shelter logos for PDF:', error);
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
        reportTitle: 'Attendance Report',
        pageWidth,
        pageHeight,
        headerY: 20,
        hideAdminLogo: true,
        useShelterLogoOnLeft: user?.role === 'shelter' || user?.role === 'employee' || user?.role === 'staff',
        customLeftLogo: adminOrganisationLogo || employeeOrganisationLogo || shelterUserLogo || null,
        customRightLogo: adminShelterLogo || employeeShelterLogo || shelterUserLogo || null,
        customOrganisationName: adminOrganisationName || employeeOrganisationName || shelterOrganisationName || null,
        selectedShelterId: pdfShelterId,
        customShelter: selectedShelterDetails || shelterUserDetails || undefined,
        shelterName: selectedShelterDetails?.name || selectedShelter?.name || user?.shelterName || undefined,
      });

      // Get organization name for footer
      const organizationName = user?.role === 'admin'
        ? 'Ezattain'
        : (currentShelter?.name || selectedShelter?.name || 'Ezattain');

      // Report details section – right-aligned to match table right edge; hide Date Range if not selected
      const rightMargin = 10;
      let yPos = headerYPos;
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');

      const reportTypeText = `Report type: Attendance Report`;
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
        const modeDisplay = getModeDisplayLabel(record.mode, record.isManual);

        const baseRow = [
          index + 1, // Srno
          record.assignedRoomNumber || '-', // Room number
          record.assignedBedNumber || '-', // Bed number
          clientName, // Client Name
        ];

        // Add shelter name for admin users
        // const isAdmin = user?.role === 'admin';
        // if (isAdmin) {
        //   baseRow.push(record.shelterName || '-'); // Shelter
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

      // Max table width (real-PDF style), centered on page
      const isAdmin = user?.role === 'admin';
      const pageMargin = 10;
      const maxTableWidth = pageWidth - pageMargin * 2; // mm
      const rawWidthsAdmin = [15, 22, 22, 40, 22, 20, 22, 20, 25];
      const rawWidthsNonAdmin = [15, 22, 22, 40, 22, 20, 22, 20, 25];
      const rawSum = isAdmin ? rawWidthsAdmin.reduce((a, b) => a + b, 0) : rawWidthsNonAdmin.reduce((a, b) => a + b, 0);
      const scale = maxTableWidth / rawSum;
      const tableWidth = maxTableWidth;
      const equalMargin = pageMargin;

      // Scaled column widths so table fits max width
      const colWidths = isAdmin
        ? rawWidthsAdmin.map((w) => Math.round(w * scale * 10) / 10)
        : rawWidthsNonAdmin.map((w) => Math.round(w * scale * 10) / 10);

      // Prepare headers based on admin role
      const headers = isAdmin
        ? [['Sr. No.', 'Room No.', 'Bed No.', 'Client Name', 'Arrival Date', 'Arrival Time', 'Departure Date', 'Departure Time', 'Mode']]
        : [['Sr. No.', 'Room No.', 'Bed No.', 'Client Name', 'Arrival Date', 'Arrival Time', 'Departure Date', 'Departure Time', 'Mode']];

      // Add table: small text, max width, centered
      const tableFontSize = 7;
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
        tableWidth,
        margin: { left: equalMargin, right: equalMargin, bottom: 25 }, // Reserve bottom so table doesn't overlap footer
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
        alternateRowStyles: {
          fillColor: [255, 255, 255],
        },
        styles: {
          fontSize: tableFontSize,
          cellPadding: 2,
          lineColor: [229, 231, 235],
          lineWidth: 0.5,
          overflow: 'linebreak',
        },
        columnStyles: isAdmin ? columnStylesAdmin : columnStylesNonAdmin,
      });

      // Add Footer with column format
      addPDFFooter(doc, {
        organizationName,
        reportType: 'Attendance Report',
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
      setIsExportingPDF(false);
    }
  };

  return (
    <div>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Attendance</h1>
          <p className="text-gray-600 dark:text-gray-400">View and manage attendance records</p>
        </div>
        <button
          onClick={handleExportPDF}
          disabled={isExportingPDF || !canExport || (user?.role === 'admin' && !selectedShelterId)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          title={user?.role === 'admin' && !selectedShelterId ? 'Please select a shelter first' : 'Export Attendance Report as PDF'}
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
          {/* Client ID */}
          {/* Company filter — admin only */}
          {user?.role === 'admin' && (
            <div className="min-w-[200px] flex-1">
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Company
              </label>
              <CompanyDropdown
                value={selectedCompany?.id}
                onChange={setSelectedCompany}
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
                  if (e.target.value !== '') {
                    setHasSearched(true);
                  }
                }}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm cursor-pointer"
              >
                <option value="">All Facilities</option>
                {shelters.filter((s) => !selectedCompany || s.organisationId === selectedCompany.id).map((shelter) => (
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
              onChange={(e) => handleFilterChange('roomNumber', e.target.value)}
              disabled={isLoadingRooms || !selectedShelterId}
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
          <div className="min-w-[200px] flex-1">
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Device Type
            </label>
            <select
              value={filters.checkIn === true ? 'true' : filters.checkIn === false ? 'false' : ''}
              onChange={(e) => handleFilterChange('checkIn', e.target.value === '' ? undefined : e.target.value === 'true')}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm cursor-pointer"
            >
              <option value="">All Types</option>
              <option value="true">Arrival</option>
              <option value="false">Departure</option>
            </select>
          </div>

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
          <div className="min-w-[140px] flex-1">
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
          <div className="min-w-[130px] flex-1">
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
          <div className="min-w-[130px] flex-1">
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
          <div className="min-w-[130px] flex-1">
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



          {/* Device Type */}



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
                    {user?.role === 'admin' && (
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Facility</th>
                    )}
                    <SortableHeader label="Arrive Date" field="arriveTime" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                    <SortableHeader label="Arrive Time" field="arriveTime" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                    <SortableHeader label="Departure Date" field="arriveTime" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                    <SortableHeader label="Departure Time" field="arriveTime" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Device Type</th>

                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Mode</th>

                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Pass Status</th>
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
                      <tr key={record.id} className={`${record.event === 4 || record.event === 5 ? 'bg-red-50 dark:bg-red-900/20 hover:bg-red-100 dark:hover:bg-red-900/30' : 'hover:bg-gray-50 dark:hover:bg-gray-700'}`}>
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

                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          {getModeDisplayLabel(record.mode, record.isManual)}
                        </td>

                        {/* Pass Status — shown for any record with an active pass */}
                        <td className="px-4 py-3 whitespace-nowrap text-sm">
                          {record.passFlag === 'onTime' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
                              ✓ Pass (On Time)
                            </span>
                          ) : record.passFlag === 'early' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                              ↑ Pass (Early)
                            </span>
                          ) : record.passFlag === 'late' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                              ⚠ Pass (Late)
                            </span>
                          ) : (
                            <span className="text-gray-400 dark:text-gray-600">—</span>
                          )}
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
                    total={totalRecords}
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

