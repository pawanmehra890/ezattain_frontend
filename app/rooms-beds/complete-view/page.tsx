'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { getCompleteRoomsData, type CompleteRoomsData, type CompleteRoom, type CompleteRoomBed, type AssignmentHistoryEntry } from '@/lib/api/rooms';
import { getAdminLogo, getShelterLogo } from '@/lib/api/logos';
import { useAuth } from '@/contexts/AuthContext';
import { getShelters, type Shelter } from '@/lib/api/shelters';
import moment from 'moment';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function CompleteRoomsViewPage() {
    const router = useRouter();
    const { user } = useAuth();
    const [data, setData] = useState<CompleteRoomsData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [filterFloor, setFilterFloor] = useState<string>('all');
    const [shelters, setShelters] = useState<Shelter[]>([]);
    const [selectedShelterId, setSelectedShelterId] = useState<string>('');

    // Fetch shelters on mount
    useEffect(() => {
        const fetchShelters = async () => {
            try {
                const response = await getShelters();
                if (response.error) {
                    console.error('Failed to fetch shelters:', response.error);
                } else if (response.data?.data) {
                    const sheltersData = Array.isArray(response.data.data) ? response.data.data : [response.data.data];
                    setShelters(sheltersData);

                    // For shelter users, find and set their shelter
                    if (user?.role === 'shelter' && user?.name) {
                        const userShelter = sheltersData.find(
                            (shelter) => shelter.name.toLowerCase() === user.name.toLowerCase()
                        );
                        if (userShelter?._id) {
                            setSelectedShelterId(userShelter._id);
                        }
                    }
                }
            } catch (error) {
                console.error('Error fetching shelters:', error);
            }
        };
        fetchShelters();
    }, [user?.role, user?.name]);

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

    // Helper function to extract numeric part from room/bed number for sorting
    const extractNumericPart = (str: string): number => {
        const match = str.match(/\d+/);
        return match ? parseInt(match[0], 10) : 0;
    };

    // Helper function to sort bed numbers (handles formats like "101-A", "752-101-A")
    const sortBedNumbers = (a: string, b: string): number => {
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

    // Filter and sort rooms
    const filteredRooms = data
        ? data.rooms
            .filter((room) => {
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
            .sort((a, b) => {
                // Sort by room number (extract numeric part for proper numeric sorting)
                const aNum = extractNumericPart(a.roomNumber);
                const bNum = extractNumericPart(b.roomNumber);
                if (aNum !== bNum) {
                    return aNum - bNum;
                }
                // If numeric parts are equal, sort alphabetically
                return a.roomNumber.localeCompare(b.roomNumber);
            })
            .map((room) => ({
                ...room,
                beds: [...room.beds].sort((a, b) => sortBedNumbers(a.bedNumber, b.bedNumber))
            }))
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

    const handleExportPDF = async () => {
        try {
            setIsLoading(true);
            toast.loading('Generating PDF...', { id: 'pdf-export' });

            if (!filteredRooms || filteredRooms.length === 0) {
                toast.error('No data to export', { id: 'pdf-export' });
                setIsLoading(false);
                return;
            }

            // Helper function to convert image URL to base64
            const convertImageUrlToBase64 = async (imageUrl: string): Promise<string | null> => {
                try {
                    const response = await fetch(imageUrl);
                    const blob = await response.blob();
                    return new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onloadend = () => {
                            const base64String = reader.result as string;
                            resolve(base64String);
                        };
                        reader.onerror = reject;
                        reader.readAsDataURL(blob);
                    });
                } catch (error) {
                    console.error('Failed to convert image URL to base64:', error);
                    return null;
                }
            };

            // Fetch logos based on user role
            let adminLogoBase64: string | null = null;
            let shelterLogoBase64: string | null = null;

            try {
                // Always fetch admin logo for left side
                const adminLogoResponse = await getAdminLogo();
                if (adminLogoResponse.data) {
                    if (adminLogoResponse.data.logo) {
                        adminLogoBase64 = await convertImageUrlToBase64(adminLogoResponse.data.logo);
                    } else if (adminLogoResponse.data.file) {
                        adminLogoBase64 = adminLogoResponse.data.file;
                    }
                }
            } catch (error) {
                console.error('Failed to fetch admin logo:', error);
            }

            // If shelter user, fetch shelter logo for right side
            if (user?.role === 'shelter' && selectedShelterId) {
                try {
                    const shelterLogoResponse = await getShelterLogo(selectedShelterId);
                    if (shelterLogoResponse.data) {
                        if (shelterLogoResponse.data.logo) {
                            shelterLogoBase64 = await convertImageUrlToBase64(shelterLogoResponse.data.logo);
                        } else if (shelterLogoResponse.data.file) {
                            shelterLogoBase64 = shelterLogoResponse.data.file;
                        }
                    }
                } catch (error) {
                    console.error('Failed to fetch shelter logo:', error);
                }
            }

            // Create PDF in portrait mode
            const doc = new jsPDF('portrait', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();

            const generatedByName = user?.name || 'Admin';

            // Header section
            const headerY = 15;
            const leftLogoX = 20;
            const rightLogoX = pageWidth - 20;
            const logoSize = 16;

            // Logo positioning based on user role
            if (user?.role === 'admin') {
                // Admin user: Only admin logo on right side
                if (adminLogoBase64) {
                    try {
                        doc.addImage(adminLogoBase64, 'PNG', rightLogoX - logoSize, headerY - logoSize / 2, logoSize, logoSize);
                    } catch (error) {
                        console.error('Failed to add admin logo to PDF:', error);
                        doc.setDrawColor(200, 200, 200);
                        doc.setLineWidth(0.5);
                        doc.circle(rightLogoX - logoSize / 2, headerY, logoSize / 2, 'S');
                    }
                } else {
                    doc.setDrawColor(200, 200, 200);
                    doc.setLineWidth(0.5);
                    doc.circle(rightLogoX - logoSize / 2, headerY, logoSize / 2, 'S');
                }
            } else {
                // Shelter user: Admin logo on left, Shelter logo on right
                // Add admin logo on left side
                if (adminLogoBase64) {
                    try {
                        doc.addImage(adminLogoBase64, 'PNG', leftLogoX, headerY - logoSize / 2, logoSize, logoSize);
                    } catch (error) {
                        console.error('Failed to add admin logo to PDF:', error);
                        doc.setDrawColor(200, 200, 200);
                        doc.setLineWidth(0.5);
                        doc.circle(leftLogoX + logoSize / 2, headerY, logoSize / 2, 'S');
                    }
                } else {
                    doc.setDrawColor(200, 200, 200);
                    doc.setLineWidth(0.5);
                    doc.circle(leftLogoX + logoSize / 2, headerY, logoSize / 2, 'S');
                }

                // Add shelter logo on right side
                if (shelterLogoBase64) {
                    try {
                        doc.addImage(shelterLogoBase64, 'PNG', rightLogoX - logoSize, headerY - logoSize / 2, logoSize, logoSize);
                    } catch (error) {
                        console.error('Failed to add shelter logo to PDF:', error);
                        doc.setDrawColor(200, 200, 200);
                        doc.setLineWidth(0.5);
                        doc.circle(rightLogoX - logoSize / 2, headerY, logoSize / 2, 'S');
                    }
                } else {
                    doc.setDrawColor(200, 200, 200);
                    doc.setLineWidth(0.5);
                    doc.circle(rightLogoX - logoSize / 2, headerY, logoSize / 2, 'S');
                }
            }

            // Title centered and underlined
            const title = 'Complete Rooms & Beds Report';
            doc.setFontSize(16);
            doc.setFont('helvetica', 'bold');
            const titleWidth = doc.getTextWidth(title);
            const titleX = (pageWidth - titleWidth) / 2;
            doc.text(title, titleX, headerY);

            // Underline the title
            doc.setLineWidth(0.5);
            doc.setDrawColor(0, 0, 0);
            doc.line(titleX, headerY + 2, titleX + titleWidth, headerY + 2);

            // Report details section
            let yPos = headerY + 15;
            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');

            doc.text(`Report type: Complete Rooms & Beds Report`, 20, yPos);
            yPos += 6;

            if (data) {
                doc.text(`Total Rooms: ${data.summary.totalRooms} | Total Beds: ${data.summary.totalBeds} | Active: ${data.summary.totalActiveBeds} | Occupied: ${data.summary.totalOccupiedBeds} | Available: ${data.summary.totalAvailableBeds}`, 20, yPos);
                yPos += 6;
            }

            doc.text(`Total Records: ${filteredRooms.reduce((sum, room) => {
                return sum + room.beds.reduce((bedSum, bed) => {
                    if (bed.assignmentHistory && bed.assignmentHistory.length > 0) {
                        return bedSum + bed.assignmentHistory.length;
                    }
                    return bedSum + 1;
                }, 0);
            }, 0)}`, 20, yPos);

            // Generated timestamp on the same line, aligned right
            const generatedText = `Generated: ${moment().format('MM/DD/YYYY HH:mm:ss')}`;
            const generatedTextWidth = doc.getTextWidth(generatedText);
            doc.text(generatedText, pageWidth - 20 - generatedTextWidth, yPos);
            yPos += 6;

            // Generated by user name
            doc.text(`Generated by: ${generatedByName}`, 20, yPos);
            yPos += 10;

            // Prepare table data - flatten rooms and beds
            const tableData: any[] = [];
            let serialNumber = 0;

            filteredRooms.forEach((room) => {
                room.beds.forEach((bed) => {
                    if (bed.assignmentHistory && bed.assignmentHistory.length > 0) {
                        bed.assignmentHistory.forEach((historyEntry) => {
                            serialNumber++;
                            tableData.push([
                                serialNumber,
                                room.roomNumber,
                                bed.bedNumber,
                                historyEntry.clientName || '-',
                                room.floor,
                                bed.status === 'occupied' ? 'Occupied' : 'Vacant',
                                historyEntry.assignedAt
                                    ? moment(historyEntry.assignedAt).format('MM/DD/YYYY HH:mm:ss')
                                    : '-',
                            ]);
                        });
                    } else {
                        serialNumber++;
                        tableData.push([
                            serialNumber,
                            room.roomNumber,
                            bed.bedNumber,
                            bed.assignedClientName || bed.assignedUser?.name || '-',
                            room.floor,
                            bed.status === 'occupied' ? 'Occupied' : 'Vacant',
                            '-',
                        ]);
                    }
                });
            });

            // Calculate total table width
            // Column widths: S.No. (20), Room No. (25), Bed No. (25), Client Name (40), Floor (20), Status (25), Assigned At (35)
            const totalTableWidth = 20 + 25 + 25 + 40 + 20 + 25 + 35; // Sum of all column widths
            const equalMargin = (pageWidth - totalTableWidth) / 2;

            // Add table
            autoTable(doc, {
                startY: yPos,
                head: [['S.No.', 'Room No.', 'Bed No.', 'Client Name', 'Floor', 'Status', 'Assigned At']],
                body: tableData,
                theme: 'grid',
                headStyles: {
                    fillColor: [249, 250, 251],
                    textColor: [107, 114, 128],
                    fontStyle: 'bold',
                    fontSize: 9,
                    lineColor: [229, 231, 235],
                    lineWidth: 0.5,
                    cellPadding: 3
                },
                bodyStyles: {
                    fillColor: [255, 255, 255],
                    textColor: [75, 85, 99],
                    fontSize: 9,
                    lineColor: [229, 231, 235],
                    lineWidth: 0.5,
                    cellPadding: 3
                },
                alternateRowStyles: {
                    fillColor: [255, 255, 255],
                },
                styles: {
                    fontSize: 9,
                    cellPadding: 3,
                    lineColor: [229, 231, 235],
                    lineWidth: 0.5,
                    overflow: 'linebreak'
                },
                margin: { left: equalMargin, right: equalMargin },
                columnStyles: {
                    0: { cellWidth: 20, halign: 'center' }, // S.No.
                    1: { cellWidth: 25, halign: 'left' }, // Room No.
                    2: { cellWidth: 25, halign: 'left' }, // Bed No.
                    3: { cellWidth: 40, halign: 'left' }, // Client Name
                    4: { cellWidth: 20, halign: 'center' }, // Floor
                    5: { cellWidth: 25, halign: 'center' }, // Status
                    6: { cellWidth: 35, halign: 'left' }, // Assigned At
                },
            });

            // Generate filename
            const filename = `complete-rooms-beds-report-${moment().format('YYYYMMDD-HHmmss')}.pdf`;

            // Save PDF
            doc.save(filename);

            toast.success(`PDF exported successfully! (${tableData.length} records)`, { id: 'pdf-export' });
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
                <div className="flex gap-2">
                    <button
                        onClick={handleExportPDF}
                        disabled={isLoading || !filteredRooms || filteredRooms.length === 0}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        Export PDF
                    </button>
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
                                        Room No.
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                        Bed No.
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400  tracking-wider">
                                        Floor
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
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                                                    {bed.bedNumber}
                                                                </td>
                                                                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                                    {room.floor}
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
                                                            <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                                                {bed.bedNumber}
                                                            </td>
                                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                                {room.floor}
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

