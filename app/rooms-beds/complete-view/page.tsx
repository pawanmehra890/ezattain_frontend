'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { getCompleteRoomsData, type CompleteRoomsData, type CompleteRoom, type CompleteRoomBed, type AssignmentHistoryEntry } from '@/lib/api/rooms';
import { setupPDFHeader, addPDFFooter } from '@/lib/utils/pdfHelpers';
import { getMe } from '@/lib/api/employees';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { formatFullDateTimeInTimezone, formatFilenameTimestamp } from '@/lib/utils/timezone';
import { getPermissions } from '@/lib/permissions';
import Pagination from '@/components/Pagination';
import { getShelters, getShelterById, getCurrentShelter, type Shelter } from '@/lib/api/shelters';
import moment from 'moment';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function CompleteRoomsViewPage() {
    const router = useRouter();
    const { user } = useAuth();
  const timezone = useTimezone();
    const permissions = getPermissions(user);
    const [data, setData] = useState<CompleteRoomsData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isExportingPDF, setIsExportingPDF] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(15);
    const [sortField, setSortField] = useState<'roomNumber' | 'bedNumber' | 'floor' | 'status'>('roomNumber');
    const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
    const [filterFloor, setFilterFloor] = useState<string>('all');
    const [shelters, setShelters] = useState<Shelter[]>([]);
    const [selectedShelterId, setSelectedShelterId] = useState<string>('');

    // Fetch shelters on mount
    useEffect(() => {
        const fetchShelters = async () => {
            try {
                const response = await getShelters({ noPagination: true, requireCredentials: true });
                if (response.error) {
                    console.error('Failed to fetch facilities:', response.error);
                } else if (response.data?.data) {
                    const raw = response.data.data as any;
                    const sheltersData: Shelter[] = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
                    setShelters(sheltersData);

                    // For shelter users, find and set their shelter
                    if (user?.role === 'shelter' && user?.name) {
                        const userShelter = sheltersData.find(
                            (shelter) => shelter.name?.toLowerCase() === user.shelterName?.toLowerCase()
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
                let comparison = 0;
                if (sortField === 'floor') {
                    comparison = a.floor - b.floor;
                } else if (sortField === 'status') {
                    // Sort by number of occupied beds descending
                    const aOccupied = a.beds.filter(bed => bed.status === 'occupied').length;
                    const bOccupied = b.beds.filter(bed => bed.status === 'occupied').length;
                    comparison = bOccupied - aOccupied;
                } else {
                    // roomNumber (default)
                    const aNum = extractNumericPart(a.roomNumber);
                    const bNum = extractNumericPart(b.roomNumber);
                    comparison = aNum !== bNum ? aNum - bNum : a.roomNumber.localeCompare(b.roomNumber);
                }
                return sortOrder === 'asc' ? comparison : -comparison;
            })
            .map((room) => ({
                ...room,
                beds: [...room.beds].sort((a, b) => {
                    if (sortField === 'bedNumber') {
                        const result = sortBedNumbers(a.bedNumber, b.bedNumber);
                        return sortOrder === 'asc' ? result : -result;
                    }
                    return sortBedNumbers(a.bedNumber, b.bedNumber);
                }),
            }))
        : [];

    // Precompute flat row data for pagination
    type RowWithHistory = { key: string; room: CompleteRoom; bed: CompleteRoomBed; historyEntry: AssignmentHistoryEntry; hasHistory: true };
    type RowWithoutHistory = { key: string; room: CompleteRoom; bed: CompleteRoomBed; historyEntry: null; hasHistory: false };
    type FlatRow = RowWithHistory | RowWithoutHistory;
    const allRows: FlatRow[] = filteredRooms.flatMap((room) =>
        room.beds.flatMap((bed): FlatRow[] => {
            if (bed.assignmentHistory && bed.assignmentHistory.length > 0) {
                return bed.assignmentHistory.map((historyEntry, historyIndex): RowWithHistory => ({
                    key: `${room.roomId}-${bed.bedNumber}-${historyIndex}`,
                    room,
                    bed,
                    historyEntry,
                    hasHistory: true,
                }));
            }
            return [{
                key: `${room.roomId}-${bed.bedNumber}`,
                room,
                bed,
                historyEntry: null,
                hasHistory: false,
            }];
        })
    );
    const paginatedRows = allRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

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
            setIsExportingPDF(true);
            toast.loading('Generating PDF...', { id: 'pdf-export' });

            if (!filteredRooms || filteredRooms.length === 0) {
                toast.error('No data to export', { id: 'pdf-export' });
                setIsExportingPDF(false);
                return;
            }

            // Create PDF in portrait mode
            const doc = new jsPDF('portrait', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();

            const generatedByName = user?.name || 'Admin';

            // Fetch shelter details and logos for PDF header (admin, shelter, employee)
            let customShelter: Shelter | undefined;
            let adminOrganisationLogo: string | null = null;
            let adminShelterLogo: string | null = null;
            let adminOrganisationName: string | null = null;
            let employeeShelterLogo: string | null = null;
            let employeeOrganisationLogo: string | null = null;
            let employeeOrganisationName: string | null = null;
            let shelterUserLogo: string | null = null;
            let shelterOrganisationName: string | null = null;

            if (user?.role === 'admin' && selectedShelterId) {
                try {
                    const shelterRes = await getShelterById(selectedShelterId);
                    if (shelterRes.data) customShelter = shelterRes.data;
                    const { getShelterLogo } = await import('@/lib/api/logos');
                    const shelterLogoResponse = await getShelterLogo(selectedShelterId);
                    if (shelterLogoResponse.data) {
                        adminOrganisationLogo = (shelterLogoResponse.data as any).organisationLogo || null;
                        adminShelterLogo = shelterLogoResponse.data.logo || shelterLogoResponse.data.file || null;
                        adminOrganisationName = (shelterLogoResponse.data as any).organisationName || null;
                    }
                } catch (error) {
                    console.error('Failed to fetch shelter details/logos for PDF:', error);
                }
            } else if (user?.role === 'shelter' && user?.shelterId) {
                try {
                    const shelterResponse = await getCurrentShelter();
                    if (shelterResponse.data) {
                        customShelter = shelterResponse.data;
                        shelterUserLogo = (shelterResponse.data as any).logo || null;
                        shelterOrganisationName = (shelterResponse.data as any).organisationId?.name || null;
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
                    console.error('Failed to fetch shelter for PDF:', error);
                }
            } else if (user?.role === 'employee' || user?.role === 'staff') {
                try {
                    const meRes = await getMe();
                    if (meRes.data?.shelterId && typeof meRes.data.shelterId === 'object') {
                        const shelterId = meRes.data.shelterId as any;
                        customShelter = shelterId;
                        employeeOrganisationLogo = shelterId.organisationId?.logo || null;
                        employeeShelterLogo = shelterId.logo || null;
                        employeeOrganisationName = shelterId.organisationId?.name || null;
                    }
                    if (!customShelter?.address && meRes.data?.shelterId) {
                        const sid = typeof meRes.data.shelterId === 'object' ? (meRes.data.shelterId as any)._id : meRes.data.shelterId;
                        const shelterRes = await getShelterById(sid);
                        if (shelterRes.data) customShelter = shelterRes.data;
                    }
                } catch (error) {
                    console.error('Failed to fetch employee profile for PDF:', error);
                }
            }

            const { yPos: headerYPos, currentShelter } = await setupPDFHeader({
                doc,
                user,
                reportTitle: 'Complete Rooms & Beds Report',
                pageWidth,
                pageHeight,
                headerY: 30,
                hideAdminLogo: true,
                useShelterLogoOnLeft: user?.role === 'shelter' || user?.role === 'employee' || user?.role === 'staff',
                customLeftLogo: adminOrganisationLogo || employeeOrganisationLogo || shelterUserLogo || null,
                customRightLogo: adminShelterLogo || employeeShelterLogo || shelterUserLogo || adminOrganisationLogo || null,
                customOrganisationName: adminOrganisationName || employeeOrganisationName || shelterOrganisationName || null,
                selectedShelterId: user?.role === 'admin' ? (selectedShelterId || undefined) : undefined,
                customShelter: customShelter || undefined,
            });

            const organizationName = user?.role === 'admin'
                ? 'Ezattain'
                : (currentShelter?.name || 'Ezattain');

            // Report details section - small text (8pt, 5mm spacing)
            let yPos = headerYPos;
            doc.setFontSize(8);
            doc.setFont('helvetica', 'normal');

            doc.text(`Report type: Complete Rooms & Beds Report`, 20, yPos);
            yPos += 5;

            if (data) {
                doc.text(`Total Rooms: ${data.summary.totalRooms} | Total Beds: ${data.summary.totalBeds} | Active: ${data.summary.totalActiveBeds} | Occupied: ${data.summary.totalOccupiedBeds} | Available: ${data.summary.totalAvailableBeds}`, 20, yPos);
                yPos += 5;
            }

            doc.text(`Total Records: ${filteredRooms.reduce((sum, room) => {
                return sum + room.beds.reduce((bedSum, bed) => {
                    if (bed.assignmentHistory && bed.assignmentHistory.length > 0) {
                        return bedSum + bed.assignmentHistory.length;
                    }
                    return bedSum + 1;
                }, 0);
            }, 0)}`, 20, yPos);

            const generatedText = `Generated: ${formatFullDateTimeInTimezone(new Date(), timezone)}`;
            const generatedTextWidth = doc.getTextWidth(generatedText);
            doc.text(generatedText, pageWidth - 20 - generatedTextWidth, yPos);
            yPos += 5;

            doc.text(`Generated by: ${generatedByName}`, 20, yPos);
            yPos += 8;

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
                                    ? formatFullDateTimeInTimezone(historyEntry.assignedAt, timezone)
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

            // Table spans full page width with 10mm margins on each side
            const pageMargin = 10;
            const maxTableWidth = pageWidth - pageMargin * 2;
            const rawWidths = [20, 25, 25, 40, 20, 25, 35];
            const rawSum = rawWidths.reduce((a, b) => a + b, 0);
            const scale = maxTableWidth / rawSum;
            const colWidths = rawWidths.map((w) => Math.round(w * scale * 10) / 10);
            const equalMargin = pageMargin;
            const tableFontSize = 7;

            const columnStyles: Record<number, { cellWidth: number; halign: 'left' | 'center' }> = {};
            colWidths.forEach((w, i) => {
                columnStyles[i] = { cellWidth: w, halign: (i === 0 || i === 4 || i === 5 ? 'center' : 'left') as 'left' | 'center' };
            });

            autoTable(doc, {
                startY: yPos,
                head: [['S.No.', 'Room No.', 'Bed No.', 'Client Name', 'Floor', 'Status', 'Assigned At']],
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
                didParseCell: (data) => {
                    // Status column is index 5
                    if (data.section === 'body' && data.column.index === 5) {
                        const val = String(data.cell.raw || '');
                        if (val === 'Occupied') {
                            data.cell.styles.textColor = [185, 28, 28];
                            data.cell.styles.fillColor = [254, 226, 226];
                        } else if (val === 'Vacant') {
                            data.cell.styles.textColor = [21, 128, 61];
                            data.cell.styles.fillColor = [220, 252, 231];
                        } else if (val === 'Out of Order') {
                            data.cell.styles.textColor = [161, 98, 7];
                            data.cell.styles.fillColor = [254, 249, 195];
                        }
                    }
                },
            });

            // Add Footer with column format
            addPDFFooter(doc, {
                organizationName,
                reportType: 'Complete Rooms & Beds Report',
                format: 'column',
            });

            // Generate filename
            const filename = `complete-rooms-beds-report-${formatFilenameTimestamp(new Date(), timezone)}.pdf`;

            // Save PDF
            doc.save(filename);

            toast.success(`PDF exported successfully! (${tableData.length} records)`, { id: 'pdf-export' });
        } catch (err: any) {
            console.error('PDF export error:', err);
            toast.error('Failed to export PDF: ' + (err?.message || 'Unknown error'), { id: 'pdf-export' });
        } finally {
            setIsExportingPDF(false);
        }
    };

    if (!permissions.canViewRooms) {
        return (
            <div className="text-center py-8">
                <p className="text-gray-600 dark:text-gray-400">You don&apos;t have permission to access this page.</p>
            </div>
        );
    }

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
                        disabled={isExportingPDF || !filteredRooms || filteredRooms.length === 0}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        {isExportingPDF ? 'Generating…' : 'Generate Report'}
                    </button>
                    <button
                        onClick={() => router.push('/rooms-beds')}
                        className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors cursor-pointer"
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
                        <div className="text-2xl font-bold text-green-600 dark:text-green-400">{data.summary.totalAvailableBeds}</div>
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
                                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                                className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Floor</label>
                        <select
                            value={filterFloor}
                            onChange={(e) => { setFilterFloor(e.target.value); setCurrentPage(1); }}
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
                    {/* Table Toolbar */}
                    <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                            <div>
                                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Rooms & Beds</h2>
                                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                                    Total: {allRows.length} records | Page {currentPage} of {Math.ceil(allRows.length / pageSize) || 1}
                                </p>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <label className="text-sm font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">Show:</label>
                                <select
                                    value={pageSize}
                                    onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                                    className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                                >
                                    <option value={15}>15</option>
                                    <option value={25}>25</option>
                                    <option value={50}>50</option>
                                    <option value={100}>100</option>
                                    <option value={200}>200</option>
                                </select>
                                <span className="text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">per page</span>
                                <button
                                    onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
                                    className="flex items-center gap-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-sm hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors cursor-pointer"
                                    title={`Sort direction: ${sortOrder === 'asc' ? 'Ascending' : 'Descending'}`}
                                >
                                    {sortOrder === 'asc' ? '↑' : '↓'} {sortOrder === 'asc' ? 'A→Z' : 'Z→A'}
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full">
                            <thead className="bg-gray-50 dark:bg-gray-900">
                                <tr>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider whitespace-nowrap">
                                        S.No.
                                    </th>
                                    <th
                                        className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider whitespace-nowrap cursor-pointer hover:text-gray-700 dark:hover:text-gray-200 select-none"
                                        onClick={() => { setSortField('roomNumber'); setSortOrder(s => s === 'asc' ? 'desc' : 'asc'); setCurrentPage(1); }}
                                    >
                                        Room No. {sortField === 'roomNumber' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}
                                    </th>
                                    <th
                                        className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider whitespace-nowrap cursor-pointer hover:text-gray-700 dark:hover:text-gray-200 select-none"
                                        onClick={() => { setSortField('bedNumber'); setSortOrder(s => s === 'asc' ? 'desc' : 'asc'); setCurrentPage(1); }}
                                    >
                                        Bed No. {sortField === 'bedNumber' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider whitespace-nowrap">
                                        Client Name
                                    </th>
                                    <th
                                        className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider whitespace-nowrap cursor-pointer hover:text-gray-700 dark:hover:text-gray-200 select-none"
                                        onClick={() => { setSortField('floor'); setSortOrder(s => s === 'asc' ? 'desc' : 'asc'); setCurrentPage(1); }}
                                    >
                                        Floor {sortField === 'floor' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}
                                    </th>
                                    <th
                                        className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider whitespace-nowrap cursor-pointer hover:text-gray-700 dark:hover:text-gray-200 select-none"
                                        onClick={() => { setSortField('status'); setSortOrder(s => s === 'asc' ? 'desc' : 'asc'); setCurrentPage(1); }}
                                    >
                                        Status {sortField === 'status' ? (sortOrder === 'asc' ? '↑' : '↓') : '↕'}
                                    </th>
                                    <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider whitespace-nowrap">
                                        Assigned At
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                {paginatedRows.map((row, index) => {
                                    const serialNumber = (currentPage - 1) * pageSize + index + 1;
                                    const { room, bed, historyEntry, hasHistory } = row;
                                    return (
                                        <tr
                                            key={row.key}
                                            className={`hover:bg-gray-50 dark:hover:bg-gray-700 ${bed.status === 'occupied' ? 'bg-red-50 dark:bg-red-900/10' : 'bg-green-50 dark:bg-green-900/10'}`}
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
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                                                {hasHistory ? (historyEntry!.clientName || '-') : (bed.assignedClientName || bed.assignedUser?.name || '-')}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {room.floor}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                {getStatusBadge(bed.status)}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                                                {hasHistory && historyEntry!.assignedAt
                                                    ? formatFullDateTimeInTimezone(historyEntry!.assignedAt, timezone)
                                                    : '-'}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination */}
                    {allRows.length > 0 && (
                        <Pagination
                            currentPage={currentPage}
                            total={allRows.length}
                            pageSize={pageSize}
                            onPageChange={(page) => setCurrentPage(page)}
                        />
                    )}
                </div>
            )}
        </div>
    );
}

