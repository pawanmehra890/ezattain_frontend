'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { getAttendanceRecords, syncAttendance, type AttendanceRecord, type GetAttendanceRecordsParams } from '@/lib/api/attendance';
import Pagination from '@/components/Pagination';
import Link from 'next/link';
import toast from 'react-hot-toast';

export default function AttendancePage() {
  const router = useRouter();
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalRecords, setTotalRecords] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const isInitialMount = useRef(true);
  const fetchTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isAutoSyncingRef = useRef(false);

  // Filter states
  const [filters, setFilters] = useState<GetAttendanceRecordsParams>({
    startdate: new Date(new Date().setDate(new Date().getDate() - 7)).toISOString().split('T')[0], // Default: 7 days ago
    enddate: new Date().toISOString().split('T')[0], // Default: today
    enrollId: undefined,
    staffNumber: '',
    staffName: '',
    series: '',
    pageNum: 1,
    limit: 15,
    queryPic: 0,
    departmentName: '',
  });

  // Report filter states (for View Report button) - synced with main filters
  const [reportFilters, setReportFilters] = useState({
    enrollId: undefined as number | undefined,
    machineType: '' as string,
    series: '' as string,
    startdate: new Date(new Date().setDate(new Date().getDate() - 7)).toISOString().split('T')[0],
    enddate: new Date().toISOString().split('T')[0],
  });

  // Sync reportFilters dates with main filters
  useEffect(() => {
    setReportFilters(prev => ({
      ...prev,
      startdate: filters.startdate || prev.startdate,
      enddate: filters.enddate || prev.enddate,
    }));
  }, [filters.startdate, filters.enddate]);

  // Auto-sync on mount/refresh
  useEffect(() => {
    autoSyncAndScheduleFetch();
    isInitialMount.current = false;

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

  // Fetch records when page or page size changes (but not on initial mount)
  useEffect(() => {
    if (!isInitialMount.current) {
      fetchRecords();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, pageSize]);

  const fetchRecords = async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Validate dates before making API call
      if (filters.startdate && filters.enddate) {
        const startDate = new Date(filters.startdate);
        const endDate = new Date(filters.enddate);

        if (endDate < startDate) {
          const errorMsg = 'End date must be after start date';
          toast.error(errorMsg);
          setError(errorMsg);
          setIsLoading(false);
          return;
        }
      }

      const params: GetAttendanceRecordsParams = {
        ...filters,
        pageNum: currentPage,
        limit: pageSize,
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
          const sevenDaysAgo = new Date();
          sevenDaysAgo.setDate(today.getDate() - 7);

          setFilters(prev => ({
            ...prev,
            startdate: sevenDaysAgo.toISOString().split('T')[0],
            enddate: today.toISOString().split('T')[0],
          }));

          const errorMsg = 'Date range was invalid. Reset to last 7 days.';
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
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(today.getDate() - 7);

        setFilters(prev => ({
          ...prev,
          startdate: sevenDaysAgo.toISOString().split('T')[0],
          enddate: today.toISOString().split('T')[0],
        }));

        const errorMsg = 'Date range was invalid. Reset to last 7 days.';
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
        const startDate = new Date(filters.startdate);
        const endDate = new Date(filters.enddate);
        if (endDate >= startDate) {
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
    setFilters((prev) => ({
      ...prev,
      [key]: value === '' ? undefined : value,
    }));
  };

  const handleApplyFilters = () => {
    setCurrentPage(1);
    fetchRecords();
  };

  const handleResetFilters = () => {
    const defaultFilters: GetAttendanceRecordsParams = {
      startdate: new Date(new Date().setDate(new Date().getDate() - 7)).toISOString().split('T')[0],
      enddate: new Date().toISOString().split('T')[0],
      enrollId: undefined,
      staffNumber: '',
      staffName: '',
      series: '',
      pageNum: 1,
      limit: 15,
      queryPic: 0,
      departmentName: '',
    };
    setFilters(defaultFilters);
    setReportFilters({
      enrollId: undefined,
      machineType: '',
      series: '',
      startdate: defaultFilters.startdate,
      enddate: defaultFilters.enddate,
    });
    setCurrentPage(1);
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

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Attendance Management</h1>
          <p className="text-gray-600 dark:text-gray-400">View and filter client attendance records</p>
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
            {/* Start Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={filters.startdate || reportFilters.startdate || ''}
                onChange={(e) => {
                  handleFilterChange('startdate', e.target.value);
                  setReportFilters({ ...reportFilters, startdate: e.target.value });
                }}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>

            {/* End Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={filters.enddate || reportFilters.enddate || ''}
                onChange={(e) => {
                  handleFilterChange('enddate', e.target.value);
                  setReportFilters({ ...reportFilters, enddate: e.target.value });
                }}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>

            {/* Enroll ID */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Client Number
              </label>
              <input
                type="number"
                value={filters.enrollId || reportFilters.enrollId || ''}
                onChange={(e) => {
                  const value = e.target.value ? parseInt(e.target.value) : undefined;
                  handleFilterChange('enrollId', value);
                  setReportFilters({ ...reportFilters, enrollId: value });
                }}
                placeholder="Client registration number"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>

            {/* Series (Device Serial Number) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Device Serial Number
              </label>
              <input
                type="text"
                value={filters.series || reportFilters.series || ''}
                onChange={(e) => {
                  handleFilterChange('series', e.target.value);
                  setReportFilters({ ...reportFilters, series: e.target.value });
                }}
                placeholder="Device serial number"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>

            {/* Machine Type (for Report) */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Machine Type (Report)
              </label>
              <select
                value={reportFilters.machineType}
                onChange={(e) => setReportFilters({ ...reportFilters, machineType: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              >
                <option value="">All Types</option>
                <option value="arrival">Arrival</option>
                <option value="departure">Departure</option>
              </select>
            </div>
          </div>

          {/* Filter Actions */}
          <div className="flex gap-3 mt-4">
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
              onClick={() => {
                // Validate required fields
                if (!reportFilters.startdate || !reportFilters.enddate) {
                  toast.error('Please select both start date and end date');
                  return;
                }
                // Build query parameters for the report page
                const params = new URLSearchParams();
                if (reportFilters.startdate) {
                  params.append('startdate', reportFilters.startdate);
                }
                if (reportFilters.enddate) {
                  params.append('enddate', reportFilters.enddate);
                }
                if (reportFilters.enrollId !== undefined && reportFilters.enrollId !== null) {
                  params.append('enrollId', reportFilters.enrollId.toString());
                }
                if (reportFilters.machineType) {
                  params.append('machineType', reportFilters.machineType);
                }
                if (reportFilters.series) {
                  params.append('series', reportFilters.series);
                }
                // Navigate to report page with query params
                router.push(`/attendance/view-report?${params.toString()}`);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              View Report
            </button>
          </div>
        </div>
      </div>

      {/* Records Table */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Attendance Records</h2>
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
                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      S.No.
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Client Name
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Client Number
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Machine Type
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Time
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Mode
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Room Number
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Bed Number
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Device Serial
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
                        <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                          {record.staffName}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          {record.staffNumber}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          {displayMachineType}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          {displayDate}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          {displayTime}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          {getModeLabel(record.mode)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          {record.assignedRoomNumber || '-'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          {record.assignedBedNumber || '-'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          {record.series || '-'}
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
    </div>
  );
}

