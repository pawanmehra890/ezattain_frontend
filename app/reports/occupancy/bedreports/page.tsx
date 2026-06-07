"use client";

import { Download, BedDouble, CheckCircle, AlertTriangle, FileText } from "lucide-react";
import { useState, useEffect } from "react";
import { getCompleteRoomsData, type CompleteRoomsData, type CompleteRoom, type CompleteRoomBed, type AssignmentHistoryEntry } from '@/lib/api/rooms';
import { getShelters, type Shelter } from '@/lib/api/shelters';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { formatFullDateTimeInTimezone, formatFilenameTimestamp } from '@/lib/utils/timezone';
import { getPermissions } from '@/lib/permissions';
import { setupPDFHeader, addPDFFooter } from '@/lib/utils/pdfHelpers';
import { getShelterLogo } from '@/lib/api/logos';
import toast from 'react-hot-toast';
import moment from 'moment';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

const BedsReport = () => {
    const { user } = useAuth();
  const timezone = useTimezone();
    const permissions = getPermissions(user);
    const [data, setData] = useState<CompleteRoomsData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isExportingPDF, setIsExportingPDF] = useState(false);
    const [shelters, setShelters] = useState<Shelter[]>([]);

    // Filters
    const [selectedShelter, setSelectedShelter] = useState("all");
    const [selectedStatus, setSelectedStatus] = useState("all");

    const isAdmin = user?.role === 'admin';

    useEffect(() => {
        fetchCompleteData();
    }, [selectedShelter]);

    // Fetch shelters list for admin dropdown only
    useEffect(() => {
        if (!isAdmin) return;
        fetchShelters();
    }, [isAdmin]);

    // Set selectedShelter from user context for non-admin roles (shelter, staff)
    useEffect(() => {
        if (!isAdmin && user?.role !== 'company' && user?.shelterId) {
            setSelectedShelter(user.shelterId);
        }
    }, [isAdmin, user?.role, user?.shelterId]);

    const fetchCompleteData = async () => {
        setIsLoading(true);
        try {
            const shelterId = isAdmin
                ? (selectedShelter === 'all' ? undefined : selectedShelter)
                : (user?.role === 'company'
                    ? (selectedShelter === 'all' ? undefined : selectedShelter)
                    : (selectedShelter !== 'all' ? selectedShelter : user?.shelterId));
            const response = await getCompleteRoomsData(shelterId);
            if (response.error) {
                toast.error(response.error);
            } else if (response.data) {
                setData(response.data);
            }
        } catch (error) {
            toast.error('Failed to fetch beds data');
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    };

    const fetchShelters = async () => {
        try {
            const response = await getShelters({ noPagination: true, requireCredentials: true });
            if (response.data?.data) {
                const sheltersData: Shelter[] = Array.isArray(response.data.data) ? response.data.data as Shelter[] : [response.data.data as Shelter];
                setShelters(sheltersData);
            }
        } catch (error) {
            console.error('Error fetching facilities:', error);
        }
    };

    // Flatten and filter data
    // Filter data hierarchy
    const filteredRooms = data ? data.rooms.map(room => ({
        ...room,
        beds: room.beds.filter(bed => {
            // Status filter
            if (selectedStatus !== "all") {
                if (selectedStatus === 'occupied' && bed.status !== 'occupied') return false;
                if (selectedStatus === 'available' && bed.status !== 'vacant') return false;
                if (selectedStatus === 'out-of-order' && bed.status !== 'out of order') return false;
            }
            return true;
        })
    })).filter(room => room.beds.length > 0) : [];

    const getStatusBadge = (status: string) => {
        switch (status) {
            case "occupied":
                return <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">Occupied</span>;
            case "vacant":
            case "available":
                return <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">Vacant</span>;
            case "out of order":
            case "out-of-order":
                return <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">Out of Order</span>;
            default:
                return <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400">{status}</span>;
        }
    };

    const handleExportPDF = async () => {
        setIsExportingPDF(true);
        try {
            toast.loading('Generating PDF...', { id: 'pdf-export' });

            if (!filteredRooms || filteredRooms.length === 0) {
                toast.error('No data to export', { id: 'pdf-export' });
                return;
            }

            const doc = new jsPDF('portrait', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();

            const generatedByName = user?.name || 'Admin';

            // Org logo for shelter users
            let customLeftLogo: string | null = null;
            if (user?.role === 'shelter') {
                try {
                    const logoRes = await getShelterLogo(user?.shelterId);
                    customLeftLogo = logoRes.data?.organisationLogo || null;
                } catch { /* non-fatal */ }
            }

            // Setup PDF header
            const { yPos: headerYPos, currentShelter } = await setupPDFHeader({
                doc,
                user,
                reportTitle: 'Complete Rooms & Beds Report',
                pageWidth,
                pageHeight,
                headerY: 30,
                selectedShelterId: selectedShelter !== 'all' ? selectedShelter : undefined,
                customLeftLogo,
            });

            // Get organization name for footer
            const organizationName = user?.role === 'admin'
                ? 'Ezattain'
                : (currentShelter?.name || 'Ezattain');

            let yPos = headerYPos;
            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');

            doc.text(`Report type: Complete Rooms & Beds Report`, 20, yPos);
            yPos += 6;

            if (data) {
                doc.text(`Total Rooms: ${data.summary.totalRooms} | Total Beds: ${data.summary.totalBeds} | Active: ${data.summary.totalActiveBeds ?? '-'} | Occupied: ${data.summary.totalOccupiedBeds} | Vacant: ${data.summary.totalAvailableBeds}`, 20, yPos);
                yPos += 6;
            }

            const generatedText = `Generated: ${formatFullDateTimeInTimezone(new Date(), timezone)}`;
            const generatedTextWidth = doc.getTextWidth(generatedText);
            doc.text(generatedText, pageWidth - 20 - generatedTextWidth, yPos);
            yPos += 6;

            doc.text(`Generated by: ${generatedByName}`, 20, yPos);
            yPos += 10;

            // Prepare table data
            const tableData: any[] = [];
            let serialNumber = 0;

            // Use filteredRooms to generate rows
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
                                historyEntry.assignedAt ? formatFullDateTimeInTimezone(historyEntry.assignedAt, timezone) : '-',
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

            const pageMargin = 10;
            const totalTableWidth = pageWidth - pageMargin * 2;
            const equalMargin = pageMargin;

            autoTable(doc, {
                startY: yPos,
                head: [['S.No.', 'Room No.', 'Bed No.', 'Client Name', 'Floor', 'Status', 'Assigned At']],
                body: tableData,
                theme: 'grid',
                headStyles: {
                    fillColor: [12, 95, 242],
                    textColor: [255, 255, 255],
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
                alternateRowStyles: { fillColor: [255, 255, 255] },
                styles: {
                    fontSize: 9,
                    cellPadding: 3,
                    lineColor: [229, 231, 235],
                    lineWidth: 0.5,
                    overflow: 'linebreak'
                },
                margin: { left: equalMargin, right: equalMargin },
                tableWidth: totalTableWidth,
                columnStyles: (() => {
                    const rawW = [20, 25, 25, 40, 20, 25, 35];
                    const rawTotal = rawW.reduce((a, b) => a + b, 0);
                    const s = totalTableWidth / rawTotal;
                    const scaled = rawW.map((w) => Math.round(w * s * 10) / 10);
                    const haligns: ('center' | 'left')[] = ['center', 'left', 'left', 'left', 'center', 'center', 'left'];
                    return Object.fromEntries(scaled.map((w, i) => [i, { cellWidth: w, halign: haligns[i] }]));
                })(),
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

            // Add Footer
            addPDFFooter(doc, {
                organizationName,
                reportType: 'Complete Rooms & Beds Report',
            });

            doc.save(`beds-report-${formatFilenameTimestamp(new Date(), timezone)}.pdf`);
            toast.success('PDF exported successfully!', { id: 'pdf-export' });
        } catch (err: any) {
            console.error('PDF export error:', err);
            toast.error('Failed to export PDF', { id: 'pdf-export' });
        } finally {
            setIsExportingPDF(false);
        }
    };

    if (!permissions.canViewBedsReport) {
        return (
            <div className="text-center py-8">
                <p className="text-gray-600 dark:text-gray-400">You don&apos;t have permission to access this page.</p>
            </div>
        );
    }

    if (isLoading && !data) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 dark:text-white">Beds Report</h1>
                    <p className="text-gray-500 dark:text-gray-400 mt-1">Detailed bed status and availability report</p>
                </div>
                <div className="flex items-center gap-3">
                    {user?.role === 'admin' && (
                        <select
                            value={selectedShelter}
                            onChange={(e) => setSelectedShelter(e.target.value)}
                            className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2.5 w-48"
                        >
                            <option value="all">All Facilities</option>
                            {shelters.map(shelter => (
                                <option key={shelter._id} value={shelter._id}>{shelter.name}</option>
                            ))}
                        </select>
                    )}

                    <select
                        value={selectedStatus}
                        onChange={(e) => setSelectedStatus(e.target.value)}
                        className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2.5 w-32"
                    >
                        <option value="all">All Status</option>
                        <option value="occupied">Occupied</option>
                        <option value="available">Vacant</option>
                        <option value="out-of-order">Out of Order</option>
                    </select>

                    {/* <button
                        onClick={handleExportPDF}
                        disabled={!data || filteredRooms.length === 0}
                        className="flex items-center gap-2 px-4 py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 dark:border-blue-500 dark:text-blue-500 dark:hover:bg-gray-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <Download className="w-4 h-4" />
                        Export
                    </button> */}
                    <button
                        onClick={handleExportPDF}
                        disabled={isExportingPDF || !data || filteredRooms.length === 0}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors text-sm font-medium"
                    >
                        {isExportingPDF
                            ? <div className="w-4 h-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                            : <FileText className="w-4 h-4" />}
                        {isExportingPDF ? 'Generating…' : 'Generate Report'}
                    </button>
                </div>
            </div>

            {/* Summary Cards */}
            {data?.summary && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                                <BedDouble className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                            </div>
                            <div>
                                <p className="text-sm text-gray-500 dark:text-gray-400">Total Beds</p>
                                <p className="text-2xl font-bold text-gray-900 dark:text-white">{data.summary.totalBeds}</p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                                <CheckCircle className="w-6 h-6 text-red-600 dark:text-red-400" />
                            </div>
                            <div>
                                <p className="text-sm text-gray-500 dark:text-gray-400">Occupied</p>
                                <p className="text-2xl font-bold text-gray-900 dark:text-white">{data.summary.totalOccupiedBeds}</p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                                <BedDouble className="w-6 h-6 text-green-600 dark:text-green-400" />
                            </div>
                            <div>
                                <p className="text-sm text-gray-500 dark:text-gray-400">Vacant</p>
                                <p className="text-2xl font-bold text-gray-900 dark:text-white">{data.summary.totalAvailableBeds}</p>
                            </div>
                        </div>
                    </div>

                    {/* Calculating Out of Order as Total - Active? Or assuming API doesn't send it explicitly in summary? */}
                    {/* Looking at API response interfaces, summary has totalRooms, totalBeds, totalActiveBeds, totalOccupiedBeds, totalAvailableBeds. */}
                    {/* implied out of order is totalBeds - totalActiveBeds */}
                    <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
                        <div className="flex items-center gap-4">
                            <div className="w-12 h-12 rounded-xl bg-yellow-100 dark:bg-yellow-900/30 flex items-center justify-center">
                                <AlertTriangle className="w-6 h-6 text-yellow-600 dark:text-yellow-400" />
                            </div>
                            <div>
                                <p className="text-sm text-gray-500 dark:text-gray-400">Out of Order</p>
                                <p className="text-2xl font-bold text-gray-900 dark:text-white">
                                    {(data.summary.totalBeds || 0) - (data.summary.totalActiveBeds || 0)}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Beds Table */}
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="p-6 border-b border-gray-200 dark:border-gray-700">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Bed Details</h3>
                </div>
                <div className="p-0">
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="text-xs bg-gray-50 dark:bg-gray-700 text-gray-700 dark:text-gray-400">
                                <tr>
                                    <th className="px-6 py-3 font-semibold">S No.</th>
                                    <th className="px-6 py-3 font-semibold">Bed No.</th>
                                    <th className="px-6 py-3 font-semibold">Room</th>
                                    <th className="px-6 py-3 font-semibold">Floor</th>
                                    <th className="px-6 py-3 font-semibold">Status</th>
                                    <th className="px-6 py-3 font-semibold">Client</th>
                                    <th className="px-6 py-3 font-semibold">Assigned At</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                                {filteredRooms.length > 0 ? (
                                    (() => {
                                        let serialNumber = 0;
                                        return filteredRooms.flatMap((room) =>
                                            room.beds.flatMap((bed) => {
                                                if (bed.assignmentHistory && bed.assignmentHistory.length > 0) {
                                                    return bed.assignmentHistory.map((historyEntry, historyIndex) => {
                                                        serialNumber++;
                                                        return (
                                                            <tr key={`${room.roomNumber}-${bed.bedNumber}-${historyIndex}`} className="bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700">
                                                                <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{serialNumber}</td>
                                                                <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{bed.bedNumber}</td>
                                                                <td className="px-6 py-4 text-gray-500 dark:text-gray-400">{room.roomNumber}</td>
                                                                <td className="px-6 py-4 text-gray-500 dark:text-gray-400">{room.floor}</td>
                                                                <td className="px-6 py-4">{getStatusBadge(bed.status)}</td>
                                                                <td className="px-6 py-4 text-gray-500 dark:text-gray-400">
                                                                    {historyEntry.clientName || "-"}
                                                                </td>
                                                                <td className="px-6 py-4 text-gray-500 dark:text-gray-400">
                                                                    {historyEntry.assignedAt
                                                                        ? formatFullDateTimeInTimezone(historyEntry.assignedAt, timezone)
                                                                        : "-"}
                                                                </td>
                                                            </tr>
                                                        );
                                                    });
                                                } else {
                                                    serialNumber++;
                                                    return (
                                                        <tr key={`${room.roomNumber}-${bed.bedNumber}`} className="bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700">
                                                            <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{serialNumber}</td>
                                                            <td className="px-6 py-4 font-medium text-gray-900 dark:text-white">{bed.bedNumber}</td>
                                                            <td className="px-6 py-4 text-gray-500 dark:text-gray-400">{room.roomNumber}</td>
                                                            <td className="px-6 py-4 text-gray-500 dark:text-gray-400">{room.floor}</td>
                                                            <td className="px-6 py-4">{getStatusBadge(bed.status)}</td>
                                                            <td className="px-6 py-4 text-gray-500 dark:text-gray-400">
                                                                {bed.assignedClientName || bed.assignedUser?.name || "-"}
                                                            </td>
                                                            <td className="px-6 py-4 text-gray-500 dark:text-gray-400">
                                                                -
                                                            </td>
                                                        </tr>
                                                    );
                                                }
                                            })
                                        );
                                    })()
                                ) : (
                                    <tr>
                                        <td colSpan={7} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                            No beds found matching filters
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default BedsReport;
