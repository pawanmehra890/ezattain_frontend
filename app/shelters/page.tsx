'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { getFacilities, createFacility, updateFacilityCredentials, deleteFacility, type Facility, type CreateFacilityRequest } from '@/lib/api/facilities';
import { getOrganisations, type Organisation } from '@/lib/api/organisations';
import { formatDateMDY } from '@/lib/utils/date';
import { formatPhoneNumber, removePhoneFormatting } from '@/lib/utils/phone';
import { generateSecurePassword, validatePasswordStrength } from '@/lib/utils/password';
import { getAdminLogo } from '@/lib/api/logos';
import { uploadRoomsExcelAdmin } from '@/lib/api/rooms';
import Modal from '@/components/Modal';
import { useAuth } from '@/contexts/AuthContext';
import { getPermissions } from '@/lib/permissions';
import { navigationItems } from '@/lib/routes';
import { setupPDFHeader, addPDFFooter } from '@/lib/utils/pdfHelpers';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import moment from 'moment';

export default function FacilitiesPage() {
    const { user } = useAuth();
    const permissions = getPermissions(user);
    const [facilities, setFacilities] = useState<Facility[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isCredentialsModalOpen, setIsCredentialsModalOpen] = useState(false);
    const [isTokenModalOpen, setIsTokenModalOpen] = useState(false);
    const [selectedFacility, setSelectedFacility] = useState<Facility | null>(null);
    const [editingFacilityId, setEditingFacilityId] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isUpdatingCredentials, setIsUpdatingCredentials] = useState(false);
    const [isUpdatingToken, setIsUpdatingToken] = useState(false);
    const [formData, setFormData] = useState<CreateFacilityRequest>({
        name: '',
        code: '',
        address: '',
        city: '',
        state: '',
        phone: '',
        dhsid: '',
        zipCode: '',
        billingEmail: '',
        isActive: true,
        organisationId: '',
    });
    const [organisations, setOrganisations] = useState<Organisation[]>([]);
    const [credentialsData, setCredentialsData] = useState({
        email: '',
        password: '',
    });
    const [passwordValidation, setPasswordValidation] = useState<{
        isValid: boolean;
        message: string;
        errors: string[];
    } | null>(null);
    const [tokenData, setTokenData] = useState({
        token: '',
        customerId: '',
    });

    // Design-only: per-facility route visibility (UI only for now)
    const [isPermissionsModalOpen, setIsPermissionsModalOpen] = useState(false);
    const [permissionsFacility, setPermissionsFacility] = useState<Facility | null>(null);
    const [selectedRoutes, setSelectedRoutes] = useState<string[]>([]);

    // Upload Excel modal states
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [uploadFacility, setUploadFacility] = useState<Facility | null>(null);

    // Flattened list of routes from navigation config for checkbox UI
    const routeOptions = navigationItems.flatMap((item) => {
        const base = [{ label: item.label, path: item.path }].filter((r) => r.path !== '#');
        const children =
            item.children?.map((child) => ({
                label: `${item.label} › ${child.label}`,
                path: child.path,
            })) ?? [];
        return [...base, ...children];
    });

    // Fetch facilities and organisations on mount
    useEffect(() => {
        fetchFacilities();
        fetchOrganisations();
    }, []);

    const fetchOrganisations = async () => {
        try {
            const response = await getOrganisations();
            if (response.error) {
                console.error('Failed to fetch organisations:', response.error);
            } else if (response.data?.data) {
                setOrganisations(response.data.data);
            }
        } catch (error) {
            console.error('Error fetching organisations:', error);
        }
    };

    const fetchFacilities = async () => {
        setIsLoading(true);
        try {
            const response = await getFacilities();
            if (response.error) {
                toast.error(response.error);
                return;
            }
            if (response.data?.data) {
                const facilitiesData = Array.isArray(response.data.data) ? response.data.data : [response.data.data];
                setFacilities(facilitiesData);
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to fetch facilities');
        } finally {
            setIsLoading(false);
        }
    };

    const filteredFacilities = facilities.filter(
        (facility) =>
            facility.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            facility.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (facility.state && facility.state.toLowerCase().includes(searchQuery.toLowerCase())) ||
            facility.phone.includes(searchQuery) ||
            facility.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (facility.dhsid && facility.dhsid.toLowerCase().includes(searchQuery.toLowerCase())) ||
            (facility.zipCode && facility.zipCode.toLowerCase().includes(searchQuery.toLowerCase())) ||
            (facility.email && facility.email.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const handleOpenModal = () => {
        // Open in "create" mode
        setEditingFacilityId(null);
        setFormData({
            name: '',
            code: '',
            address: '',
            city: '',
            state: '',
            phone: '',
            dhsid: '',
            zipCode: '',
            billingEmail: '',
            isActive: true,
        });
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEditingFacilityId(null);
        setFormData({
            name: '',
            code: '',
            address: '',
            city: '',
            state: '',
            phone: '',
            dhsid: '',
            zipCode: '',
            billingEmail: '',
            isActive: true,
            organisationId: '',
        });
    };

    const handleOpenEditModal = (facility: Facility) => {
        // Extract organisationId from facility if it exists
        const organisationId = (facility as any).organisationId || '';
        // Open same modal in "edit" mode with existing facility data
        setEditingFacilityId(facility._id);
        setFormData({
            name: facility.name,
            code: facility.code,
            address: facility.address || '',
            city: facility.city,
            state: facility.state || '',
            phone: formatPhoneNumber(facility.phone), // Format phone with dashes
            dhsid: facility.dhsid || '',
            zipCode: facility.zipCode || '',
            billingEmail: facility.billingEmail || '',
            isActive: facility.isActive ?? true,
        });
        setIsModalOpen(true);
    };

    const handleOpenCredentialsModal = (facility: Facility) => {
        setSelectedFacility(facility);
        setCredentialsData({
            email: facility.email || '',
            password: '',
        });
        setIsCredentialsModalOpen(true);
    };

    const handleCloseCredentialsModal = () => {
        setIsCredentialsModalOpen(false);
        setSelectedFacility(null);
        setCredentialsData({
            email: '',
            password: '',
        });
        setPasswordValidation(null);
    };

    const handleOpenTokenModal = (facility: Facility) => {
        setSelectedFacility(facility);
        setTokenData({
            token: facility.token || '',
            customerId: facility.customerId?.toString() || '',
        });
        setIsTokenModalOpen(true);
    };

    const handleCloseTokenModal = () => {
        setIsTokenModalOpen(false);
        setSelectedFacility(null);
        setTokenData({
            token: '',
            customerId: '',
        });
    };

    const handleOpenPermissionsModal = (facility: Facility) => {
        // For now we only focus on UI design: start with all routes unchecked
        setPermissionsFacility(facility);
        setSelectedRoutes([]);
        setIsPermissionsModalOpen(true);
    };

    const handleClosePermissionsModal = () => {
        setIsPermissionsModalOpen(false);
        setPermissionsFacility(null);
        setSelectedRoutes([]);
    };

    const handleToggleRoute = (path: string) => {
        setSelectedRoutes((prev) =>
            prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]
        );
    };

    const handleOpenUploadModal = (facility: Facility) => {
        setUploadFacility(facility);
        setUploadError(null);
        setIsUploadModalOpen(true);
    };

    const handleCloseUploadModal = () => {
        setIsUploadModalOpen(false);
        setUploadFacility(null);
        setUploadError(null);
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !uploadFacility) return;

        // Check file size (10MB limit)
        const maxSize = 10 * 1024 * 1024; // 10MB
        if (file.size > maxSize) {
            setUploadError('File size exceeds 10MB limit. Please upload a smaller file.');
            toast.error('File size exceeds 10MB limit');
            return;
        }

        setIsUploading(true);
        setUploadError(null);

        try {
            // Convert file to base64
            const reader = new FileReader();
            reader.onloadend = async () => {
                const base64String = reader.result as string;
                // Remove data URL prefix if present
                const base64Data = base64String.includes(',') ? base64String.split(',')[1] : base64String;

                const response = await uploadRoomsExcelAdmin(base64Data, uploadFacility._id);
                if (response.error) {
                    setUploadError(response.error);
                    toast.error(response.error);
                } else {
                    setIsUploadModalOpen(false);
                    toast.success('Rooms and beds uploaded successfully!');
                    setUploadFacility(null);
                }
                setIsUploading(false);
            };
            reader.readAsDataURL(file);
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : 'Failed to upload file';
            setUploadError(errorMessage);
            toast.error(errorMessage);
            setIsUploading(false);
        }
    };

    const handleDeleteFacility = async (facility: Facility) => {
        if (!window.confirm(`Are you sure you want to delete facility "${facility.name}"?`)) {
            return;
        }

        try {
            const response = await deleteFacility(facility._id);
            if (response.error) {
                toast.error(response.error);
                return;
            }

            toast.success('Facility deleted successfully!');
            await fetchFacilities();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to delete facility');
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);

        try {
            // Validate Facility ID: must be exactly 3 digits
            const codeRegex = /^\d{3}$/;
            if (!codeRegex.test(formData.code)) {
                toast.error('Facility ID must be exactly 3 digits');
                setIsSubmitting(false);
                return;
            }

            // Remove dashes and validate: must be exactly 10 digits
            const phoneDigits = removePhoneFormatting(formData.phone);
            const phoneRegex = /^\d{10}$/;
            if (!phoneRegex.test(phoneDigits)) {
                toast.error('Phone number must contain exactly 10 digits.');
                setIsSubmitting(false);
                return;
            }

            // Validate dhsid is required and must be between 5-7 alphanumeric characters
            if (!formData.dhsid || !formData.dhsid.trim()) {
                toast.error('DHS ID is required');
                setIsSubmitting(false);
                return;
            }
            const dhsidRegex = /^[A-Za-z0-9]{5,7}$/;
            if (!dhsidRegex.test(formData.dhsid.trim())) {
                toast.error('DHSID must be between 5 and 7 alphanumeric characters (letters or numbers)');
                setIsSubmitting(false);
                return;
            }

            // Validate zipCode is required and must be exactly 5 digits
            if (!formData.zipCode || !formData.zipCode.trim()) {
                toast.error('Zip Code is required');
                setIsSubmitting(false);
                return;
            }
            const zipCodeRegex = /^\d{5}$/;
            if (!zipCodeRegex.test(formData.zipCode.trim())) {
                toast.error('Zip Code must be exactly 5 digits');
                setIsSubmitting(false);
                return;
            }

            // Validate billing email if provided
            if (formData.billingEmail && formData.billingEmail.trim()) {
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(formData.billingEmail.trim())) {
                    toast.error('Please enter a valid billing email address');
                    setIsSubmitting(false);
                    return;
                }
            }

            // Use same POST API for both create and update.
            // Backend will treat it as update when `id` is present.
            const payload: any = {
                name: formData.name,
                code: formData.code,
                address: formData.address,
                city: formData.city,
                state: formData.state,
                phone: phoneDigits, // Send without dashes (10 digits only)
                dhsid: formData.dhsid.trim(), // Required field
                zipCode: formData.zipCode.trim(), // Required field
                ...(formData.billingEmail && formData.billingEmail.trim() && { billingEmail: formData.billingEmail.trim() }),
                isActive: formData.isActive ?? true,
                ...(formData.organisationId && formData.organisationId.trim() && { organisationId: formData.organisationId }),
            };

            // Debug: Log the phone number being sent
            console.log('Phone number in formData:', formData.phone);
            console.log('Phone digits after formatting removal:', phoneDigits);
            console.log('Full payload:', payload);

            if (editingFacilityId) {
                payload.id = editingFacilityId;
            }

            const response = await createFacility(payload);
            if (response.error) {
                toast.error(response.error);
                return;
            }

            toast.success(editingFacilityId ? 'Facility updated successfully!' : 'Facility created successfully!');

            handleCloseModal();
            await fetchFacilities();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to save facility');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleUpdateCredentials = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedFacility) return;

        if (!credentialsData.email || !credentialsData.password) {
            toast.error('Please fill in both email and password');
            return;
        }

        // Validate password strength
        const validation = validatePasswordStrength(credentialsData.password);
        setPasswordValidation(validation);

        if (!validation.isValid) {
            toast.error(validation.message);
            return;
        }

        setIsUpdatingCredentials(true);

        try {
            const response = await updateFacilityCredentials(selectedFacility._id, credentialsData);
            if (response.error) {
                toast.error(response.error);
                return;
            }

            toast.success('Credentials updated successfully!');
            handleCloseCredentialsModal();
            await fetchFacilities();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to update credentials');
        } finally {
            setIsUpdatingCredentials(false);
        }
    };

    const handleExportPDF = async () => {
        try {
            setIsLoading(true);
            toast.loading('Generating PDF...', { id: 'pdf-export' });

            if (filteredFacilities.length === 0) {
                toast.error('No facilities to export', { id: 'pdf-export' });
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

            // Fetch admin logo
            let adminLogoBase64: string | null = null;
            try {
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

            // Create PDF in portrait mode
            const doc = new jsPDF('portrait', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();

            // Get user name from context
            const generatedByName = user?.name || 'Admin';

            // Header section with logo
            const headerY = 15;
            const leftLogoX = 20;
            const logoSize = 16;

            // Add admin logo on the left side if available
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

            // Title centered
            doc.setFontSize(16);
            doc.setFont('helvetica', 'bold');
            const title = 'Facilities Report';
            const titleWidth = doc.getTextWidth(title);
            const titleX = (pageWidth - titleWidth) / 2;
            doc.text(title, titleX, headerY);

            // Underline the title
            doc.setLineWidth(0.5);
            doc.setDrawColor(0, 0, 0);
            doc.line(titleX, headerY + 2, titleX + titleWidth, headerY + 2);

            // Report details section - small text, real-PDF style
            let yPos = headerY + 15;
            doc.setFontSize(8);
            doc.setFont('helvetica', 'normal');

            doc.text(`Report type: Facilities Report`, 20, yPos);
            yPos += 5;

            doc.text(`Total Records: ${filteredFacilities.length}`, 20, yPos);

            // Generated timestamp on the same line, aligned right
            const generatedText = `Generated: ${moment().format('MM/DD/YYYY HH:mm:ss')}`;
            const generatedTextWidth = doc.getTextWidth(generatedText);
            doc.text(generatedText, pageWidth - 20 - generatedTextWidth, yPos);
            yPos += 5;

            // Generated by user name (small text)
            doc.text(`Generated by: ${generatedByName}`, 20, yPos);
            yPos += 8;

            // Prepare table data
            const tableData = filteredFacilities.map((facility, index) => {
                const emailLogin = facility.email || '-';
                const status = facility.isActive ? 'Active' : 'Inactive';

                return [
                    index + 1, // S.no
                    facility.name || '-', // Facility Name
                    facility.code || '-', // SID
                    facility.dhsid || '-', // DHSID
                    facility.phone || '-', // Phone
                    facility.city || '-', // City
                    facility.state || '-', // State
                    emailLogin, // Email Login
                ];
            });

            // Max table width (real-PDF style), centered on page
            const maxTableWidth = 175;
            const rawWidths = [15, 35, 15, 20, 25, 20, 20, 35];
            const rawSum = rawWidths.reduce((a, b) => a + b, 0);
            const scale = maxTableWidth / rawSum;
            const colWidths = rawWidths.map((w) => Math.round(w * scale * 10) / 10);
            const equalMargin = (pageWidth - maxTableWidth) / 2;

            const tableFontSize = 7;

            // Add table: small text, max width, centered
            autoTable(doc, {
                startY: yPos,
                head: [['S.no', 'Facility Name', 'SID', 'DHS ID', 'Phone', 'City', 'State', 'Email Login']],
                body: tableData,
                theme: 'grid',
                tableWidth: maxTableWidth,
                margin: { left: equalMargin, right: equalMargin },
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
                alternateRowStyles: {
                    fillColor: [255, 255, 255],
                },
                styles: {
                    fontSize: tableFontSize,
                    cellPadding: 2,
                    lineColor: [229, 231, 235],
                    lineWidth: 0.5,
                    overflow: 'linebreak',
                },
                columnStyles: {
                    0: { cellWidth: colWidths[0], halign: 'center' },
                    1: { cellWidth: colWidths[1], halign: 'left' },
                    2: { cellWidth: colWidths[2], halign: 'center' },
                    3: { cellWidth: colWidths[3], halign: 'center' },
                    4: { cellWidth: colWidths[4], halign: 'center' },
                    5: { cellWidth: colWidths[5], halign: 'center' },
                    6: { cellWidth: colWidths[6], halign: 'center' },
                    7: { cellWidth: colWidths[7], halign: 'left' },
                },
            });

            // Add Footer
            // For facilities report, always use Ezattain as organization name
            addPDFFooter(doc, {
                organizationName: 'Ezattain',
                reportType: 'Facilities Report',
            });

            // Save PDF
            const fileName = `facilities-report-${moment().format('YYYY-MM-DD-HHmmss')}.pdf`;
            doc.save(fileName);

            toast.success('PDF exported successfully!', { id: 'pdf-export' });
        } catch (error) {
            console.error('Error exporting PDF:', error);
            toast.error('Failed to export PDF', { id: 'pdf-export' });
        } finally {
            setIsLoading(false);
        }
    };

    const handleUpdateToken = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedFacility) return;

        if (!tokenData.token || !tokenData.customerId) {
            toast.error('Please fill in both Token and Customer ID');
            return;
        }

        setIsUpdatingToken(true);

        try {
            // Use same POST API with only id, token, and customerId
            const payload: any = {
                id: selectedFacility._id,
                token: tokenData.token,
                customerId: tokenData.customerId,
            };

            const response = await createFacility(payload);
            if (response.error) {
                toast.error(response.error);
                return;
            }

            toast.success('Token and Customer ID updated successfully!');
            handleCloseTokenModal();
            await fetchFacilities();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to update token and customer ID');
        } finally {
            setIsUpdatingToken(false);
        }
    };

    return (
        <div>
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Facilities</h1>
                <p className="text-gray-600 dark:text-gray-400">Manage all facility facilities</p>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="relative flex-1 max-w-md">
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
                            placeholder="Search facilities..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleExportPDF}
                            disabled={isLoading || filteredFacilities.length === 0}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            Export PDF
                        </button>
                        <button
                            onClick={() => handleOpenModal()}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            Add Facility
                        </button>
                    </div>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">
                                    S.no
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">
                                    SID
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">
                                    DHS ID
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">
                                    Facility Name
                                </th>


                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">
                                    Phone
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">
                                    City
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">
                                    State
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">
                                    Email Login
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">
                                    Status
                                </th>
                                <th className="px-6 py-3 text-left text-xs font-bold tracking-wider">
                                    Action
                                </th>
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={10} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                        Loading facilities...
                                    </td>
                                </tr>
                            ) : filteredFacilities.length === 0 ? (
                                <tr>
                                    <td colSpan={10} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                        No facilities found
                                    </td>
                                </tr>
                            ) : (
                                filteredFacilities.map((facility, index) => (
                                    <tr key={facility._id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {index + 1}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {facility.code}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {facility.dhsid || '-'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                            {facility.name}
                                        </td>

                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {facility.phone}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {facility.city}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {facility.state || '-'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {facility.email || '-'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${facility.isActive ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                                                }`}>
                                                {facility.isActive ? 'Active' : 'Inactive'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                            <div className="flex items-center gap-3">
                                                {permissions.canManageFacilities && (
                                                    <button
                                                        onClick={() => handleOpenEditModal(facility)}
                                                        className="text-yellow-600 dark:text-yellow-400 hover:text-yellow-800 dark:hover:text-yellow-600"
                                                        title="Update Facility"
                                                    >
                                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path
                                                                strokeLinecap="round"
                                                                strokeLinejoin="round"
                                                                strokeWidth={2}
                                                                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                                            />
                                                        </svg>
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleOpenCredentialsModal(facility)}
                                                    className="text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-600"
                                                    title="Create/Update Credentials"
                                                >
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth={2}
                                                            d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                                                        />
                                                    </svg>
                                                </button>
                                                <button
                                                    onClick={() => handleOpenTokenModal(facility)}
                                                    className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-600"
                                                    title="Manage Token & Customer ID"
                                                >
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth={2}
                                                            d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
                                                        />
                                                    </svg>
                                                </button>
                                                <button
                                                    onClick={() => handleOpenPermissionsModal(facility)}
                                                    className="text-purple-600 dark:text-purple-400 hover:text-purple-800 dark:hover:text-purple-600"
                                                    title="Manage Route Permissions"
                                                >
                                                    <svg
                                                        className="w-5 h-5"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        viewBox="0 0 24 24"
                                                    >
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth={2}
                                                            d="M12 11c1.657 0 3-1.343 3-3S13.657 5 12 5 9 6.343 9 8s1.343 3 3 3zm0 2c-2.21 0-4 1.343-4 3v1h8v-1c0-1.657-1.79-3-4-3z"
                                                        />
                                                    </svg>
                                                </button>
                                                <button
                                                    onClick={() => handleOpenUploadModal(facility)}
                                                    className="text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-600"
                                                    title="Upload Rooms & Beds Excel"
                                                >
                                                    <svg
                                                        className="w-5 h-5"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        viewBox="0 0 24 24"
                                                    >
                                                        <path
                                                            strokeLinecap="round"
                                                            strokeLinejoin="round"
                                                            strokeWidth={2}
                                                            d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                                                        />
                                                    </svg>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Add / Update Facility Modal */}
            <Modal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                title={editingFacilityId ? 'Update Facility' : 'Add New Facility'}
                description={editingFacilityId ? 'Update the facility information below' : 'Enter the facility information below'}
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Facility Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.name}
                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            placeholder="e.g., Downtown Facility"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Facility ID <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.code}
                            onChange={(e) => {
                                // Only allow numbers and limit to 3 digits
                                const value = e.target.value.replace(/\D/g, '').slice(0, 3);
                                setFormData({ ...formData, code: value });
                            }}
                            placeholder="e.g., 001"
                            maxLength={3}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                        {formData.code && formData.code.length !== 3 && (
                            <p className="mt-1 text-xs text-red-500">Facility ID must be exactly 3 digits</p>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Address <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.address}
                            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                            placeholder="e.g., 123 Main Street"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            City <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.city}
                            onChange={(e) => {
                                // Only allow letters, spaces, hyphens, and apostrophes
                                const value = e.target.value.replace(/[^a-zA-Z\s'-]/g, '');
                                setFormData({ ...formData, city: value });
                            }}
                            placeholder="e.g., New York"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            State <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.state}
                            onChange={(e) => {
                                // Only allow letters, spaces, hyphens, and apostrophes
                                const value = e.target.value.replace(/[^a-zA-Z\s'-]/g, '');
                                setFormData({ ...formData, state: value });
                            }}
                            placeholder="e.g., New York"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Zip Code <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.zipCode || ''}
                            onChange={(e) => {
                                // Only allow numbers and limit to 5 digits
                                const value = e.target.value.replace(/\D/g, '').slice(0, 5);
                                setFormData({ ...formData, zipCode: value });
                            }}
                            placeholder="e.g., 10001"
                            maxLength={5}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                        {formData.zipCode && formData.zipCode.length !== 5 && (
                            <p className="mt-1 text-xs text-red-500">Zip Code must be exactly 5 digits</p>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Phone <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="tel"
                            required
                            value={formData.phone}
                            onChange={(e) => {
                                // Format phone number as XXX-XXX-XXXX
                                const formatted = formatPhoneNumber(e.target.value);
                                setFormData({ ...formData, phone: formatted });
                            }}
                            onBlur={(e) => {
                                // Ensure phone is properly formatted on blur
                                const digits = removePhoneFormatting(e.target.value);
                                if (digits.length === 10) {
                                    const formatted = formatPhoneNumber(digits);
                                    setFormData({ ...formData, phone: formatted });
                                }
                            }}
                            placeholder="e.g., 333-333-3333"
                            maxLength={12}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                        {formData.phone && removePhoneFormatting(formData.phone).length !== 10 && (
                            <p className="mt-1 text-xs text-red-500">Phone number must be exactly 10 digits</p>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            DHS ID <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={formData.dhsid || ''}
                            onChange={(e) => {
                                // Allow alphanumeric characters and limit to 7 characters
                                const value = e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 7);
                                setFormData({ ...formData, dhsid: value });
                            }}
                            placeholder="e.g., 12345 or ABC12"
                            maxLength={7}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                        {formData.dhsid && (formData.dhsid.length < 5 || formData.dhsid.length > 7) && (
                            <p className="mt-1 text-xs text-red-500">DHS ID must be between 5 and 7 alphanumeric characters</p>
                        )}
                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Unique field (sparse index allows multiple null values)</p>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Billing Email
                        </label>
                        <input
                            type="email"
                            value={formData.billingEmail || ''}
                            onChange={(e) => setFormData({ ...formData, billingEmail: e.target.value })}
                            placeholder="e.g., billing@facility.com"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                        {formData.billingEmail && formData.billingEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.billingEmail.trim()) && (
                            <p className="mt-1 text-xs text-red-500">Please enter a valid email address</p>
                        )}
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Organisation
                        </label>
                        <select
                            value={formData.organisationId || ''}
                            onChange={(e) => setFormData({ ...formData, organisationId: e.target.value })}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        >
                            
                            <option value="">-- Select an organisation  --</option>
                            {organisations.map((org) => (
                                <option key={org._id} value={org._id}>
                                    {org.name} {org.country ? `(${org.country}${org.state ? `, ${org.state}` : ''})` : ''}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Status <span className="text-red-500">*</span>
                        </label>
                        <select
                            required
                            value={formData.isActive ? 'active' : 'inactive'}
                            onChange={(e) => setFormData({ ...formData, isActive: e.target.value === 'active' })}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        >
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                        </select>
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            type="button"
                            onClick={handleCloseModal}
                            disabled={isSubmitting}
                            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isSubmitting
                                ? editingFacilityId
                                    ? 'Updating...'
                                    : 'Creating...'
                                : editingFacilityId
                                    ? 'Update Facility'
                                    : 'Create Facility'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Credentials Modal */}
            <Modal
                isOpen={isCredentialsModalOpen}
                onClose={handleCloseCredentialsModal}
                title={selectedFacility ? `Manage Credentials - ${selectedFacility.name}` : 'Manage Credentials'}
                description="Update email and password for this facility"
            >
                <form onSubmit={handleUpdateCredentials} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Email <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="email"
                            required
                            value={credentialsData.email}
                            onChange={(e) => setCredentialsData({ ...credentialsData, email: e.target.value })}
                            placeholder="facility@example.com"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-1">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                                Password <span className="text-red-500">*</span>
                            </label>
                            <button
                                type="button"
                                onClick={() => {
                                    const newPassword = generateSecurePassword(16);
                                    setCredentialsData({ ...credentialsData, password: newPassword });
                                    const validation = validatePasswordStrength(newPassword);
                                    setPasswordValidation(validation);
                                    toast.success('Secure password generated!');
                                }}
                                className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-600 font-medium flex items-center gap-1"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                                    />
                                </svg>
                                Generate Password
                            </button>
                        </div>
                        <input
                            type={user?.role === 'admin' ? 'text' : 'password'}
                            required
                            value={credentialsData.password}
                            onChange={(e) => {
                                setCredentialsData({ ...credentialsData, password: e.target.value });
                                // Real-time validation
                                if (e.target.value) {
                                    const validation = validatePasswordStrength(e.target.value);
                                    setPasswordValidation(validation);
                                } else {
                                    setPasswordValidation(null);
                                }
                            }}
                            placeholder="Enter secure password or click 'Generate Password'"
                            className={`w-full px-3 py-2 border rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:border-transparent outline-none ${passwordValidation && !passwordValidation.isValid
                                ? 'border-red-500 dark:border-red-500 focus:ring-red-500'
                                : 'border-gray-300 dark:border-gray-600 focus:ring-blue-500'
                                }`}
                        />
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            type="button"
                            onClick={handleCloseCredentialsModal}
                            disabled={isUpdatingCredentials}
                            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isUpdatingCredentials}
                            className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isUpdatingCredentials ? 'Updating...' : 'Update Credentials'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Token & Customer ID Modal */}
            <Modal
                isOpen={isTokenModalOpen}
                onClose={handleCloseTokenModal}
                title={selectedFacility ? `Manage Token & Customer ID - ${selectedFacility.name}` : 'Manage Token & Customer ID'}
                description="Update token and customer ID for this facility"
            >
                <form onSubmit={handleUpdateToken} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Token <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={tokenData.token}
                            onChange={(e) => setTokenData({ ...tokenData, token: e.target.value })}
                            placeholder="Enter token"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Customer ID <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="text"
                            required
                            value={tokenData.customerId}
                            onChange={(e) => setTokenData({ ...tokenData, customerId: e.target.value })}
                            placeholder="Enter customer ID"
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            type="button"
                            onClick={handleCloseTokenModal}
                            disabled={isUpdatingToken}
                            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={isUpdatingToken}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isUpdatingToken ? 'Updating...' : 'Update Token & Customer ID'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Design-only: Route Permissions Modal */}
            <Modal
                isOpen={isPermissionsModalOpen}
                onClose={handleClosePermissionsModal}
                title={
                    permissionsFacility
                        ? `Manage Permissions - ${permissionsFacility.name}`
                        : 'Manage Permissions'
                }
                description="Choose which pages this facility user can see. (Design only, not yet connected to backend.)"
            >
                <div className="space-y-4">
                    <div className="max-h-80 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-md p-3 bg-gray-50 dark:bg-gray-900">
                        {routeOptions.map((route) => (
                            <label
                                key={route.path}
                                className="flex items-center justify-between gap-3 py-2 px-2 rounded hover:bg-white dark:hover:bg-gray-800"
                            >
                                <div className="flex flex-col">
                                    <span className="text-sm font-medium text-gray-900 dark:text-gray-100">
                                        {route.label}
                                    </span>
                                    <span className="text-xs text-gray-500 dark:text-gray-400">
                                        {route.path}
                                    </span>
                                </div>
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                    checked={selectedRoutes.includes(route.path)}
                                    onChange={() => handleToggleRoute(route.path)}
                                />
                            </label>
                        ))}
                    </div>

                    <div className="flex justify-end gap-3 pt-2">
                        <button
                            type="button"
                            onClick={handleClosePermissionsModal}
                            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
                        >
                            Close
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                toast.success('Permissions updated (design only)');
                                handleClosePermissionsModal();
                            }}
                            className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-md transition-colors"
                        >
                            Save
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Upload Excel Modal */}
            <Modal
                isOpen={isUploadModalOpen}
                onClose={handleCloseUploadModal}
                title={uploadFacility ? `Upload Rooms & Beds - ${uploadFacility.name}` : 'Upload Rooms & Beds'}
                description="Upload an Excel file to import rooms and beds in bulk for this facility"
            >
                <div className="space-y-4">
                    {/* Download Template Button */}
                    <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
                        <div>
                            <p className="text-sm font-medium text-gray-900 dark:text-gray-200">
                                Need a template?
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">
                                Download a sample CSV template to get started
                            </p>
                        </div>
                        <a
                            href="/roomtemplate.csv"
                            download="roomtemplate"
                            className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-md transition-colors"
                        >
                            <svg
                                className="w-4 h-4"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                                />
                            </svg>
                            Download Template
                        </a>
                    </div>

                    {/* File Upload */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Select Excel File <span className="text-red-500">*</span>
                        </label>
                        <input
                            type="file"
                            accept=".xlsx,.xls"
                            onChange={handleFileUpload}
                            disabled={isUploading}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50"
                        />
                        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                            Supported formats: .xlsx, .xls | Maximum file size: 10MB
                        </p>
                    </div>

                    {/* Error Display */}
                    {uploadError && (
                        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3">
                            <p className="text-sm text-red-800 dark:text-red-200">{uploadError}</p>
                        </div>
                    )}

                    {/* Uploading Status */}
                    {isUploading && (
                        <div className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400">
                            <svg
                                className="animate-spin h-4 w-4"
                                xmlns="http://www.w3.org/2000/svg"
                                fill="none"
                                viewBox="0 0 24 24"
                            >
                                <circle
                                    className="opacity-25"
                                    cx="12"
                                    cy="12"
                                    r="10"
                                    stroke="currentColor"
                                    strokeWidth="4"
                                ></circle>
                                <path
                                    className="opacity-75"
                                    fill="currentColor"
                                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                ></path>
                            </svg>
                            Uploading and processing file...
                        </div>
                    )}

                    {/* Actions */}
                    <div className="flex justify-end gap-3 pt-4">
                        <button
                            type="button"
                            onClick={handleCloseUploadModal}
                            disabled={isUploading}
                            className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
                        >
                            Close
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
}
