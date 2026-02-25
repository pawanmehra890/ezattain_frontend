'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { getShelters, createShelter, updateShelterCredentials, deleteShelter, type Shelter, type CreateShelterRequest } from '@/lib/api/shelters';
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

export default function SheltersPage() {
    const { user } = useAuth();
    const permissions = getPermissions(user);
    const [shelters, setShelters] = useState<Shelter[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isCredentialsModalOpen, setIsCredentialsModalOpen] = useState(false);
    const [isTokenModalOpen, setIsTokenModalOpen] = useState(false);
    const [selectedShelter, setSelectedShelter] = useState<Shelter | null>(null);
    const [editingShelterId, setEditingShelterId] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isUpdatingCredentials, setIsUpdatingCredentials] = useState(false);
    const [isUpdatingToken, setIsUpdatingToken] = useState(false);
    const [formData, setFormData] = useState<CreateShelterRequest>({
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
    const [selectedOrganisationId, setSelectedOrganisationId] = useState<string>('');
    const [currentPage, setCurrentPage] = useState(1);
    const [totalCount, setTotalCount] = useState(0);
    const PAGE_LIMIT = 10;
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

    // Design-only: per-shelter route visibility (UI only for now)
    const [isPermissionsModalOpen, setIsPermissionsModalOpen] = useState(false);
    const [permissionsShelter, setPermissionsShelter] = useState<Shelter | null>(null);
    const [selectedRoutes, setSelectedRoutes] = useState<string[]>([]);

    // Upload Excel modal states
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [uploadShelter, setUploadShelter] = useState<Shelter | null>(null);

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

    // Fetch shelters and organisations on mount
    useEffect(() => {
        fetchShelters({ page: 1 });
        fetchOrganisations();
    }, []);

    // Re-fetch when search, org filter, or page changes (debounce search)
    useEffect(() => {
        const timeoutId = setTimeout(() => {
            fetchShelters({ page: 1 });
            setCurrentPage(1);
        }, searchQuery ? 500 : 0);
        return () => clearTimeout(timeoutId);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchQuery, selectedOrganisationId]);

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

    const fetchShelters = async (opts?: { page?: number }) => {
        setIsLoading(true);
        const page = opts?.page ?? currentPage;
        try {
            const response = await getShelters({
                search: searchQuery || undefined,
                organisationId: selectedOrganisationId || undefined,
                page,
                limit: PAGE_LIMIT,
            });
            if (response.error) {
                toast.error(response.error);
                return;
            }
            const raw = response.data?.data as any;
            if (raw && typeof raw === 'object' && 'data' in raw && Array.isArray(raw.data)) {
                // Paginated response: { data: [...], total, page, limit }
                setShelters(raw.data);
                setTotalCount(raw.total ?? 0);
                setCurrentPage(raw.page ?? page);
            } else if (Array.isArray(raw)) {
                setShelters(raw);
                setTotalCount(raw.length);
                setCurrentPage(page);
            } else if (raw) {
                setShelters([raw]);
                setTotalCount(1);
                setCurrentPage(page);
            }
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to fetch facilities');
        } finally {
            setIsLoading(false);
        }
    };

    // shelters already contains the current page's data from the server
    const filteredShelters = shelters;
    const paginatedShelters = shelters;

    const handleOpenModal = () => {
        // Open in "create" mode
        setEditingShelterId(null);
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
        setEditingShelterId(null);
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

    const handleOpenEditModal = (shelter: Shelter) => {
        // Extract organisationId from shelter if it exists
        const organisationId = (shelter as any).organisationId || '';
        // Open same modal in "edit" mode with existing shelter data
        setEditingShelterId(shelter._id);
        setFormData({
            name: shelter.name,
            code: shelter.code,
            address: shelter.address || '',
            city: shelter.city,
            state: shelter.state || '',
            phone: formatPhoneNumber(shelter.phone), // Format phone with dashes
            dhsid: shelter.dhsid || '',
            zipCode: shelter.zipCode || '',
            billingEmail: shelter.billingEmail || '',
            isActive: shelter.isActive ?? true,
        });
        setIsModalOpen(true);
    };

    const handleOpenCredentialsModal = (shelter: Shelter) => {
        setSelectedShelter(shelter);
        setCredentialsData({
            email: shelter.email || '',
            password: '',
        });
        setIsCredentialsModalOpen(true);
    };

    const handleCloseCredentialsModal = () => {
        setIsCredentialsModalOpen(false);
        setSelectedShelter(null);
        setCredentialsData({
            email: '',
            password: '',
        });
        setPasswordValidation(null);
    };

    const handleOpenTokenModal = (shelter: Shelter) => {
        setSelectedShelter(shelter);
        setTokenData({
            token: shelter.token || '',
            customerId: shelter.customerId?.toString() || '',
        });
        setIsTokenModalOpen(true);
    };

    const handleCloseTokenModal = () => {
        setIsTokenModalOpen(false);
        setSelectedShelter(null);
        setTokenData({
            token: '',
            customerId: '',
        });
    };

    const handleOpenPermissionsModal = (shelter: Shelter) => {
        // For now we only focus on UI design: start with all routes unchecked
        setPermissionsShelter(shelter);
        setSelectedRoutes([]);
        setIsPermissionsModalOpen(true);
    };

    const handleClosePermissionsModal = () => {
        setIsPermissionsModalOpen(false);
        setPermissionsShelter(null);
        setSelectedRoutes([]);
    };

    const handleToggleRoute = (path: string) => {
        setSelectedRoutes((prev) =>
            prev.includes(path) ? prev.filter((p) => p !== path) : [...prev, path]
        );
    };

    const handleOpenUploadModal = (shelter: Shelter) => {
        setUploadShelter(shelter);
        setUploadError(null);
        setIsUploadModalOpen(true);
    };

    const handleCloseUploadModal = () => {
        setIsUploadModalOpen(false);
        setUploadShelter(null);
        setUploadError(null);
    };

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !uploadShelter) return;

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

                const response = await uploadRoomsExcelAdmin(base64Data, uploadShelter._id);
                if (response.error) {
                    setUploadError(response.error);
                    toast.error(response.error);
                } else {
                    setIsUploadModalOpen(false);
                    toast.success('Rooms and beds uploaded successfully!');
                    setUploadShelter(null);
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

    const handleDeleteShelter = async (shelter: Shelter) => {
        if (!window.confirm(`Are you sure you want to delete shelter "${shelter.name}"?`)) {
            return;
        }

        try {
            const response = await deleteShelter(shelter._id);
            if (response.error) {
                toast.error(response.error);
                return;
            }

            toast.success('Shelter deleted successfully!');
            await fetchShelters();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to delete shelter');
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);

        try {
            // Validate Shelter ID: must be exactly 3 digits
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

            if (editingShelterId) {
                payload.id = editingShelterId;
            }

            const response = await createShelter(payload);
            if (response.error) {
                toast.error(response.error);
                return;
            }

            toast.success(editingShelterId ? 'Shelter updated successfully!' : 'Shelter created successfully!');

            handleCloseModal();
            await fetchShelters();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to save shelter');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleUpdateCredentials = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedShelter) return;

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
            const response = await updateShelterCredentials(selectedShelter._id, credentialsData);
            if (response.error) {
                toast.error(response.error);
                return;
            }

            toast.success('Credentials updated successfully!');
            handleCloseCredentialsModal();
            await fetchShelters();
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

            // Fetch ALL matching records (no page limit) for the export
            const exportResponse = await getShelters({
                search: searchQuery || undefined,
                organisationId: selectedOrganisationId || undefined,
                page: 1,
                limit: 10000,
            });
            const exportRaw = exportResponse.data?.data as any;
            const exportShelters: Shelter[] = exportRaw && typeof exportRaw === 'object' && 'data' in exportRaw
                ? exportRaw.data
                : Array.isArray(exportRaw) ? exportRaw : exportRaw ? [exportRaw] : [];

            if (exportShelters.length === 0) {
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

            doc.text(`Total Records: ${exportShelters.length}`, 20, yPos);

            // Generated timestamp on the same line, aligned right
            const generatedText = `Generated: ${moment().format('MM/DD/YYYY HH:mm:ss')}`;
            const generatedTextWidth = doc.getTextWidth(generatedText);
            doc.text(generatedText, pageWidth - 20 - generatedTextWidth, yPos);
            yPos += 5;

            // Generated by user name (small text)
            doc.text(`Generated by: ${generatedByName}`, 20, yPos);
            yPos += 8;

            // Prepare table data
            const tableData = exportShelters.map((shelter, index) => {
                const emailLogin = shelter.email || '-';
                const status = shelter.isActive ? 'Active' : 'Inactive';

                return [
                    index + 1, // S.no
                    shelter.name || '-', // Shelter Name
                    shelter.code || '-', // SID
                    shelter.dhsid || '-', // DHSID
                    shelter.phone || '-', // Phone
                    shelter.city || '-', // City
                    shelter.state || '-', // State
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
                head: [['S.no', 'Shelter Name', 'SID', 'DHS ID', 'Phone', 'City', 'State', 'Email Login']],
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
            // For shelters report, always use Ezattain as organization name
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
        if (!selectedShelter) return;

        if (!tokenData.token || !tokenData.customerId) {
            toast.error('Please fill in both Token and Customer ID');
            return;
        }

        setIsUpdatingToken(true);

        try {
            // Use same POST API with only id, token, and customerId
            const payload: any = {
                id: selectedShelter._id,
                token: tokenData.token,
                customerId: tokenData.customerId,
            };

            const response = await createShelter(payload);
            if (response.error) {
                toast.error(response.error);
                return;
            }

            toast.success('Token and Customer ID updated successfully!');
            handleCloseTokenModal();
            await fetchShelters();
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
                <p className="text-gray-600 dark:text-gray-400">Manage all facility records</p>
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
                    <div className="relative">
                        <select
                            value={selectedOrganisationId}
                            onChange={(e) => setSelectedOrganisationId(e.target.value)}
                            className="block w-full pl-3 pr-8 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none appearance-none min-w-[180px]"
                        >
                            <option value="">All Organizations</option>
                            {organisations.map((org) => (
                                <option key={org._id} value={org._id}>
                                    {org.name}
                                </option>
                            ))}
                        </select>
                        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2 text-gray-400">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleExportPDF}
                            disabled={isLoading || totalCount === 0}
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
                            ) : filteredShelters.length === 0 ? (
                                <tr>
                                    <td colSpan={10} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                        No facilities found
                                    </td>
                                </tr>
                            ) : (
                                paginatedShelters.map((shelter, index) => (
                                    <tr key={shelter._id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {(currentPage - 1) * PAGE_LIMIT + index + 1}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {shelter.code}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {shelter.dhsid || '-'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                            {shelter.name}
                                        </td>

                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {shelter.phone}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {shelter.city}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {shelter.state || '-'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {shelter.email || '-'}
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${shelter.isActive ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                                                }`}>
                                                {shelter.isActive ? 'Active' : 'Inactive'}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                                            <div className="flex items-center gap-3">
                                                {permissions.canManageShelters && (
                                                    <button
                                                        onClick={() => handleOpenEditModal(shelter)}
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
                                                    onClick={() => handleOpenCredentialsModal(shelter)}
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
                                                    onClick={() => handleOpenTokenModal(shelter)}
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
                                                    onClick={() => handleOpenPermissionsModal(shelter)}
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
                                                    onClick={() => handleOpenUploadModal(shelter)}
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

                {/* Pagination */}
                {totalCount > PAGE_LIMIT && (
                    <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between">
                        <p className="text-sm text-gray-600 dark:text-gray-400">
                            Showing {((currentPage - 1) * PAGE_LIMIT) + 1}–{Math.min(currentPage * PAGE_LIMIT, totalCount)} of {totalCount}
                        </p>
                        <div className="flex items-center gap-1">
                            <button
                                onClick={() => fetchShelters({ page: currentPage - 1 })}
                                disabled={currentPage === 1 || isLoading}
                                className="px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                Previous
                            </button>

                            {Array.from({ length: Math.ceil(totalCount / PAGE_LIMIT) }, (_, i) => i + 1)
                                .filter(p => p === 1 || p === Math.ceil(totalCount / PAGE_LIMIT) || Math.abs(p - currentPage) <= 1)
                                .reduce<(number | '...')[]>((acc, p, idx, arr) => {
                                    if (idx > 0 && p - (arr[idx - 1] as number) > 1) acc.push('...');
                                    acc.push(p);
                                    return acc;
                                }, [])
                                .map((p, idx) =>
                                    p === '...' ? (
                                        <span key={`ellipsis-${idx}`} className="px-2 text-gray-400">…</span>
                                    ) : (
                                        <button
                                            key={p}
                                            onClick={() => fetchShelters({ page: p as number })}
                                            disabled={isLoading}
                                            className={`px-3 py-1.5 text-sm rounded-md border ${currentPage === p ? 'bg-blue-600 border-blue-600 text-white' : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'} disabled:cursor-not-allowed`}
                                        >
                                            {p}
                                        </button>
                                    )
                                )}

                            <button
                                onClick={() => fetchShelters({ page: currentPage + 1 })}
                                disabled={currentPage === Math.ceil(totalCount / PAGE_LIMIT) || isLoading}
                                className="px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                                Next
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {/* Add / Update Shelter Modal */}
            <Modal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                title={editingShelterId ? 'Update Facility' : 'Add New Facility'}
                description={editingShelterId ? 'Update the facility information below' : 'Enter the facility information below'}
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
                                ? editingShelterId
                                    ? 'Updating...'
                                    : 'Creating...'
                                : editingShelterId
                                    ? 'Update Shelter'
                                    : 'Create Shelter'}
                        </button>
                    </div>
                </form>
            </Modal>

            {/* Credentials Modal */}
            <Modal
                isOpen={isCredentialsModalOpen}
                onClose={handleCloseCredentialsModal}
                title={selectedShelter ? `Manage Credentials - ${selectedShelter.name}` : 'Manage Credentials'}
                description="Update email and password for this shelter"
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
                            placeholder="shelter@example.com"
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
                title={selectedShelter ? `Manage Token & Customer ID - ${selectedShelter.name}` : 'Manage Token & Customer ID'}
                description="Update token and customer ID for this shelter"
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
                    permissionsShelter
                        ? `Manage Permissions - ${permissionsShelter.name}`
                        : 'Manage Permissions'
                }
                description="Choose which pages this shelter user can see. (Design only, not yet connected to backend.)"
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
                title={uploadShelter ? `Upload Rooms & Beds - ${uploadShelter.name}` : 'Upload Rooms & Beds'}
                description="Upload an Excel file to import rooms and beds in bulk for this shelter"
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
