'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';
import { getAttendanceRecords, type AttendanceRecord, type GetAttendanceRecordsParams } from '@/lib/api/attendance';
import Pagination from '@/components/Pagination';
import Link from 'next/link';
import axiosInstance from '@/lib/api/interceptor';
import { ATTENDANCE_API_CONFIG } from '@/lib/config';

export default function AttendancePage() {
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [totalRecords, setTotalRecords] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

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

  // Sync and fetch records on mount
  useEffect(() => {
    syncAndFetchRecords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch records when page or page size changes (but not during initial sync)
  useEffect(() => {
    // Only fetch if we're not in the middle of syncing (which happens on mount)
    if (!isSyncing) {
      fetchRecords();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPage, pageSize]);

  /**
   * Sync attendance data from live server, then fetch records
   * Step 1: Call Yunatt API from client-side
   * Step 2: POST data to bulk API
   */
  const syncAndFetchRecords = async () => {
    setIsSyncing(true);
    setError(null);

    try {
      console.log('[Attendance Page] Starting sync process...');
      console.log('[Attendance Page] Step 1: Calling Yunatt API directly...');

      // Step 1: Call Yunatt API directly (live URL)
      const today = new Date();
      const month = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`; // YYYY-MM
      const queryParams = new URLSearchParams({
        apiToken: ATTENDANCE_API_CONFIG.API_TOKEN,
        cusId: ATTENDANCE_API_CONFIG.CUSTOMER_ID.toString(),
        month, // Use month parameter format
        pageNum: '1',
        limit: '2000',
      });

      // Call Yunatt API directly (live URL)
      const yunattApiUrl = `${ATTENDANCE_API_CONFIG.BASE_URL}${ATTENDANCE_API_CONFIG.ENDPOINTS.GET_CARD_RECORD}?${queryParams.toString()}`;

      console.log('========================================');
      console.log('[Attendance Page] Calling Yunatt API directly:');
      console.log('Full URL:', yunattApiUrl);
      console.log('Month:', month);
      console.log('========================================');

      // Use plain axios to call external Yunatt API (no auth token needed)
      const yunattResponse = await axios.get(yunattApiUrl);

      console.log('[Attendance Page] Yunatt API response received');
      console.log('[Attendance Page] Response status:', yunattResponse.status);
      console.log('[Attendance Page] Response data result:', yunattResponse.data.result);

      if (yunattResponse.data.result === 500) {
        throw new Error(yunattResponse.data.msg || 'Failed to fetch data from Yunatt API');
      }

      const records = yunattResponse.data.data?.rows || [];
      console.log(`[Attendance Page] Fetched ${records.length} records from Yunatt API`);

      if (records.length === 0) {
        console.log('[Attendance Page] No records to sync');
        // Still fetch existing records
        if (filters.startdate && filters.enddate) {
          const startDate = new Date(filters.startdate);
          const endDate = new Date(filters.enddate);
          if (endDate >= startDate) {
            await fetchRecords();
          }
        }
        setIsSyncing(false);
        return;
      }

      // Log sample record to verify data structure
      if (records.length > 0) {
        console.log('[Attendance Page] Sample record structure:', JSON.stringify(records[0], null, 2));
      }

      // Step 2: POST data to bulk API using axiosInstance (which includes token)
      console.log('[Attendance Page] Step 2: Posting data to bulk API...');
      console.log('[Attendance Page] Records to sync:', records.length);

      const bulkApiUrl = axiosInstance.defaults.baseURL + '/attendance/bulk';
      console.log('========================================');
      console.log('[Attendance Page] Bulk API Details:');
      console.log('Full URL:', bulkApiUrl);
      console.log('Method: POST');
      console.log('Payload format: { rows: [...] }');
      console.log('Records count:', records.length);
      console.log('========================================');

      // Prepare payload in the exact format: { rows: [...] }
      const payload = { rows: records };

      // Log first record to verify structure
      if (records.length > 0) {
        console.log('[Attendance Page] First record in payload:', JSON.stringify(payload.rows[0], null, 2));
      }

      const bulkResponse = await axiosInstance.post<{
        success: boolean;
        message: string;
      }>('/attendance/bulk', payload);

      console.log('[Attendance Page] Bulk API response:', bulkResponse.data);

      if (bulkResponse.data.success) {
        console.log(`[Attendance Page] Sync successful: ${bulkResponse.data.message}`);
      } else {
        console.warn('[Attendance Page] Sync warning:', bulkResponse.data);
      }

      // Step 3: Fetch attendance records from API
      // Only fetch if dates are valid
      if (filters.startdate && filters.enddate) {
        const startDate = new Date(filters.startdate);
        const endDate = new Date(filters.enddate);
        if (endDate >= startDate) {
          await fetchRecords();
        } else {
          console.warn('[Attendance Page] Invalid date range, skipping fetch');
          setError('Please set a valid date range (end date must be after start date)');
        }
      } else {
        await fetchRecords();
      }
    } catch (err: any) {
      console.error('[Attendance Page] Sync error:', err);
      console.error('[Attendance Page] Error details:', {
        message: err?.message,
        response: err?.response?.data,
        status: err?.response?.status,
        statusText: err?.response?.statusText,
        url: err?.config?.url,
        baseURL: err?.config?.baseURL,
      });
      setError(err?.response?.data?.error || err?.message || 'Failed to sync attendance data');
      // Even if sync fails, try to fetch existing records (only if dates are valid)
      if (filters.startdate && filters.enddate) {
        const startDate = new Date(filters.startdate);
        const endDate = new Date(filters.enddate);
        if (endDate >= startDate) {
          await fetchRecords();
        }
      }
    } finally {
      setIsSyncing(false);
    }
  };

  const fetchRecords = async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Validate dates before making API call
      if (filters.startdate && filters.enddate) {
        const startDate = new Date(filters.startdate);
        const endDate = new Date(filters.enddate);

        if (endDate < startDate) {
          setError('End date must be after start date');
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

          setError('Date range was invalid. Reset to last 7 days.');
          // Retry with corrected dates
          setTimeout(() => {
            fetchRecords();
          }, 100);
          return;
        }

        setError(response.error);
        setRecords([]);
        setTotalRecords(0);
      } else if (response.data) {
        setRecords(response.data.data.rows || []);
        setTotalRecords(response.data.data.total || 0);
        setError(null); // Clear any previous errors
      }
    } catch (err: any) {
      const errorMessage = err?.message || err?.response?.data?.error || err?.response?.data?.message || 'Failed to fetch attendance records';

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

        setError('Date range was invalid. Reset to last 7 days.');
        // Retry with corrected dates
        setTimeout(() => {
          fetchRecords();
        }, 100);
        return;
      }

      setError(errorMessage);
      setRecords([]);
      setTotalRecords(0);
    } finally {
      setIsLoading(false);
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

  const totalPages = Math.ceil(totalRecords / pageSize);

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Attendance Management</h1>
          <p className="text-gray-600 dark:text-gray-400">View and filter employee attendance records</p>
        </div>
        <button
          onClick={syncAndFetchRecords}
          disabled={isSyncing || isLoading}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed text-white font-medium rounded-md transition-colors"
        >
          {isSyncing ? (
            <>
              <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Syncing...
            </>
          ) : (
            <>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Refresh & Sync
            </>
          )}
        </button>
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {/* Start Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Start Date *
              </label>
              <input
                type="date"
                required
                value={filters.startdate}
                onChange={(e) => handleFilterChange('startdate', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>

            {/* End Date */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                End Date *
              </label>
              <input
                type="date"
                required
                value={filters.enddate}
                onChange={(e) => handleFilterChange('enddate', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>

            {/* Enroll ID */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Enroll ID
              </label>
              <input
                type="number"
                value={filters.enrollId || ''}
                onChange={(e) => handleFilterChange('enrollId', e.target.value ? parseInt(e.target.value) : undefined)}
                placeholder="Employee registration number"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>

            {/* Staff Number */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Staff Number
              </label>
              <input
                type="text"
                value={filters.staffNumber || ''}
                onChange={(e) => handleFilterChange('staffNumber', e.target.value)}
                placeholder="Employee ID"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>

            {/* Staff Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Staff Name
              </label>
              <input
                type="text"
                value={filters.staffName || ''}
                onChange={(e) => handleFilterChange('staffName', e.target.value)}
                placeholder="Employee name"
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
                value={filters.series || ''}
                onChange={(e) => handleFilterChange('series', e.target.value)}
                placeholder="Device serial number"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>

            {/* Department Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Department Name
              </label>
              <input
                type="text"
                value={filters.departmentName || ''}
                onChange={(e) => handleFilterChange('departmentName', e.target.value)}
                placeholder="Department name"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>

            {/* Query Picture */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Include Photos
              </label>
              <select
                value={filters.queryPic || 0}
                onChange={(e) => handleFilterChange('queryPic', parseInt(e.target.value) as 0 | 1)}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              >
                <option value={0}>No</option>
                <option value={1}>Yes</option>
              </select>
            </div>
          </div>

          {/* Filter Actions */}
          <div className="flex gap-3 mt-4">
            <button
              onClick={handleApplyFilters}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              Apply Filters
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
            <Link
              href="/attendance/report"
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              View Report
            </Link>
          </div>
        </div>
      </div>

      {/* Records Table */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Attendance Records</h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Total: {totalRecords} records | Page {currentPage} of {totalPages}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="text-sm text-gray-700 dark:text-gray-300">Page Size:</label>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(parseInt(e.target.value));
                setCurrentPage(1);
              }}
              className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            >
              <option value={15}>15</option>
              <option value={30}>30</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={2000}>2000 (Max)</option>
            </select>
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
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      ID
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Staff ID
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Staff Name
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Staff Number
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Enroll ID
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Arrive Time
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Type
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Mode
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Event
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Device Serial
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      In/Out
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Department
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Dept ID
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Temperature
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Address
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Location
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Checkpoint
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Remark
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                      Customer ID
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                  {records.map((record) => (
                    <tr key={record.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {record.id}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {record.staffId}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                        {record.staffName}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {record.staffNumber}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {record.enrollId}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {record.arriveTimeStr || record.arriveTime || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                          {getTypeLabel(record.type)}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {getModeLabel(record.mode)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                          {getEventLabel(record.event)}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {record.series || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200">
                          {getInOutLabel(record.inout)}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {record.deptName || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {record.deptId || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {record.temperature ? `${record.temperature}°C` : '-'}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400 max-w-xs truncate" title={record.address || ''}>
                        {record.address || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {record.latitude && record.longitude ? (
                          <span className="text-xs">
                            {parseFloat(record.latitude).toFixed(4)}, {parseFloat(record.longitude).toFixed(4)}
                          </span>
                        ) : '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {record.checkpointId || '-'}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-400 max-w-xs truncate" title={record.remark || ''}>
                        {record.remark || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {record.customerId || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700">
                  {/* <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    onPageChange={setCurrentPage}
                  /> */}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

