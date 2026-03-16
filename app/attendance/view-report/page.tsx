'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { getAttendanceReport, type AttendanceReportRecord, type GetAttendanceReportParams } from '@/lib/api/attendance';
import Link from 'next/link';
import toast from 'react-hot-toast';

function ViewAttendanceReportContent() {
    const searchParams = useSearchParams();
    const [records, setRecords] = useState<AttendanceReportRecord[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Get parameters from URL
    const enrollId = searchParams.get('enrollId');
    const machineType = searchParams.get('machineType');
    const series = searchParams.get('series');
    const startdate = searchParams.get('startdate');
    const enddate = searchParams.get('enddate');

    useEffect(() => {
        // Only fetch if we have required parameters
        if (startdate && enddate) {
            fetchReport();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [enrollId, machineType, series, startdate, enddate]);

    const fetchReport = async () => {
        if (!startdate || !enddate) {
            toast.error('Start date and end date are required');
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const params: GetAttendanceReportParams = {
                enrollId: enrollId ? parseInt(enrollId) : undefined,
                machineType: machineType || undefined,
                series: series || undefined,
                startdate: startdate,
                enddate: enddate,
            };

            const response = await getAttendanceReport(params);

            if (response.error) {
                setError(response.error);
                setRecords([]);
                toast.error(response.error);
            } else if (response.data) {
                // Ensure rows is always an array
                const rows = Array.isArray(response.data.rows) ? response.data.rows : [];
                setRecords(rows);
                toast.success(`Found ${response.data.total || rows.length} records`);
            } else {
                setRecords([]);
                setError('No data received from server');
            }
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : 'Failed to fetch attendance report';
            setError(errorMsg);
            setRecords([]);
            toast.error(errorMsg);
        } finally {
            setLoading(false);
        }
    };

    const parseArriveTime = (arriveTimeStr: string | undefined, arriveTime: string | undefined) => {
        if (!arriveTimeStr) {
            return { date: '-', time: '-' };
        }

        // Check if it contains time (format: "YYYY-MM-DD HH:mm:ss")
        if (arriveTimeStr.includes(' ')) {
            const [date, time] = arriveTimeStr.split(' ');
            return { date, time: time || '-' };
        }

        // If only date (format: "YYYY-MM-DD")
        return { date: arriveTimeStr, time: '-' };
    };

    const getModeLabel = (mode: number | undefined) => {
        if (mode === undefined) return '-';
        const modes: { [key: number]: string } = {
            0: 'Fingerprint',
            1: 'Card',
            2: 'Password',
        };
        return modes[mode] || `Mode ${mode}`;
    };

    return (
        <div>
            <div className="mb-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Attendance Report</h1>
                        <p className="text-gray-600 dark:text-gray-400">View filtered attendance records</p>
                    </div>
                    <Link
                        href="/attendance"
                        className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors cursor-pointer"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                        </svg>
                        Back to Attendance
                    </Link>
                </div>
            </div>

            {error && (
                <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
                    <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
                </div>
            )}

            {/* Report Table */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Attendance Report</h2>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Total: {records.length} records</p>
                </div>

                <div className="overflow-x-auto">
                    {loading ? (
                        <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                            <svg className="animate-spin h-8 w-8 mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                            Loading report...
                        </div>
                    ) : records.length === 0 ? (
                        <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                            No records found. Try adjusting your filters.
                        </div>
                    ) : (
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
                                {Array.isArray(records) && records.length > 0 ? records.map((record, index) => {
                                    const recordMachineType = record.machineType || '';
                                    const dateTime = parseArriveTime(record.arriveTimeStr, record.arriveTime);

                                    // Show date/time based on machine type
                                    const displayDate = (recordMachineType === 'arrival' || recordMachineType === 'departure') ? dateTime.date : '-';
                                    const displayTime = (recordMachineType === 'arrival' || recordMachineType === 'departure') ? dateTime.time : '-';
                                    const displayMachineType = recordMachineType || '-';

                                    // Show bed/room assignment data directly
                                    const displayRoomNumber = record.assignedRoomNumber || '-';
                                    const displayBedNumber = record.assignedBedNumber || '-';

                                    return (
                                        <tr key={record.id || index} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {index + 1}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                                {record.staffName || '-'}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {record.staffNumber || '-'}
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
                                                {displayRoomNumber}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {displayBedNumber}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {record.series || '-'}
                                            </td>
                                        </tr>
                                    );
                                }) : (
                                    <tr>
                                        <td colSpan={10} className="px-4 py-3 text-center text-sm text-gray-500 dark:text-gray-400">
                                            No records to display
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function ViewAttendanceReportPage() {
    return (
        <Suspense fallback={
            <div className="flex items-center justify-center min-h-screen">
                <div className="text-center">
                    <svg className="animate-spin h-8 w-8 mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    <p className="text-gray-600 dark:text-gray-400">Loading...</p>
                </div>
            </div>
        }>
            <ViewAttendanceReportContent />
        </Suspense>
    );
}

