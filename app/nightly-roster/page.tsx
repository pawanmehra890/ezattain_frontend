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
import CompanyFacilityFilters from '@/components/CompanyFacilityFilters';
import { formatFacilityDisplay, formatFacilityById } from '@/lib/utils/facilityDisplay';
import Pagination from '@/components/Pagination';
import toast from 'react-hot-toast';
import moment from 'moment';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
    PDF_THEME,
    drawPDFTopAccentBar,
    addPDFFooter,
    getPDFAutoTableStyles,
} from '@/lib/utils/pdfHelpers';
import axiosInstance from '@/lib/api/interceptor';
import { API_CONFIG } from '@/lib/config';
import Modal from '@/components/Modal';
import { uploadNightlyRoster, getNightlyRosters } from '@/lib/api/nightlyRoster';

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

    // Upload & View Roster states
    const [activeTab, setActiveTab] = useState<'activeRoster' | 'uploadedRosters'>('activeRoster');
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
    const [previewRoster, setPreviewRoster] = useState<any>(null);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [uploadEmployeeName, setUploadEmployeeName] = useState('');
    const [isUploading, setIsUploading] = useState(false);
    const [uploadedRosters, setUploadedRosters] = useState<any[]>([]);
    const [isFetchingUploaded, setIsFetchingUploaded] = useState(false);

    useEffect(() => {
        if (user?.name) {
            setUploadEmployeeName(user.name);
        }
    }, [user]);

    const fetchUploadedRosters = async () => {
        setIsFetchingUploaded(true);
        try {
            const response = await getNightlyRosters(selectedShelterId || undefined);
            if (response.error) {
                toast.error(response.error);
                setUploadedRosters([]);
            } else if (response.data) {
                const mapped = response.data.map((roster: any, index: number) => {
                    const uploadedByObj = typeof roster.uploadedBy === 'object' ? roster.uploadedBy : null;
                    const userObj = roster.user || uploadedByObj;
                    let employeeName = roster.employeeName || '-';

                    if (userObj) {
                        employeeName = `${userObj.firstName || ''} ${userObj.lastName || ''}`.trim() || userObj.name || userObj.email || employeeName;
                    } else if (typeof roster.uploadedBy === 'string' && (roster.uploadedBy === (user as any)?.id || roster.uploadedBy === (user as any)?._id || roster.uploadedBy === user?.companyId)) {
                        employeeName = user?.name || employeeName;
                    }

                    // Estimate size for base64 or default to '-'
                    let fileSize = '-';
                    const fUrl = roster.fileUrl || roster.url || '';
                    if (roster.fileSize) {
                        fileSize = roster.fileSize;
                    } else if (fUrl.startsWith('data:')) {
                        const base64Length = fUrl.split(',')[1]?.length || 0;
                        const sizeInBytes = Math.round(base64Length * 0.75);
                        fileSize = `${Math.round(sizeInBytes / 1024)} KB`;
                    }

                    return {
                        id: roster.id || roster._id || `NR-${index}`,
                        employeeName,
                        uploadDateTime: roster.createdAt ? moment(roster.createdAt).format('MM/DD/YYYY hh:mm A') : '-',
                        fileName: roster.fileName || 'roster.pdf',
                        fileSize,
                        fileUrl: fUrl
                    };
                });
                setUploadedRosters(mapped);
            }
        } catch (error) {
            console.error('Failed to fetch nightly rosters:', error);
            toast.error('Failed to fetch nightly rosters');
        } finally {
            setIsFetchingUploaded(false);
        }
    };

    useEffect(() => {
        if (!user) return;
        if (activeTab === 'uploadedRosters') {
            fetchUploadedRosters();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedShelterId, user, activeTab]);

    const handleUploadRoster = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedFile) {
            toast.error('Please select a PDF file');
            return;
        }

        const targetShelterId = selectedShelterId || user?.shelterId;
        if (!targetShelterId) {
            toast.error('Please select a facility/shelter before uploading');
            return;
        }

        setIsUploading(true);
        try {
            const reader = new FileReader();
            reader.onload = async (event) => {
                const base64 = event.target?.result as string;

                try {
                    const response = await uploadNightlyRoster({
                        file: base64,
                        fileName: selectedFile.name,
                        shelterId: targetShelterId
                    });

                    if (response.error) {
                        toast.error(response.error);
                        setIsUploading(false);
                    } else {
                        toast.success('Roster uploaded successfully!');
                        setIsUploadModalOpen(false);
                        setSelectedFile(null);
                        setUploadEmployeeName(user?.name || '');
                        if (activeTab === 'uploadedRosters') {
                            fetchUploadedRosters();
                        }
                        setIsUploading(false);
                    }
                } catch (apiErr: any) {
                    console.error('API Upload error:', apiErr);
                    toast.error(apiErr?.response?.data?.message || 'Failed to upload nightly roster to server');
                    setIsUploading(false);
                }
            };
            reader.onerror = () => {
                toast.error('Failed to read file');
                setIsUploading(false);
            };
            reader.readAsDataURL(selectedFile);
        } catch (error) {
            console.error('Upload error:', error);
            toast.error('Failed to upload roster');
            setIsUploading(false);
        }
    };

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

            // Helper functions to fetch and convert logos to base64
            const convertImageUrlToBase64 = async (imageUrl: string): Promise<string | null> => {
                if (!imageUrl) return null;
                if (imageUrl.startsWith('data:') || imageUrl.startsWith('/9j/') || imageUrl.startsWith('iVBORw0KG')) {
                    return imageUrl;
                }
                try {
                    const proxyUrl = `${API_CONFIG.ENDPOINTS.LOGOS.PROXY}?url=${encodeURIComponent(imageUrl)}`;
                    const res = await axiosInstance.get<{ statusCode?: number; data?: { base64: string; mimeType: string }; base64?: string; mimeType?: string }>(proxyUrl);
                    const payload = res.data?.data ?? res.data;
                    if (payload?.base64) {
                        return payload.base64;
                    }
                } catch (err: any) {
                    console.warn('[pdfHelpers] Proxy failed for', imageUrl, err?.message);
                }
                if (imageUrl.startsWith('/uploads/') || imageUrl.startsWith('uploads/')) {
                    return null;
                }
                try {
                    const base64 = await new Promise<string | null>((resolve) => {
                        const img = new Image();
                        img.crossOrigin = 'anonymous';
                        img.onload = () => {
                            try {
                                const canvas = document.createElement('canvas');
                                canvas.width = img.naturalWidth;
                                canvas.height = img.naturalHeight;
                                const ctx = canvas.getContext('2d');
                                if (!ctx) { resolve(null); return; }
                                ctx.drawImage(img, 0, 0);
                                resolve(canvas.toDataURL('image/png'));
                            } catch {
                                resolve(null);
                            }
                        };
                        img.onerror = () => resolve(null);
                        img.src = imageUrl;
                    });
                    if (base64) return base64;
                } catch { }
                try {
                    const response = await fetch(imageUrl);
                    const blob = await response.blob();
                    return new Promise((resolve, reject) => {
                        const reader = new FileReader();
                        reader.onloadend = () => resolve(reader.result as string);
                        reader.onerror = reject;
                        reader.readAsDataURL(blob);
                    });
                } catch (error) {
                    console.error('Failed to convert image URL to base64:', error);
                    return null;
                }
            };

            const maxLogoHeight = 12; // max height in mm
            const maxLogoWidth = 24;  // max width in mm

            const getScaledLogoDimensions = async (base64: string): Promise<{ w: number; h: number }> => {
                return new Promise((resolve) => {
                    const img = new Image();
                    img.onload = () => {
                        const aspectRatio = img.naturalWidth / img.naturalHeight;
                        let h = maxLogoHeight;
                        let w = h * aspectRatio;
                        if (w > maxLogoWidth) {
                            w = maxLogoWidth;
                            h = w / aspectRatio;
                        }
                        resolve({ w, h });
                    };
                    img.onerror = () => resolve({ w: maxLogoHeight, h: maxLogoHeight });
                    img.src = base64;
                });
            };

            const normaliseBase64 = (raw: string): { dataUri: string; format: string } => {
                if (raw.startsWith('data:image')) {
                    const mime = raw.match(/^data:(image\/[^;]+);/)?.[1] || 'image/png';
                    const fmt = mime.includes('jpeg') || mime.includes('jpg') ? 'JPEG'
                        : mime.includes('webp') ? 'WEBP'
                            : mime.includes('gif') ? 'GIF'
                                : 'PNG';
                    return { dataUri: raw, format: fmt };
                }
                const fmt = raw.startsWith('/9j/') ? 'JPEG' : 'PNG';
                const mime = fmt === 'JPEG' ? 'image/jpeg' : 'image/png';
                return { dataUri: `data:${mime};base64,${raw}`, format: fmt };
            };

            // Convert to base64
            let leftLogoBase64: string | null = null;
            let rightLogoBase64: string | null = null;
            let leftLogoWidth = 0;
            let leftLogoHeight = 0;
            let rightLogoWidth = 0;
            let rightLogoHeight = 0;
            let leftLogoFormat = 'PNG';
            let rightLogoFormat = 'PNG';

            if (organisationLogoUrl) {
                leftLogoBase64 = await convertImageUrlToBase64(organisationLogoUrl);
                if (leftLogoBase64) {
                    const { dataUri, format } = normaliseBase64(leftLogoBase64);
                    leftLogoBase64 = dataUri;
                    leftLogoFormat = format;
                    const { w, h } = await getScaledLogoDimensions(leftLogoBase64);
                    leftLogoWidth = w;
                    leftLogoHeight = h;
                }
            }
            if (shelterLogoUrl) {
                rightLogoBase64 = await convertImageUrlToBase64(shelterLogoUrl);
                if (rightLogoBase64) {
                    const { dataUri, format } = normaliseBase64(rightLogoBase64);
                    rightLogoBase64 = dataUri;
                    rightLogoFormat = format;
                    const { w, h } = await getScaledLogoDimensions(rightLogoBase64);
                    rightLogoWidth = w;
                    rightLogoHeight = h;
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

            // Dynamic Header Y offset calculations to prevent overlapping with logos
            const logoY = 16; // centered vertically around Y = 16
            const leftLogoBottom = leftLogoBase64 ? (logoY + leftLogoHeight / 2) : 10;
            const rightLogoBottom = rightLogoBase64 ? (logoY + rightLogoHeight / 2) : 10;
            const logosBottomY = Math.max(leftLogoBottom, rightLogoBottom, 16);
            const headerStartY = logosBottomY + 5; // Start text below the bottom of the tallest logo with 5mm gap
            const tableStartY = headerStartY + 30; // Starts the table below signature block with clean margin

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
                startY: tableStartY,
                margin: { left: margin, right: margin, bottom: 42 },
                ...getPDFAutoTableStyles(7.5),
                headStyles: {
                    ...getPDFAutoTableStyles(7.5).headStyles,
                    fillColor: PDF_THEME.primary,
                    halign: 'center',
                    valign: 'middle',
                },
                bodyStyles: {
                    ...getPDFAutoTableStyles(7.5).bodyStyles,
                    cellPadding: 3,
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

                    drawPDFTopAccentBar(doc, pageWidth);

                    const leftLogoX = 10;
                    const rightLogoX = pageWidth - 10;
                    const logoY = 16; // centered vertically around Y = 16

                    // Draw LEFT Logo (Organisation Logo)
                    if (leftLogoBase64) {
                        try {
                            doc.addImage(leftLogoBase64, leftLogoFormat, leftLogoX, logoY - leftLogoHeight / 2, leftLogoWidth, leftLogoHeight);
                        } catch (error) {
                            console.error('Failed to add left logo to PDF:', error);
                        }
                    }

                    // Draw RIGHT Logo (Facility Logo)
                    if (rightLogoBase64) {
                        try {
                            doc.addImage(rightLogoBase64, rightLogoFormat, rightLogoX - rightLogoWidth, logoY - rightLogoHeight / 2, rightLogoWidth, rightLogoHeight);
                        } catch (error) {
                            console.error('Failed to add right logo to PDF:', error);
                        }
                    }

                    // --- HIGH-FIDELITY TOP HEADER SECTION ---
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(14);
                    doc.setTextColor(31, 41, 55);

                    // Custom Department Title (aligned below left logo)
                    doc.text('Nightly Signature Roster', margin, headerStartY);

                    // Subtext Logo label
                    doc.setFontSize(7.5);
                    doc.setFont('helvetica', 'normal');
                    doc.setTextColor(107, 114, 128);
                    doc.text('Department of Homeless Services', margin, headerStartY + 4.5);

                    // Page number tracker (aligned below right logo)
                    const pageText = `${currentPageIndex} of ${totalPdfPages}`;
                    doc.setFont('helvetica', 'bold');
                    doc.setTextColor(55, 65, 81);
                    doc.setFontSize(8);
                    doc.text(pageText, pageWidth - margin - doc.getTextWidth(pageText), headerStartY);

                    // Print date timestamp
                    const stampText = `Generated: ${generatedDateTime}`;
                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(6.5);
                    doc.setTextColor(156, 163, 175);
                    doc.text(stampText, pageWidth - margin - doc.getTextWidth(stampText), headerStartY + 4.5);

                    // Draw thin separator line
                    doc.setDrawColor(229, 231, 235);
                    doc.setLineWidth(0.4);
                    doc.line(margin, headerStartY + 8, pageWidth - margin, headerStartY + 8);

                    // Sign-off signature fields
                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(7.5);
                    doc.setTextColor(55, 65, 81);

                    doc.text('Staff Person Name: _______________________', margin, headerStartY + 15);
                    doc.text('Supervisor Name: _______________________', margin + 70, headerStartY + 15);
                    doc.text('Time: _______________________', margin + 140, headerStartY + 15);

                    doc.text('Facility Name: ' + (currentShelterDetails?.name || 'All Managed Facilities'), margin, headerStartY + 22);
                    doc.text('Night Of: ' + printDateStr, margin + 140, headerStartY + 22);

                    doc.line(margin, headerStartY + 26, pageWidth - margin, headerStartY + 26);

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

                }
            });

            addPDFFooter(doc, {
                organizationName: currentShelterDetails?.name || 'Ezattain',
                reportType: 'Nightly Signature Roster',
                format: 'column',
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
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => setIsUploadModalOpen(true)}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                        </svg>
                        Upload Roster
                    </button>
                    {activeTab === 'activeRoster' && (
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
                    )}
                </div>
            </div>

            {/* Page Tabs */}
            <div className="mb-6 flex border-b border-gray-200 dark:border-gray-700">
                <button
                    onClick={() => {
                        setActiveTab('activeRoster');
                        setCurrentPage(1);
                    }}
                    className={`px-6 py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${activeTab === 'activeRoster'
                        ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400'
                        : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                        }`}
                >
                    Signature Roster
                </button>
                <button
                    onClick={() => {
                        setActiveTab('uploadedRosters');
                        setCurrentPage(1);
                    }}
                    className={`px-6 py-3 text-sm font-medium transition-colors border-b-2 -mb-px ${activeTab === 'uploadedRosters'
                        ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400'
                        : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                        }`}
                >
                    History Night Roster
                </button>
            </div>

            {activeTab === 'activeRoster' && (
                <>
                    {/* Premium 4-Column Grid Filters Section */}
                    <div className="mb-6 bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 items-end">
                            {
                                user?.role == 'admin' && (
                                    <>
                                        <CompanyFacilityFilters
                                            selectedCompanyId={selectedCompany?.id}
                                            onCompanyChange={(company) => {
                                                setSelectedCompany(company);
                                                setSelectedShelterId('');
                                            }}
                                            selectedShelterId={selectedShelterId}
                                            onShelterChange={(shelterId) => {
                                                setSelectedShelterId(shelterId);
                                            }}
                                        />
                                    </>
                                )
                            }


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
                                    <option value="">All Status</option>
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
                                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Facility</th>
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
                                                const shelter = room.shelter || (room.shelterId ? shelters.find(s => s._id === room.shelterId) : undefined);
                                                const shelterName = shelter
                                                    ? formatFacilityDisplay(shelter.name, (shelter as { code?: string }).code ?? (room as { shelterCode?: string }).shelterCode)
                                                    : formatFacilityById(room.shelterId || '', shelters);

                                                return (
                                                    <tr key={`${room.id || room.roomNumber}-${bed.bedNumber}`} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                            {displayIndex}
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white font-medium">
                                                            FLOOR {room.floor || '-'}
                                                        </td>
                                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                            {shelterName}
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
                </>
            )}

            {/* Uploaded Rosters Tab Panel */}
            {activeTab === 'uploadedRosters' && (
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                    <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                        <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Uploaded Nightly Rosters</h2>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                            List of nightly signature rosters uploaded by employees
                        </p>
                    </div>

                    <div className="overflow-x-auto">
                        {isFetchingUploaded ? (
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
                                Loading uploaded rosters...
                            </div>
                        ) : uploadedRosters.length === 0 ? (
                            <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                No uploaded rosters found.
                            </div>
                        ) : (
                            <table className="w-full min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                                <thead className="bg-gray-50 dark:bg-gray-900">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">S.No.</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Employee Name</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Date & Time</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">File Name</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                                    {uploadedRosters.map((roster, index) => (
                                        <tr key={roster.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {index + 1}
                                            </td>

                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                                                -
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                                {roster.uploadDateTime}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400 font-mono">
                                                {roster.fileName}
                                            </td>

                                            <td className="px-4 py-3 whitespace-nowrap text-sm">
                                                <button
                                                    onClick={() => {
                                                        setPreviewRoster(roster);
                                                        setIsPreviewModalOpen(true);
                                                    }}
                                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30 font-medium rounded-md text-xs transition-colors cursor-pointer"
                                                >
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.477 0 8.268 2.943 9.542 7-1.274 4.057-5.065 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                    </svg>
                                                    View
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </div>
            )}

            {/* Upload Roster Modal */}
            {isUploadModalOpen && (
                <Modal
                    isOpen={isUploadModalOpen}
                    onClose={() => {
                        setIsUploadModalOpen(false);
                        setSelectedFile(null);
                    }}
                    title="Upload Nightly Roster PDF"
                    maxWidth="md"
                >
                    <form onSubmit={handleUploadRoster} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Employee Name
                            </label>
                            <input
                                type="text"
                                required
                                value={uploadEmployeeName}
                                onChange={(e) => setUploadEmployeeName(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Select PDF File
                            </label>
                            <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 dark:border-gray-700 border-dashed rounded-md hover:border-blue-500 dark:hover:border-blue-500 transition-colors">
                                <div className="space-y-1 text-center">
                                    <svg
                                        className="mx-auto h-12 w-12 text-gray-400"
                                        stroke="currentColor"
                                        fill="none"
                                        viewBox="0 0 48 48"
                                        aria-hidden="true"
                                    >
                                        <path
                                            d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
                                            strokeWidth={2}
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        />
                                    </svg>
                                    <div className="flex text-sm text-gray-600 dark:text-gray-400 justify-center">
                                        <label
                                            htmlFor="file-upload"
                                            className="relative cursor-pointer rounded-md font-medium text-blue-600 hover:text-blue-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-blue-500"
                                        >
                                            <span>Upload a file</span>
                                            <input
                                                id="file-upload"
                                                name="file-upload"
                                                type="file"
                                                accept="application/pdf"
                                                required
                                                className="sr-only"
                                                onChange={(e) => {
                                                    const files = e.target.files;
                                                    if (files && files.length > 0) {
                                                        setSelectedFile(files[0]);
                                                    }
                                                }}
                                            />
                                        </label>
                                    </div>
                                    <p className="text-xs text-gray-500">PDF up to 10MB</p>
                                </div>
                            </div>
                            {selectedFile && (
                                <p className="mt-2 text-sm text-green-600 dark:text-green-400 font-medium">
                                    Selected: {selectedFile.name} ({Math.round(selectedFile.size / 1024)} KB)
                                </p>
                            )}
                        </div>

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setIsUploadModalOpen(false);
                                    setSelectedFile(null);
                                }}
                                disabled={isUploading}
                                className="px-4 py-2 border border-gray-300 dark:border-gray-600 text-sm font-medium rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isUploading || !selectedFile}
                                className="inline-flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-sm font-medium rounded-md text-white transition-colors disabled:cursor-not-allowed cursor-pointer min-w-[100px]"
                            >
                                {isUploading ? (
                                    <>
                                        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        Uploading...
                                    </>
                                ) : (
                                    'Upload'
                                )}
                            </button>
                        </div>
                    </form>
                </Modal>
            )}

            {/* PDF Preview Modal */}
            {isPreviewModalOpen && (
                <Modal
                    isOpen={isPreviewModalOpen}
                    onClose={() => setIsPreviewModalOpen(false)}
                    title={`View Roster - ${previewRoster?.fileName}`}
                    maxWidth="2xl"
                >
                    <div className="w-full h-[60vh]">
                        {previewRoster?.fileUrl ? (
                            <iframe
                                src={previewRoster.fileUrl}
                                className="w-full h-full border-0 rounded-lg"
                                title="PDF Preview"
                            />
                        ) : (
                            <div className="flex flex-col items-center justify-center h-full bg-gray-50 dark:bg-gray-800 rounded-lg border border-dashed border-gray-300 dark:border-gray-700">
                                <svg className="w-16 h-16 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                </svg>
                                <p className="text-gray-600 dark:text-gray-400 font-medium">Demo Roster Document Preview</p>
                                <p className="text-sm text-gray-500 dark:text-gray-500 mt-1">This is a mock PDF file upload for demo purposes.</p>
                            </div>
                        )}
                    </div>
                </Modal>
            )}
        </div>
    );
}
