'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { getRooms, type Room, type Bed, type GetRoomsFilters } from '@/lib/api/rooms';
import { getShelters, getShelterById, getCurrentShelter, type Shelter } from '@/lib/api/shelters';
import { getShelterLogo } from '@/lib/api/logos';
import { type Company } from '@/lib/api/companies';
import { getPermissions } from '@/lib/permissions';
import { formatFullDateTimeInTimezone, formatFilenameTimestamp } from '@/lib/utils/timezone';
import CompanyDropdown from '@/components/CompanyDropdown';
import Pagination from '@/components/Pagination';
import toast from 'react-hot-toast';
import moment from 'moment';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function NightlyRosterPage() {
    const { user } = useAuth();
    const timezone = useTimezone();
    const permissions = getPermissions(user);

    // Bed rows and pagination state
    const [allBedRows, setAllBedRows] = useState<{ room: Room; bed: Bed }[]>([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(15);
    const [isLoading, setIsLoading] = useState(false);
    const [isExportingPDF, setIsExportingPDF] = useState(false);

    // Filters state
    const [shelters, setShelters] = useState<Shelter[]>([]);
    const [selectedShelterId, setSelectedShelterId] = useState<string>('');
    const [selectedShelterDetails, setSelectedShelterDetails] = useState<Shelter | null>(null);
    const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
    const [filterRoomNumber, setFilterRoomNumber] = useState<string>('');
    const [filterStatus, setFilterStatus] = useState<string>('');

    // Fetch shelters list
    useEffect(() => {
        const fetchShelters = async () => {
            try {
                const response = await getShelters({ noPagination: true });
                if (response.data?.data) {
                    const sheltersData = Array.isArray(response.data.data) ? response.data.data : [];
                    setShelters(sheltersData);
                }
            } catch (error) {
                console.error('Failed to fetch facilities:', error);
            }
        };
        fetchShelters();
    }, []);

    // Synchronize default shelter based on user role
    useEffect(() => {
        if (user?.role === 'company') {
            setSelectedShelterId(user.shelterId || '');
        } else if (user?.shelterId) {
            setSelectedShelterId(user.shelterId);
        }
    }, [user?.shelterId, user?.role]);

    // Fetch shelter details when selected shelter changes (for PDF header & bottom info box)
    useEffect(() => {
        if (!selectedShelterId) {
            setSelectedShelterDetails(null);
            return;
        }
        const fetchDetails = async () => {
            try {
                const res = await getShelterById(selectedShelterId);
                if (res.data) {
                    setSelectedShelterDetails(res.data);
                }
            } catch (error) {
                console.error('Failed to fetch facility details:', error);
            }
        };
        fetchDetails();
    }, [selectedShelterId]);

    // Trigger initial list fetch once shelter details / user session load
    useEffect(() => {
        if (!user) return;
        fetchRosterData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedShelterId, user]);

    // Main fetch data function
    const fetchRosterData = async () => {
        setIsLoading(true);
        try {
            const apiFilters: GetRoomsFilters = {};
            if (selectedShelterId) {
                apiFilters.shelterId = selectedShelterId;
            }
            if (filterRoomNumber.trim()) {
                apiFilters.room = filterRoomNumber.trim();
            }

            if (filterStatus) {
                if (filterStatus === 'Vacant') {
                    apiFilters.status = 'vacant';
                } else if (filterStatus === 'Occupied') {
                    apiFilters.status = 'occupied';
                } else if (filterStatus === 'Out of Order') {
                    apiFilters.status = 'out of order';
                }
            }

            const response = await getRooms({ ...apiFilters, noPagination: true });
            if (response.error) {
                toast.error(response.error);
                setAllBedRows([]);
            } else if (response.data) {
                const fetchedRooms = response.data.data;
                // Flatten all rooms to bed list rows
                const flatBeds = fetchedRooms.flatMap((room) =>
                    room.beds.map((bed) => ({ room, bed }))
                ).filter(({ bed }) => {
                    if (!filterStatus) return true;
                    const bedStatus = bed.status || (bed.isActive ? 'vacant' : 'out of order');
                    if (filterStatus === 'Vacant') return bedStatus === 'vacant';
                    if (filterStatus === 'Occupied') return bedStatus === 'occupied';
                    if (filterStatus === 'Out of Order') return bedStatus === 'out of order';
                    return true;
                });

                // Sort beds by room number first, then by bed letter/number
                const sortedBeds = flatBeds.sort((a, b) => {
                    const roomCompare = a.room.roomNumber.localeCompare(b.room.roomNumber, undefined, { numeric: true });
                    if (roomCompare !== 0) return roomCompare;
                    return a.bed.bedNumber.localeCompare(b.bed.bedNumber, undefined, { numeric: true });
                });

                setAllBedRows(sortedBeds);
                setCurrentPage(1);
            }
        } catch (error) {
            console.error('Failed to load roster:', error);
            toast.error('Failed to fetch nightly signature roster data.');
        } finally {
            setIsLoading(false);
        }
    };

    const handleSearch = () => {
        fetchRosterData();
    };

    const handleReset = () => {
        setSelectedCompany(null);
        setFilterRoomNumber('');
        setFilterStatus('');
        
        if (user?.role === 'admin') {
            setSelectedShelterId('');
            // Trigger fetch without shelter
            setIsLoading(true);
            getRooms({ noPagination: true }).then((response) => {
                if (response.data) {
                    const flatBeds = response.data.data.flatMap((room) => room.beds.map((bed) => ({ room, bed })));
                    setAllBedRows(flatBeds);
                }
                setIsLoading(false);
            });
        } else if (user?.role === 'company') {
            setSelectedShelterId(user.shelterId || '');
            fetchRosterData();
        } else {
            fetchRosterData();
        }
    };

    // Pagination calculations
    const indexOfLastRow = currentPage * pageSize;
    const indexOfFirstRow = indexOfLastRow - pageSize;
    const currentRows = allBedRows.slice(indexOfFirstRow, indexOfLastRow);
    const totalPages = Math.ceil(allBedRows.length / pageSize) || 1;

    // HIGH FIDELITY PDF ROSTER EXPORT
    const handleExportPDF = async () => {
        if (allBedRows.length === 0) {
            toast.error('No roster records to export.');
            return;
        }

        setIsExportingPDF(true);
        const pdfToast = toast.loading('Generating signature roster PDF...', { id: 'roster-pdf' });

        try {
            // Fetch shelter logo / organisation details
            let shelterLogoUrl: string | null = null;
            let organisationLogoUrl: string | null = null;
            let currentShelterDetails = selectedShelterDetails;

            if (selectedShelterId) {
                try {
                    const logoRes = await getShelterLogo(selectedShelterId);
                    if (logoRes.data) {
                        shelterLogoUrl = logoRes.data.logo || logoRes.data.file || null;
                        organisationLogoUrl = (logoRes.data as any).organisationLogo || null;
                    }
                } catch (logoErr) {
                    console.error('Failed to load logos for PDF export:', logoErr);
                }
            }

            // A4 Portrait dimensions: 210 x 297 mm
            const doc = new jsPDF('portrait', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();
            const margin = 10;
            const tableWidth = pageWidth - margin * 2;

            // Date calculations
            const printDateStr = moment().format('MM/DD/YYYY');
            const generatedDateTime = moment().format('MM/DD/YYYY hh:mm A');

            // Draw custom header elements per page inside autoTable hooks or manual loop
            const totalPdfPages = Math.ceil(allBedRows.length / 22) || 1; // estimate rows per page

            // Map all beds rows to array format
            const tableBody = allBedRows.map((item, index) => {
                const { room, bed } = item;
                const locationDetails = `FLOOR ${room.floor || '-'}`;
                const unitBed = bed.bedNumber || '-';
                const isOccupied = bed.status === 'occupied' || bed.assignedUserId;
                const status = isOccupied ? 'Occupied' : 'Available';
                const clientName = isOccupied ? (bed.assignedClientName || bed.assignedUser?.name || '-') : '-';
                const caresId = isOccupied ? (bed.assignedUser?.staffNumber || '-') : '-';
                const attendance = isOccupied ? 'Pass' : ''; // Default occupied beds as 'Pass' to match signature roster pattern

                return [
                    locationDetails,
                    unitBed,
                    status,
                    clientName,
                    caresId,
                    attendance,
                    '_______________________' // Sign Line
                ];
            });

            autoTable(doc, {
                head: [['Location Details', 'Unit/Bed', 'Status', 'Client Name', 'CARES ID', 'Attendance', 'Signature']],
                body: tableBody,
                theme: 'grid',
                startY: 55, // Leaves space on top for high-fidelity custom header
                margin: { left: margin, right: margin, bottom: 42 }, // Leaves space at bottom for facility metadata card
                headStyles: {
                    fillColor: [31, 41, 55], // charcoal/dark gray header
                    textColor: [255, 255, 255],
                    fontStyle: 'bold',
                    fontSize: 7.5,
                    halign: 'center',
                    valign: 'middle',
                    lineColor: [229, 231, 235],
                    lineWidth: 0.2
                },
                bodyStyles: {
                    fontSize: 7.5,
                    textColor: [55, 65, 81],
                    lineColor: [229, 231, 235],
                    lineWidth: 0.2,
                    cellPadding: 3
                },
                columnStyles: {
                    0: { cellWidth: 26, halign: 'center' }, // Location
                    1: { cellWidth: 20, halign: 'center' }, // Bed
                    2: { cellWidth: 20, halign: 'center' }, // Status
                    3: { cellWidth: 42, halign: 'left' },   // Name
                    4: { cellWidth: 22, halign: 'center' }, // CARES ID
                    5: { cellWidth: 20, halign: 'center' }, // Attendance
                    6: { cellWidth: 40, halign: 'center' }  // Signature
                },
                didDrawPage: (data) => {
                    const currentPageIndex = data.pageNumber;
                    
                    // --- HIGH-FIDELITY TOP HEADER SECTION ---
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(14);
                    doc.setTextColor(31, 41, 55);
                    
                    // Custom Department Title
                    doc.text('Nightly Signature Roster', margin, 18);
                    
                    // Subtext Logo label
                    doc.setFontSize(7.5);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(107, 114, 128);
                    doc.text('Department of Homeless Services', margin, 22.5);

                    // Page number tracker (e.g. 1 of 5)
                    const pageText = `${currentPageIndex} of ${totalPdfPages}`;
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(55, 65, 81);
                    doc.setFontSize(8);
                    doc.text(pageText, pageWidth - margin - doc.getTextWidth(pageText), 15);

                    // Print date timestamp
                    const stampText = `Generated: ${generatedDateTime}`;
                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(6.5);
                    doc.setTextColor(156, 163, 175);
                    doc.text(stampText, pageWidth - margin - doc.getTextWidth(stampText), 19);

                    // Draw thin separator line
                    doc.setDrawColor(229, 231, 235);
                    doc.setLineWidth(0.4);
                    doc.line(margin, 25, pageWidth - margin, 25);

                    // Sign-off signature fields
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(7.5);
                    doc.setTextColor(55, 65, 81);
                    
                    doc.text('Staff Person Name: _______________________', margin, 32);
                    doc.text('Supervisor Name: _______________________', margin + 70, 32);
                    doc.text('Time: _______________________', margin + 140, 32);

                    doc.text('Facility Name: ' + (currentShelterDetails?.name || 'All Managed Facilities'), margin, 39);
                    doc.text('Night Of: ' + printDateStr, margin + 140, 39);

                    doc.line(margin, 43, pageWidth - margin, 43);

                    // --- HIGH-FIDELITY BOTTOM METADATA GRID CARD ---
                    const boxY = pageHeight - 34;
                    const boxHeight = 22;

                    // Fill Card Background (sleek gray panel)
                    doc.setFillColor(249, 250, 251);
                    doc.rect(margin, boxY, tableWidth, boxHeight, 'F');
                    
                    // Draw outer border
                    doc.setDrawColor(209, 213, 219);
                    doc.setLineWidth(0.3);
                    doc.rect(margin, boxY, tableWidth, boxHeight, 'S');

                    // Inner Grid divider lines
                    doc.line(margin + 58, boxY, margin + 58, boxY + boxHeight);
                    doc.line(margin + 120, boxY, margin + 120, boxY + boxHeight);

                    // Grid cell titles & values
                    doc.setFontSize(6.5);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(107, 114, 128);
                    
                    // Cell 1: Facility Details
                    doc.text('Facility Name:', margin + 3, boxY + 5);
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(31, 41, 55);
                    doc.setFontSize(8);
                    doc.text(currentShelterDetails?.name || 'N/A', margin + 3, boxY + 10);
                    
                    doc.setFontSize(6.5);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(107, 114, 128);
                    doc.text('Facility Address:', margin + 3, boxY + 15);
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(55, 65, 81);
                    doc.setFontSize(7);
                    doc.text(currentShelterDetails?.address || 'N/A', margin + 3, boxY + 19);

                    // Cell 2: Roster Details
                    doc.setFontSize(6.5);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(107, 114, 128);
                    doc.text('Roster Status:', margin + 61, boxY + 5);
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(16, 185, 129); // green status
                    doc.setFontSize(8);
                    doc.text('New / Active', margin + 61, boxY + 10);

                    doc.setFontSize(6.5);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(107, 114, 128);
                    doc.text('Roster Generated Date:', margin + 61, boxY + 15);
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(55, 65, 81);
                    doc.setFontSize(7.5);
                    doc.text(printDateStr, margin + 61, boxY + 19);

                    // Cell 3: Dates Info
                    doc.setFontSize(6.5);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(107, 114, 128);
                    doc.text('Night Of:', margin + 123, boxY + 5);
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(31, 41, 55);
                    doc.setFontSize(8);
                    doc.text(printDateStr, margin + 123, boxY + 10);

                    doc.setFontSize(6.5);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(107, 114, 128);
                    doc.text('Print Date:', margin + 123, boxY + 15);
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(55, 65, 81);
                    doc.setFontSize(7.5);
                    doc.text(printDateStr, margin + 123, boxY + 19);

                    // Footer brand notice
                    doc.setFontSize(6.5);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(156, 163, 175);
                    doc.text('Ezattain Signature Roster Renders • DHSRegistered Signature Forms', margin, pageHeight - 6);
                }
            });

            // Save the generated document
            const filenameStr = `nightly-signature-roster-${printDateStr.replace(/\//g, '-')}-${formatFilenameTimestamp(new Date(), timezone)}.pdf`;
            doc.save(filenameStr);
            toast.success('Roster PDF exported successfully!', { id: 'roster-pdf' });
        } catch (error: any) {
            console.error('PDF Export Error:', error);
            toast.error('Failed to export signature roster PDF: ' + (error?.message || 'Unknown error'), { id: 'roster-pdf' });
        } finally {
            setIsExportingPDF(false);
        }
    };

    return (
        <div>
            {/* Header section with Top Action PDF Export Button */}
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Nightly Signature Roster</h1>
                    <p className="text-gray-600 dark:text-gray-400">Generate nightly signature checklists for evening bed occupancy checks</p>
                </div>
                <div>
                    <button
                        onClick={handleExportPDF}
                        disabled={isExportingPDF || allBedRows.length === 0}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        {isExportingPDF ? 'Generating…' : 'Export PDF'}
                    </button>
                </div>
            </div>

            {/* Premium 4-Column Grid Filters Section */}
            <div className="mb-6 bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 items-end">
                    {/* Company Dropdown (Admin only) */}
                    {user?.role === 'admin' && (
                        <div className="w-full">
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Company
                            </label>
                            <CompanyDropdown
                                value={selectedCompany?.id}
                                onChange={(company) => {
                                    setSelectedCompany(company);
                                    setSelectedShelterId('');
                                }}
                                placeholder="All Companies"
                            />
                        </div>
                    )}

                    {/* Facility / Shelter Selector (Admin or Company users) */}
                    {(user?.role === 'admin' || user?.role === 'company') && (
                        <div className="w-full">
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Facility
                            </label>
                            <select
                                value={selectedShelterId}
                                onChange={(e) => setSelectedShelterId(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm h-10 cursor-pointer"
                            >
                                <option value="">All Facilities</option>
                                {shelters
                                    .filter((s) => !selectedCompany || s.companyId === selectedCompany.id || s.organisationId === selectedCompany.id)
                                    .map((shelter, i) => (
                                        <option key={shelter._id || i} value={shelter._id}>
                                            {shelter.name}
                                        </option>
                                    ))}
                            </select>
                        </div>
                    )}

                    {/* Room Number input */}
                    <div className="w-full">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Room Number
                        </label>
                        <input
                            type="text"
                            placeholder="Room Number"
                            value={filterRoomNumber}
                            onChange={(e) => setFilterRoomNumber(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm h-10"
                        />
                    </div>

                    {/* Bed Status Dropdown */}
                    <div className="w-full">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Bed Status
                        </label>
                        <select
                            value={filterStatus}
                            onChange={(e) => setFilterStatus(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm h-10 cursor-pointer"
                        >
                            <option value="">All Statuses</option>
                            <option value="Vacant">Available</option>
                            <option value="Occupied">Occupied</option>
                            <option value="Out of Order">Out of Order</option>
                        </select>
                    </div>

                    {/* Action Buttons row (Search & Reset aligned to h-10 grid) */}
                    <div className="flex items-center gap-2 h-10 sm:col-span-2 md:col-span-1 lg:col-span-1">
                        <button
                            onClick={handleSearch}
                            className="inline-flex items-center justify-center gap-2 px-4 bg-[#ff2d78] hover:bg-[#e0266a] text-white text-sm font-medium rounded-md h-10 transition-colors cursor-pointer"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            Search
                        </button>
                        <button
                            onClick={handleReset}
                            className="inline-flex items-center justify-center gap-2 px-4 border border-gray-300 dark:border-gray-600 rounded-md text-sm font-medium text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 h-10 transition-colors cursor-pointer"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            Reset
                        </button>
                    </div>
                </div>
            </div>

            {/* Roster Preview Table Panel */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Roster Preview</h2>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                                Showing {allBedRows.length} beds inside facility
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
                                <option value={30}>30</option>
                                <option value={50}>50</option>
                                <option value={100}>100</option>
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
                                className="animate-spin h-8 w-8 mx-auto mb-2 text-blue-600"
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
                            Loading nightly signature roster data...
                        </div>
                    ) : allBedRows.length === 0 ? (
                        <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                            No beds found. Select a Facility or adjust filter options.
                        </div>
                    ) : (
                        <>
                            <table className="w-full min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                                <thead className="bg-gray-50 dark:bg-gray-900">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">S.No.</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Location Details</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Unit/Bed</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Client Name</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">CARES ID</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Attendance</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Signature Space</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                    {currentRows.map((item, index) => {
                                        const { room, bed } = item;
                                        const isOccupied = bed.status === 'occupied' || bed.assignedUserId;
                                        const clientName = isOccupied ? (bed.assignedClientName || bed.assignedUser?.name || '-') : '-';
                                        const caresId = isOccupied ? (bed.assignedUser?.staffNumber || '-') : '-';
                                        const displayIndex = indexOfFirstRow + index + 1;

                                        return (
                                            <tr key={`${room.id || room.roomNumber}-${bed.bedNumber}`} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {displayIndex}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white font-medium">
                                                    FLOOR {room.floor || '-'}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {bed.bedNumber}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm">
                                                    {isOccupied ? (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300">
                                                            Occupied
                                                        </span>
                                                    ) : bed.status === 'out of order' ? (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300">
                                                            Out of Order
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
                                                            Available
                                                        </span>
                                                    )}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                                    {clientName}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {caresId}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                    {isOccupied ? (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300">
                                                            Pass
                                                        </span>
                                                    ) : '-'}
                                                </td>
                                                <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-400 font-mono select-none">
                                                    ___________________
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>

                            {/* Pagination component */}
                            {totalPages > 1 && (
                                <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700">
                                    <Pagination
                                        currentPage={currentPage}
                                        totalPages={totalPages}
                                        onPageChange={setCurrentPage}
                                        pageSize={pageSize}
                                        total={allBedRows.length}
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
