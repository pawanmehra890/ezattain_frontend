'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { getCompleteRoomsData, type CompleteRoomsData, type CompleteRoom, type CompleteRoomBed, type AssignmentHistoryEntry } from '@/lib/api/rooms';
import moment from 'moment';

export default function CompleteRoomsViewPage() {
    const router = useRouter();
    const [data, setData] = useState<CompleteRoomsData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterFloor, setFilterFloor] = useState<string>('all');

    useEffect(() => {
        fetchCompleteData();
    }, []);

    const fetchCompleteData = async () => {
        setIsLoading(true);
        try {
            const response = await getCompleteRoomsData();
            if (response.error) {
                toast.error(response.error);
            } else if (response.data) {
                setData(response.data);
            }
        } catch (error) {
            toast.error('Failed to fetch complete rooms data');
        } finally {
            setIsLoading(false);
        }
    };

    // Get all unique floors
    const floors = data
        ? Array.from(new Set(data.rooms.map((room) => room.floor))).sort((a, b) => a - b)
        : [];

    // Filter rooms
    const filteredRooms = data
        ? data.rooms.filter((room) => {
            const matchesSearch =
                room.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
                room.beds.some(
                    (bed) =>
                        bed.bedNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
                        bed.assignedUser?.name.toLowerCase().includes(searchQuery.toLowerCase())
                );

            const matchesFloor = filterFloor === 'all' || room.floor.toString() === filterFloor;

            return matchesSearch && matchesFloor;
        })
        : [];

    const getStatusBadge = (status: string) => {
        if (status === 'occupied') {
            return (
                <span className="px-2 py-1 text-xs rounded-full bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200">
                    Occupied
                </span>
            );
        }
        return (
            <span className="px-2 py-1 text-xs rounded-full bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200">
                Vacant
            </span>
        );
    };

    return (
        <div>
            <div className="mb-6 flex items-center justify-between">
                <style>
                    {
                        `
                        /* Main CSS file for table header styling */

table thead th {
    background-color: #ff5c1f;
    color: black;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}
                        `
                    }
                </style>
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Complete Rooms & Beds View</h1>
                    <p className="text-gray-600 dark:text-gray-400">View all rooms, beds, and their current status</p>
                </div>
                <button
                    onClick={() => router.push('/rooms-beds')}
                    className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
                >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                    Back to Rooms
                </button>
            </div>

            {/* Summary Cards */}
            {data && (
                <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
                        <div className="text-sm text-gray-600 dark:text-gray-400">Total Rooms</div>
                        <div className="text-2xl font-bold text-gray-900 dark:text-white">{data.summary.totalRooms}</div>
                    </div>
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
                        <div className="text-sm text-gray-600 dark:text-gray-400">Total Beds</div>
                        <div className="text-2xl font-bold text-gray-900 dark:text-white">{data.summary.totalBeds}</div>
                    </div>
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
                        <div className="text-sm text-gray-600 dark:text-gray-400">Active Beds</div>
                        <div className="text-2xl font-bold text-green-600 dark:text-green-400">{data.summary.totalActiveBeds}</div>
                    </div>
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
                        <div className="text-sm text-gray-600 dark:text-gray-400">Occupied Beds</div>
                        <div className="text-2xl font-bold text-red-600 dark:text-red-400">{data.summary.totalOccupiedBeds}</div>
                    </div>
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
                        <div className="text-sm text-gray-600 dark:text-gray-400">Available Beds</div>
                        <div className="text-2xl font-bold text-blue-600 dark:text-blue-400">{data.summary.totalAvailableBeds}</div>
                    </div>
                </div>
            )}

            {/* Filters */}
            <div className="mb-6 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Search</label>
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <svg
                                    className="w-5 h-5 text-gray-400"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                                    />
                                </svg>
                            </div>
                            <input
                                type="text"
                                placeholder="Search by room, bed, or Client Name..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Floor</label>
                        <select
                            value={filterFloor}
                            onChange={(e) => setFilterFloor(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        >
                            <option value="all">All Floors</option>
                            {floors.map((floor) => (
                                <option key={floor} value={floor.toString()}>
                                    Floor {floor}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {/* Table Display */}
            {isLoading ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">Loading complete rooms data...</div>
            ) : filteredRooms.length === 0 ? (
                <div className="text-center py-8 text-gray-500 dark:text-gray-400">No rooms found</div>
            ) : (
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50 dark:bg-gray-900">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                        S.No.
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                        Room Number
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                        Floor
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                        Bed Number
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                        Status
                                    </th>


                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                        Client Name
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                        Assigned At
                                    </th>


                                </tr>
                            </thead>
                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                {(() => {
                                    let serialNumber = 0;
                                    return filteredRooms
                                        .flatMap((room) =>
                                            room.beds.flatMap((bed) => {
                                                // If bed has assignment history, create a row for each history entry
                                                if (bed.assignmentHistory && bed.assignmentHistory.length > 0) {
                                                    return bed.assignmentHistory.map((historyEntry, historyIndex) => {
                                                        serialNumber++;
                                                        return (
                                                            <tr
                                                                key={`${room.roomId}-${bed.bedNumber}-${historyIndex}`}
                                                                className={`hover:bg-gray-50 dark:hover:bg-gray-700 ${bed.status === 'occupied' ? 'bg-red-50 dark:bg-red-900/10' : ''
                                                                    }`}
                                                            >
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                                    {serialNumber}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                                                    {room.roomNumber}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                                    {room.floor}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                                                    {bed.bedNumber}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap">
                                                                    {getStatusBadge(bed.status)}
                                                                </td>

                                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                                                                    {historyEntry.clientName || '-'}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                                                                    {historyEntry.assignedAt
                                                                        ? moment(historyEntry.assignedAt).format('MM/DD/YYYY HH:mm:ss')
                                                                        : '-'}
                                                                </td>

                                                            </tr>
                                                        );
                                                    });
                                                } else {
                                                    // If no assignment history, show one row with bed info and empty history fields
                                                    serialNumber++;
                                                    return (
                                                        <tr
                                                            key={`${room.roomId}-${bed.bedNumber}`}
                                                            className={`hover:bg-gray-50 dark:hover:bg-gray-700 ${bed.status === 'occupied' ? 'bg-red-50 dark:bg-red-900/10' : ''
                                                                }`}
                                                        >
                                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                                {serialNumber}
                                                            </td>
                                                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                                                {room.roomNumber}
                                                            </td>
                                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                                {room.floor}
                                                            </td>
                                                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                                                {bed.bedNumber}
                                                            </td>
                                                            <td className="px-6 py-4 whitespace-nowrap">
                                                                {getStatusBadge(bed.status)}
                                                            </td>
                                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                                                                {bed.assignedClientName || bed.assignedUser?.name || '-'}
                                                            </td>
                                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                                                                -
                                                            </td>
                                                        </tr>
                                                    );
                                                }
                                            })
                                        );
                                })()}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}
        </div>
    );
}

