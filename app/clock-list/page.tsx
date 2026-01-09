'use client';

import { useState, useEffect, useRef } from 'react';
import { getManualAttendanceRecords, type AttendanceRecord, type GetAttendanceRecordsParams } from '@/lib/api/attendance';
import { getAllBeds } from '@/lib/api/rooms';
import Pagination from '@/components/Pagination';
import toast from 'react-hot-toast';
import moment from 'moment';

export default function ClockListPage() {
    const [records, setRecords] = useState<AttendanceRecord[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [totalRecords, setTotalRecords] = useState(0);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(15);
    const isInitialMount = useRef(true);

    // Helper function to get date in YYYY-MM-DD format using moment
    const getDateString = (date: Date): string => {
        return moment(date).format('YYYY-MM-DD');
    };

    // Filter states
    const [filters, setFilters] = useState<GetAttendanceRecordsParams>({
        startdate: (() => {
            const date = new Date();
            date.setDate(date.getDate() - 7);
            return getDateString(date);
        })(), // Default: 7 days ago
        enddate: getDateString(new Date()), // Default: today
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
    });

    // State for beds dropdown
    const [beds, setBeds] = useState<string[]>([]);
    const [isLoadingBeds, setIsLoadingBeds] = useState(false);

    // Fetch beds on mount
    useEffect(() => {
        const fetchBeds = async () => {
            setIsLoadingBeds(true);
            try {
                const response = await getAllBeds();
                if (response.error) {
                    console.error('Failed to fetch beds:', response.error);
                } else if (response.data) {
                    // Extract all unique bed numbers from bedrooms array
                    const allBeds: string[] = [];
                    response.data.bedrooms.forEach((bedroom) => {
                        if (bedroom.bedNumber && !allBeds.includes(bedroom.bedNumber)) {
                            allBeds.push(bedroom.bedNumber);
                        }
                    });
                    // Sort bed numbers
                    allBeds.sort();
                    setBeds(allBeds);
                }
            } catch (error) {
                console.error('Error fetching beds:', error);
            } finally {
                setIsLoadingBeds(false);
            }
        };

        fetchBeds();
    }, []);

    // Fetch records on mount
    useEffect(() => {
        fetchRecords();
        isInitialMount.current = false;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Fetch records when page or page size changes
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

            console.log('[Clock List Page] Fetching records with params:', params);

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
            // Format dates to YYYY-MM-DD format
            if (key === 'startdate' || key === 'enddate') {
                if (value === '' || !value) {
                    return { ...prev, [key]: undefined };
                }
                // Ensure date is in YYYY-MM-DD format
                const formattedDate = formatDate(value);
                return { ...prev, [key]: formattedDate || value };
            }
            return {
                ...prev,
                [key]: value === '' ? undefined : value,
            };
        });
    };

    // Helper function to format date as YYYY-MM-DD using moment
    const formatDate = (date: Date | string | undefined): string => {
        if (!date) return '';
        // Use moment to parse and format the date
        const momentDate = moment(date);
        if (!momentDate.isValid()) {
            return '';
        }
        return momentDate.format('YYYY-MM-DD');
    };

    const handleApplyFilters = () => {
        setCurrentPage(1);
        fetchRecords();
    };

    const handleResetFilters = () => {
        const today = new Date();
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(today.getDate() - 7);

        const defaultFilters: GetAttendanceRecordsParams = {
            startdate: getDateString(sevenDaysAgo),
            enddate: getDateString(today),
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
        };
        setFilters(defaultFilters);
        setCurrentPage(1);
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

    return (
        <div>
            <div className="mb-6 flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Clock List</h1>
                    <p className="text-gray-600 dark:text-gray-400">View and filter manual attendance records</p>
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
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                        {/* Start Date */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Start Date
                            </label>
                            <input
                                type="date"
                                value={filters.startdate ? formatDate(filters.startdate) : ''}
                                onChange={(e) => {
                                    const dateValue = e.target.value;
                                    if (dateValue) {
                                        handleFilterChange('startdate', dateValue);
                                    } else {
                                        handleFilterChange('startdate', undefined);
                                    }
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
                                value={filters.enddate ? formatDate(filters.enddate) : ''}
                                onChange={(e) => {
                                    const dateValue = e.target.value;
                                    if (dateValue) {
                                        handleFilterChange('enddate', dateValue);
                                    } else {
                                        handleFilterChange('enddate', undefined);
                                    }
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
                                value={filters.enrollId || ''}
                                onChange={(e) => {
                                    const value = e.target.value ? parseInt(e.target.value) : undefined;
                                    handleFilterChange('enrollId', value);
                                }}
                                placeholder="Client registration number"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            />
                        </div>

                        {/* Machine Type */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Machine Type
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

                        {/* Machine For */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Machine For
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
                        </div>

                        {/* Bed Number */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Bed Number
                            </label>
                            <select
                                value={filters.bedNumber || ''}
                                onChange={(e) => handleFilterChange('bedNumber', e.target.value)}
                                disabled={isLoadingBeds}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                <option value="">All Beds</option>
                                {beds.map((bedNumber) => (
                                    <option key={bedNumber} value={bedNumber}>
                                        {bedNumber}
                                    </option>
                                ))}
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
                                            Client
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Date
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Time
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Bed Number
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Machine Type
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Machine For
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Mode
                                        </th>
                                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                            Entry Type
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
                                                    {record.staffName && record.staffNumber
                                                        ? `${record.staffName} (${record.staffNumber})`
                                                        : record.staffName || record.staffNumber || '-'}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {displayDate}
                                        </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {displayTime}
                                        </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {record.assignedBedNumber || '-'}
                                        </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {displayMachineType}
                                        </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {record.machineFor || 'attendance'}
                                        </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {getModeDisplayLabel(record.mode)}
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
        </div>
    );
}
