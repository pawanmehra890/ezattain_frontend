'use client';

import { useState, useEffect } from 'react';
import { SortableHeader, SortOrder } from '@/components/SortableHeader';
import toast from 'react-hot-toast';
import { getShelters, createShelter, updateShelterCredentials, deleteShelter, resolveShelterId, isShelterPending, type Shelter, type CreateShelterRequest } from '@/lib/api/shelters';
import { getCountries, getStatesByCountry, type Country, type State } from '@/lib/api/geo';
import { getOrganisations, type Organisation } from '@/lib/api/organisations';
import { type Company } from '@/lib/api/companies';
import CompanyDropdown from '@/components/CompanyDropdown';
import { formatDateMDY } from '@/lib/utils/date';
import { formatPhoneNumber, removePhoneFormatting } from '@/lib/utils/phone';
import { generateSecurePassword, validatePasswordStrength } from '@/lib/utils/password';
import { getAdminLogo, getShelterLogo, uploadShelterLogo, isBase64ImageData } from '@/lib/api/logos';
import { uploadRoomsExcelAdmin } from '@/lib/api/rooms';
import Modal from '@/components/Modal';
import ImageCropper from '@/components/ImageCropper';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { formatFullDateTimeInTimezone, formatFilenameTimestamp } from '@/lib/utils/timezone';
import { getPermissions } from '@/lib/permissions';
import { setupPDFHeader, addPDFFooter } from '@/lib/utils/pdfHelpers';
import Pagination from '@/components/Pagination';
import { Pencil, Lock, KeyRound, Upload, RefreshCw, Trash2 } from 'lucide-react';
import { COUNTRY_CODES, parsePhoneWithCountryCode } from '@/lib/constants/countryCodes';
import SearchablePhoneDropdown from '@/components/SearchablePhoneDropdown';
import SearchableTimezoneDropdown from '@/components/SearchableTimezoneDropdown';
import { triggerSync } from '@/lib/api/sync';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import moment from 'moment';
import { TIMEZONES } from './timezones';

export default function SheltersPage() {
    const { user } = useAuth();
    const timezone = useTimezone();
    const permissions = getPermissions(user);
    const isAdmin = user?.role === 'admin';
    const [shelters, setShelters] = useState<Shelter[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [isCredentialsModalOpen, setIsCredentialsModalOpen] = useState(false);
    const [isTokenModalOpen, setIsTokenModalOpen] = useState(false);
    const [selectedShelter, setSelectedShelter] = useState<Shelter | null>(null);
    const [editingShelterId, setEditingShelterId] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isUpdatingCredentials, setIsUpdatingCredentials] = useState(false);
    const [isUpdatingToken, setIsUpdatingToken] = useState(false);
    const [syncingDeptForShelter, setSyncingDeptForShelter] = useState<string | null>(null);
    const [deletingShelterId, setDeletingShelterId] = useState<string | null>(null);
    const [formData, setFormData] = useState<CreateShelterRequest & { phoneCode?: string }>({
        name: '',
        address: '',
        city: '',
        state: '',
        country: '',
        phone: '',
        phoneCode: '+1',
        email: '',
        dhsid: '',
        zipCode: '',
        billingEmail: '',
        isActive: true,
        organisationId: '',
        companyId: '',
    });
    const [organisations, setOrganisations] = useState<Organisation[]>([]);
    const [selectedOrganisationId, setSelectedOrganisationId] = useState<string>('');
    const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
    const [currentPage, setCurrentPage] = useState(1);
    const [totalCount, setTotalCount] = useState(0);
    const [pageSize, setPageSize] = useState(15);
    const [isExportingPDF, setIsExportingPDF] = useState(false);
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
        attendance_timezone: '',
    });

    // Geo data for country/state dropdowns
    const [geoCountries, setGeoCountries] = useState<Country[]>([]);
    const [geoStates, setGeoStates] = useState<State[]>([]);
    const [isLoadingGeoStates, setIsLoadingGeoStates] = useState(false);


    // Upload Excel modal states
    const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [uploadShelter, setUploadShelter] = useState<Shelter | null>(null);

    // Logo states (embedded in Add/Edit modal)
    const [modalLogoPreview, setModalLogoPreview] = useState<string | null>(null);
    /** Set only when the user crops a new image in this session (never for existing CDN URLs). */
    const [pendingLogoBase64, setPendingLogoBase64] = useState<string | null>(null);
    const [isUploadingLogo, setIsUploadingLogo] = useState(false);
    const [logoCropSrc, setLogoCropSrc] = useState<string | null>(null);

    // Fetch shelters, organisations, and countries on mount
    useEffect(() => {
        fetchShelters({ page: 1 });
        fetchOrganisations();
        getCountries().then((r) => { if (r.data) setGeoCountries(r.data); });
    }, []);

    // Re-fetch only on pageSize change — search/filter via Search button
    useEffect(() => {
        fetchShelters({ page: 1, organisationId: selectedOrganisationId, companyId: selectedCompany?.id || '', search: searchQuery });
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [pageSize]);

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

    const fetchShelters = async (opts?: { page?: number; organisationId?: string; companyId?: string; search?: string; sortBy?: string; sortOrder?: string }) => {
        setIsLoading(true);
        const page = opts?.page ?? currentPage;
        // Use explicitly passed values when provided, otherwise fall back to current state
        const orgId = opts?.organisationId !== undefined ? opts.organisationId : selectedOrganisationId;
        const compId = opts?.companyId !== undefined ? opts.companyId : selectedCompany?.id || '';
        const searchTerm = opts?.search !== undefined ? opts.search : searchQuery;
        try {
            const response = await getShelters({
                search: searchTerm || undefined,
                organisationId: orgId || undefined,
                companyId: compId || undefined,
                page,
                limit: pageSize,
                sortBy: opts?.sortBy || sortBy,
                sortOrder: (opts?.sortOrder || sortOrder) as 'ASC' | 'DESC' | undefined,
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

    // Sort shelters by name
    const sortShelters = (items: Shelter[], direction: 'asc' | 'desc' = 'asc'): Shelter[] => {
        return [...items].sort((a, b) => {
            const nameA = (a.name || '').toLowerCase();
            const nameB = (b.name || '').toLowerCase();
            return direction === 'asc' ? nameA.localeCompare(nameB) : nameB.localeCompare(nameA);
        });
    };

    // shelters already contains the current page's data from the server
    const filteredShelters = shelters;
    const paginatedShelters = shelters;

    const handleOpenModal = () => {
        // Open in "create" mode
        setEditingShelterId(null);
        setFormData({
            name: '',
            address: '',
            city: '',
            state: '',
            country: '',
            phone: '',
            phoneCode: '+1',
            dhsid: '',
            zipCode: '',
            billingEmail: '',
            isActive: true,
            organisationId: '',
            companyId: '',
        });
        setGeoStates([]);
        setModalLogoPreview(null);
        setPendingLogoBase64(null);
        setIsModalOpen(true);
    };

    const handleCloseModal = () => {
        setIsModalOpen(false);
        setEditingShelterId(null);
        setFormData({
            name: '',
            address: '',
            city: '',
            state: '',
            country: '',
            phone: '',
            phoneCode: '+1',
            dhsid: '',
            zipCode: '',
            billingEmail: '',
            isActive: true,
            organisationId: '',
            companyId: '',
        });
        setGeoStates([]);
        setModalLogoPreview(null);
        setPendingLogoBase64(null);
        setLogoCropSrc(null);
    };

    const handleOpenEditModal = async (shelter: Shelter) => {
        setEditingShelterId(resolveShelterId(shelter));
        const parsedPhone = parsePhoneWithCountryCode(shelter.phone || '', (shelter as any).countryCode);
        setFormData({
            name: shelter.name,
            address: shelter.address || '',
            city: shelter.city,
            state: shelter.state || '',
            country: shelter.country || '',
            phone: formatPhoneNumber(parsedPhone.number),
            phoneCode: parsedPhone.code,
            dhsid: shelter.dhsid || '',
            zipCode: shelter.zipCode || '',
            billingEmail: shelter.billingEmail || '',
            isActive: shelter.isActive ?? true,
            organisationId: shelter.organisationId || '',
            companyId: shelter.companyId || '',
        });

        // Pre-load states for the shelter's existing country
        // Guard against race condition: countries may not be loaded yet
        setGeoStates([]);
        const shelterCountry = shelter.country;
        const shelterState = shelter.state;
        if (shelterCountry) {
            // Use already-loaded countries list or fetch fresh
            let countriesList = geoCountries;
            if (countriesList.length === 0) {
                const res = await getCountries();
                if (res.data) {
                    setGeoCountries(res.data);
                    countriesList = res.data;
                }
            }
            const matched = countriesList.find(
                (c) => c.name.toLowerCase().trim() === shelterCountry.toLowerCase().trim() ||
                  c.code.toLowerCase().trim() === shelterCountry.toLowerCase().trim()
            );
            if (matched) {
                setFormData((prev) => ({ ...prev, country: matched.name }));
                setIsLoadingGeoStates(true);
                const statesRes = await getStatesByCountry(matched.id);
                if (statesRes.data) {
                    setGeoStates(statesRes.data);
                    if (shelterState) {
                        const matchedState = statesRes.data.find(
                            (s) => s.name.toLowerCase().trim() === shelterState.toLowerCase().trim() ||
                              (s.code && s.code.toLowerCase().trim() === shelterState.toLowerCase().trim())
                        );
                        if (matchedState) {
                            setFormData((prev) => ({ ...prev, state: matchedState.name }));
                        }
                    }
                }
                setIsLoadingGeoStates(false);
            }
        }

        setIsModalOpen(true);
        setPendingLogoBase64(null);
        // Load existing shelter logo for preview
        setModalLogoPreview(shelter.logo || null);
        if (!shelter.logo) {
            const shelterId = resolveShelterId(shelter);
            if (shelterId) {
                getShelterLogo(shelterId).then((r) => {
                    if (r.data?.logo) setModalLogoPreview(r.data.logo);
                    else if (r.data?.file) setModalLogoPreview(r.data.file);
                });
            }
        }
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
            attendance_timezone: shelter.attendance_timezone || '',
        });
        setIsTokenModalOpen(true);
    };

    const handleCloseTokenModal = () => {
        setIsTokenModalOpen(false);
        setSelectedShelter(null);
        setTokenData({
            token: '',
            customerId: '',
            attendance_timezone: '',
        });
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

    const handleLogoFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
        if (file.size > 2 * 1024 * 1024) { toast.error('Logo must be under 2MB'); return; }
        const reader = new FileReader();
        reader.onload = (ev) => {
            const base64 = ev.target?.result as string;
            if (base64) setLogoCropSrc(base64);
        };
        reader.readAsDataURL(file);
    };

    const handleLogoCropDone = async (cropped: string) => {
        setLogoCropSrc(null);
        setModalLogoPreview(cropped);
        setPendingLogoBase64(cropped);
        // If editing an existing shelter, upload immediately
        if (editingShelterId) {
            setIsUploadingLogo(true);
            try {
                const res = await uploadShelterLogo(cropped, editingShelterId);
                if (res.error) toast.error(res.error);
                else {
                    toast.success('Logo updated successfully');
                    setModalLogoPreview(res.data?.logo || cropped);
                    setPendingLogoBase64(null);
                }
            } catch { toast.error('Failed to upload logo'); }
            finally { setIsUploadingLogo(false); }
        }
        // For new shelters, we'll upload after creation via handleSubmit
    };

    const handleDeleteShelter = async (shelter: Shelter): Promise<boolean> => {
        if (!isAdmin || !isShelterPending(shelter)) return false;

        if (!window.confirm(`Are you sure you want to delete facility "${shelter.name}"? This cannot be undone.`)) {
            return false;
        }

        setDeletingShelterId(shelter._id);
        try {
            const response = await deleteShelter(shelter._id);
            if (response.error) {
                toast.error(response.error);
                return false;
            }

            toast.success('Facility deleted successfully!');
            await fetchShelters();
            return true;
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to delete facility');
            return false;
        } finally {
            setDeletingShelterId(null);
        }
    };

    const handleDeleteFromModal = async () => {
        const shelter = shelters.find((s) => resolveShelterId(s) === editingShelterId);
        if (!shelter) return;
        const deleted = await handleDeleteShelter(shelter);
        if (deleted) handleCloseModal();
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);

        try {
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

            // Validate zipCode / pincode — optional but if provided must be 3-10 alphanumeric chars
            if (formData.zipCode && formData.zipCode.trim()) {
                const zipCodeRegex = /^[A-Za-z0-9\s-]{3,10}$/;
                if (!zipCodeRegex.test(formData.zipCode.trim())) {
                    toast.error('Zip Code / Pincode must be 3–10 alphanumeric characters');
                    setIsSubmitting(false);
                    return;
                }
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
                address: formData.address,
                city: formData.city,
                state: formData.state,
                ...(formData.country && formData.country.trim() && { country: formData.country.trim() }),
                phone: phoneDigits, // Send without dashes (10 digits only)
                countryCode: formData.phoneCode,
                dhsid: formData.dhsid.trim(), // Required field
                ...(formData.zipCode && formData.zipCode.trim() && { zipCode: formData.zipCode.trim() }),
                ...(formData.billingEmail && formData.billingEmail.trim() && { billingEmail: formData.billingEmail.trim() }),
                isActive: formData.isActive ?? true,
                ...(formData.organisationId && formData.organisationId.trim() && { organisationId: formData.organisationId }),
                ...(formData.companyId && formData.companyId.trim() && { companyId: formData.companyId }),
            };

            // Debug: Log the phone number being sent
            console.log('Phone number in formData:', formData.phone);
            console.log('Phone digits after formatting removal:', phoneDigits);
            console.log('Full payload:', payload);

            const updateShelterId = editingShelterId;
            if (updateShelterId) {
                payload.id = updateShelterId;
            }

            const response = await createShelter(payload);
            if (response.error) {
                toast.error(response.error);
                return;
            }

            toast.success(payload.id ? 'Facility updated successfully!' : 'Facility created successfully!');

            // Logo upload only when creating a new facility with a cropped image
            if (!payload.id && pendingLogoBase64 && isBase64ImageData(pendingLogoBase64) && response.data) {
                const newId = resolveShelterId((response.data as any)?.data)
                    || resolveShelterId(response.data as any);
                if (newId) {
                    try { await uploadShelterLogo(pendingLogoBase64, newId); } catch { /* non-fatal */ }
                }
            }

            handleCloseModal();
            await fetchShelters();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to save facility');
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

    const [sortBy, setSortBy] = useState<string>('createdAt');
    const [sortOrder, setSortOrder] = useState<SortOrder>('DESC');

    const handleSort = (field: string, order: SortOrder) => {
        setSortBy(field);
        setSortOrder(order);
        setCurrentPage(1);
        fetchShelters({ page: 1, organisationId: selectedOrganisationId, companyId: selectedCompany?.id || '', search: searchQuery, sortBy: field, sortOrder: order });
    };

    const handleSearch = () => {
        setCurrentPage(1);
        fetchShelters({ page: 1, organisationId: selectedOrganisationId, companyId: selectedCompany?.id || '', search: searchQuery });
    };

    const handleExportPDF = async () => {
        try {
            setIsExportingPDF(true);
            toast.loading('Generating PDF...', { id: 'pdf-export' });

            // Fetch ALL matching records (no page limit) for the export
            const exportResponse = await getShelters({
                search: searchQuery || undefined,
                organisationId: selectedOrganisationId || undefined,
                companyId: selectedCompany?.id || undefined,
                page: 1,
                limit: 10000,
                sortBy,
                sortOrder,
            });
            const exportRaw = exportResponse.data?.data as any;
            const exportShelters: Shelter[] = exportRaw && typeof exportRaw === 'object' && 'data' in exportRaw
                ? exportRaw.data
                : Array.isArray(exportRaw) ? exportRaw : exportRaw ? [exportRaw] : [];

            if (exportShelters.length === 0) {
                toast.error('No facilities to export', { id: 'pdf-export' });
                setIsExportingPDF(false);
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
            const headerY = 30;
            const leftLogoX = 10;
            const maxLogoHeight = 18; // mm — matches pdfHelpers standard
            const maxLogoWidth = 28;  // cap width for wide logos

            // Add admin logo on the left side if available
            if (adminLogoBase64) {
                try {
                    // Get natural image dimensions to preserve aspect ratio
                    const imgDimensions = await new Promise<{ width: number; height: number }>((resolve) => {
                        const img = new Image();
                        img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
                        img.onerror = () => resolve({ width: 1, height: 1 });
                        img.src = adminLogoBase64 as string;
                    });
                    const aspectRatio = imgDimensions.width / imgDimensions.height;
                    let logoH = maxLogoHeight;
                    let logoW = logoH * aspectRatio;
                    if (logoW > maxLogoWidth) { logoW = maxLogoWidth; logoH = logoW / aspectRatio; }
                    doc.addImage(adminLogoBase64, 'PNG', leftLogoX, headerY - logoH / 2, logoW, logoH);
                } catch (error) {
                    console.error('Failed to add admin logo to PDF:', error);
                    doc.setDrawColor(200, 200, 200);
                    doc.setLineWidth(0.5);
                    doc.circle(leftLogoX + 10, headerY, 10, 'S');
                }
            } else {
                doc.setDrawColor(200, 200, 200);
                doc.setLineWidth(0.5);
                doc.circle(leftLogoX + 10, headerY, 10, 'S');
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

            const rightX = pageWidth - 10;
            doc.text(`Report type: Facilities Report`, rightX, yPos, { align: 'right' });
            yPos += 5;

            doc.text(`Total Records: ${exportShelters.length}`, rightX, yPos, { align: 'right' });
            yPos += 5;

            doc.text(`Generated: ${formatFullDateTimeInTimezone(new Date(), timezone)}`, rightX, yPos, { align: 'right' });
            yPos += 5;

            doc.text(`Generated by: ${generatedByName}`, rightX, yPos, { align: 'right' });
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
            const pageMargin = 10;
            const maxTableWidth = pageWidth - pageMargin * 2;
            const rawWidths = [15, 35, 15, 20, 25, 20, 20, 35];
            const rawSum = rawWidths.reduce((a, b) => a + b, 0);
            const scale = maxTableWidth / rawSum;
            const colWidths = rawWidths.map((w) => Math.round(w * scale * 10) / 10);
            const equalMargin = pageMargin;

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
            // For shelters report, always use Ezattain as organization name
            addPDFFooter(doc, {
                organizationName: 'Ezattain',
                reportType: 'Facilities Report',
            });

            // Save PDF
            const fileName = `facilities-report-${formatFilenameTimestamp(new Date(), timezone)}.pdf`;
            doc.save(fileName);

            toast.success('PDF exported successfully!', { id: 'pdf-export' });
        } catch (error) {
            console.error('Error exporting PDF:', error);
            toast.error('Failed to export PDF', { id: 'pdf-export' });
        } finally {
            setIsExportingPDF(false);
        }
    };

    const handleUpdateToken = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedShelter) return;

        if (!tokenData.token || !tokenData.customerId || !tokenData.attendance_timezone) {
            toast.error('Please fill in Token, Customer ID, and Attendance Timezone');
            return;
        }

        setIsUpdatingToken(true);

        try {
            // Use same POST API with only id, token, customerId, and attendance_timezone
            const payload: any = {
                id: selectedShelter._id,
                token: tokenData.token,
                customerId: tokenData.customerId,
                attendance_timezone: tokenData.attendance_timezone,
            };

            const response = await createShelter(payload);
            if (response.error) {
                toast.error(response.error);
                return;
            }

            const updatedShelter = (response.data?.data as { shelter?: Shelter })?.shelter
                ?? (response.data?.data as Shelter | undefined);
            const assignedCode = updatedShelter?.code;
            const wasPending = isShelterPending(selectedShelter);

            toast.success(
                assignedCode && wasPending
                    ? `Token updated. Facility code ${assignedCode} assigned.`
                    : 'Token, Customer ID and Timezone updated successfully!',
            );
            handleCloseTokenModal();
            await fetchShelters();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to update token and customer ID');
        } finally {
            setIsUpdatingToken(false);
        }
    };

    const handleSyncDepartments = async (shelter: Shelter) => {
        if (syncingDeptForShelter) return;
        setSyncingDeptForShelter(shelter._id);
        toast.loading(`Syncing departments for ${shelter.name}…`, { id: `dept-sync-${shelter._id}` });
        try {
            const result = await triggerSync('departments', { shelterId: shelter._id });
            if (result.status === 'success') {
                toast.success(`Departments sync started for ${shelter.name}`, { id: `dept-sync-${shelter._id}` });
            } else {
                toast.error(result.message || 'Sync failed', { id: `dept-sync-${shelter._id}` });
            }
        } catch {
            toast.error('Failed to trigger sync', { id: `dept-sync-${shelter._id}` });
        } finally {
            setSyncingDeptForShelter(null);
        }
    };

    return (
        <div>
            <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Facilities</h1>
                    <p className="text-gray-600 dark:text-gray-400">Manage all facility records</p>
                </div>
                <div className="flex items-center gap-3">
                    <button
                        onClick={handleExportPDF}
                        disabled={isExportingPDF || totalCount === 0}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        {isExportingPDF ? 'Generating…' : 'Generate Report'}
                    </button>
                    {permissions.canAddFacility && (
                        <button
                            onClick={() => handleOpenModal()}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            Add Facility
                        </button>
                    )}
                </div>
            </div>

            {/* Filters Section */}
            <div className="mb-6">

                <div className="flex flex-wrap items-end gap-4">
                    <div className="flex-1 min-w-[180px]">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Organization
                        </label>
                        <div className="relative">
                            <select
                                value={selectedOrganisationId}
                                onChange={(e) => setSelectedOrganisationId(e.target.value)}
                                className="block w-full pl-3 pr-8 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none appearance-none cursor-pointer"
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
                    </div>

                    <div className="flex-1 min-w-[220px]">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Company
                        </label>
                        <CompanyDropdown
                            value={selectedCompany?.id}
                            onChange={setSelectedCompany}
                            placeholder="All Companies"
                        />
                    </div>

                    <div className="flex-1 min-w-[180px]">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Facilitie (name,phone number)
                        </label>
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                            </div>
                            <input
                                type="text"
                                placeholder="facilitie name,phone number.."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none cursor-text"
                            />
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <button
                            onClick={handleSearch}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff2d78] hover:bg-[#e0266a] text-white font-medium rounded-md transition-colors"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            Search
                        </button>
                        <button
                            onClick={() => { setSearchQuery(''); setSelectedOrganisationId(''); setSelectedCompany(null); setCurrentPage(1); fetchShelters({ page: 1, organisationId: '', companyId: '', search: '' }); }}
                            className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors cursor-pointer"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            Reset
                        </button>
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Facilities</h2>
                            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                                Total: {totalCount} records | Page {currentPage} of {Math.ceil(totalCount / pageSize) || 1}
                            </p>
                        </div>
                        <div className="flex items-center gap-2">
                            <label className="text-sm font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">Show:</label>
                            <select
                                value={pageSize}
                                onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                                className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none cursor-pointer"
                            >
                                <option value={15}>15</option>
                                <option value={25}>25</option>
                                <option value={50}>50</option>
                                <option value={100}>100</option>
                                <option value={200}>200</option>
                                <option value={250}>250</option>
                            </select>
                            <span className="text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">per page</span>
                        </div>
                    </div>
                </div>
                <div className="overflow-x-auto">
                    <table className="w-full min-w-full">
                        <thead className="bg-gray-50 dark:bg-gray-900">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">S.No</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Logo</th>
                                <SortableHeader label="FID" field="code" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                <SortableHeader label="DHS ID" field="dhsid" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                <SortableHeader label="Facility Name" field="name" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Phone</th>
                                <SortableHeader label="City" field="city" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                <SortableHeader label="State" field="state" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                                {/* <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Email Login</th> */}
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Action</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={11} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                        <svg className="animate-spin h-8 w-8 mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        Loading facilities...
                                    </td>
                                </tr>
                            ) : filteredShelters.length === 0 ? (
                                <tr>
                                    <td colSpan={11} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                                        No facilities found
                                    </td>
                                </tr>
                            ) : (
                                paginatedShelters.map((shelter, index) => (
                                    <tr key={shelter._id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {(currentPage - 1) * pageSize + index + 1}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            {shelter.logo ? (
                                                <img
                                                    src={shelter.logo}
                                                    alt={`${shelter.name} logo`}
                                                    className="h-8 w-8 object-contain rounded"
                                                />
                                            ) : (
                                                <div className="h-8 w-8 rounded border border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center">
                                                    <svg className="w-4 h-4 text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                                    </svg>
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {shelter.code || '-'}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {shelter.dhsid || '-'}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                                            {shelter.name}
                                        </td>

                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {shelter.countryCode ? `${shelter.countryCode} ` : ''}{formatPhoneNumber(shelter.phone)}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {shelter.city}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {shelter.state || '-'}
                                        </td>
                                        {/* <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {shelter.email || '-'}
                                        </td> */}
                                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                                            {isShelterPending(shelter) ? (
                                                <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">
                                                    Pending
                                                </span>
                                            ) : (
                                                <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${shelter.isActive ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'}`}>
                                                    {shelter.isActive ? 'Active' : 'Inactive'}
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap text-sm font-medium">
                                            <div className="flex items-center gap-3">
                                                {permissions.canManageShelters && (
                                                    <button
                                                        onClick={() => handleOpenEditModal(shelter)}
                                                        className="inline-flex items-center justify-center w-5 h-5 text-yellow-600 dark:text-yellow-400 hover:text-yellow-800 dark:hover:text-yellow-600 cursor-pointer"
                                                        title="Update Facility"
                                                    >
                                                        <Pencil className="w-5 h-5" />
                                                    </button>
                                                )}
                                                {/* <button
                                                    onClick={() => handleOpenCredentialsModal(shelter)}
                                                    className="inline-flex items-center justify-center w-5 h-5 text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-600 cursor-pointer"
                                                    title="Create/Update Credentials"
                                                >
                                                    <Lock className="w-5 h-5" />
                                                </button> */}
                                                <button
                                                    onClick={() => handleOpenTokenModal(shelter)}
                                                    className="inline-flex items-center justify-center w-5 h-5 text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-600 cursor-pointer"
                                                    title="Manage Token & Customer ID"
                                                >
                                                    <KeyRound className="w-5 h-5" />
                                                </button>
                                                <button
                                                    onClick={() => handleOpenUploadModal(shelter)}
                                                    className="inline-flex items-center justify-center w-5 h-5 text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 dark:hover:text-indigo-600 cursor-pointer"
                                                    title="Upload Rooms & Beds Excel"
                                                >
                                                    <Upload className="w-5 h-5" />
                                                </button>
                                                {/* <button
                                                    onClick={() => handleSyncDepartments(shelter)}
                                                    disabled={!!syncingDeptForShelter}
                                                    className="inline-flex items-center justify-center w-5 h-5 text-orange-600 dark:text-orange-400 hover:text-orange-800 dark:hover:text-orange-600 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                                    title="Sync Departments"
                                                >
                                                    <RefreshCw className={`w-5 h-5 ${syncingDeptForShelter === shelter._id ? 'animate-spin' : ''}`} />
                                                </button> */}
                                                {isAdmin && isShelterPending(shelter) && (
                                                    <button
                                                        onClick={() => { void handleDeleteShelter(shelter); }}
                                                        disabled={deletingShelterId === shelter._id}
                                                        className="inline-flex items-center justify-center w-5 h-5 text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                                                        title="Delete Facility"
                                                    >
                                                        <Trash2 className="w-5 h-5" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination */}
                {totalCount > 0 && (
                    <Pagination
                        currentPage={currentPage}
                        total={totalCount}
                        pageSize={pageSize}
                        onPageChange={(page) => fetchShelters({ page })}
                    />
                )}
            </div>

            {/* Add / Update Shelter Modal */}
            <Modal
                isOpen={isModalOpen}
                onClose={handleCloseModal}
                title={editingShelterId ? 'Update Facility' : 'Add New Facility'}
                description={editingShelterId ? 'Update the facility information below' : 'Fill in the details to register a new facility'}
                maxWidth="xl"
                accent="blue"
                footer={
                    <div className="flex w-full items-center justify-between gap-3">
                        {/* <div>
                            {isAdmin && editingShelterId && shelters.some((s) => resolveShelterId(s) === editingShelterId && isShelterPending(s)) && (
                                <button
                                    type="button"
                                    onClick={() => { void handleDeleteFromModal(); }}
                                    disabled={isSubmitting || !!deletingShelterId}
                                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-red-300 dark:border-red-700 rounded-lg text-red-600 dark:text-red-400 bg-white dark:bg-gray-800 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    <Trash2 className="w-4 h-4" />
                                    {deletingShelterId ? 'Deleting…' : 'Delete Facility'}
                                </button>
                            )}
                        </div> */}
                        <div className="flex justify-end gap-3">
                        <button
                            type="button"
                            form="facility-form"
                            onClick={handleCloseModal}
                            disabled={isSubmitting}
                            className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="facility-form"
                            disabled={isSubmitting}
                            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                        >
                            {isSubmitting && (
                                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                </svg>
                            )}
                            {isSubmitting
                                ? (editingShelterId ? 'Updating…' : 'Creating…')
                                : (editingShelterId ? 'Submit' : 'Submit')}
                        </button>
                        </div>
                    </div>
                }
            >
                <form id="facility-form" onSubmit={handleSubmit}>
                    {/* ── Section: Identity ─────────────────────────────── */}
                    <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">
                        Identity
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 mb-5">
                        {/* Facility Name – full width */}
                        <div className="sm:col-span-2">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Facility Name <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                placeholder="e.g., Downtown Facility"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            />
                        </div>

                        {/* DHS ID */}
                        <div className="sm:col-span-2">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                DHS ID <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={formData.dhsid || ''}
                                onChange={(e) => {
                                    const value = e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 7);
                                    setFormData({ ...formData, dhsid: value });
                                }}
                                placeholder="e.g., 12345 or ABC12"
                                maxLength={7}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            />
                            {formData.dhsid && (formData.dhsid.length < 5 || formData.dhsid.length > 7) && (
                                <p className="mt-1 text-xs text-red-500">5–7 alphanumeric characters</p>
                            )}
                        </div>
                    </div>

                    {/* ── Section: Location ─────────────────────────────── */}
                    <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">
                        Location
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 mb-5">
                        {/* Address – full width */}
                        <div className="sm:col-span-2">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Address <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={formData.address}
                                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                                placeholder="e.g., 123 Main Street"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            />
                        </div>

                        {/* Country */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Country
                            </label>
                            <select
                                value={formData.country || ''}
                                onChange={(e) => {
                                    const selectedName = e.target.value;
                                    setFormData({ ...formData, country: selectedName, state: '' });
                                    setGeoStates([]);
                                    const matched = geoCountries.find((c) => c.name === selectedName);
                                    if (matched) {
                                        setIsLoadingGeoStates(true);
                                        getStatesByCountry(matched.id).then((r) => {
                                            if (r.data) setGeoStates(r.data);
                                            setIsLoadingGeoStates(false);
                                        });
                                    }
                                }}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            >
                                <option value="">-- Select Country --</option>
                                {geoCountries.map((c) => (
                                    <option key={c.id} value={c.name}>{c.name}</option>
                                ))}
                            </select>
                        </div>

                        {/* State */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                State <span className="text-red-500">*</span>
                            </label>
                            {isLoadingGeoStates ? (
                                <div className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-400 flex items-center gap-2">
                                    <div className="w-3 h-3 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
                                    Loading states...
                                </div>
                            ) : geoStates.length > 0 ? (
                                <select
                                    value={formData.state}
                                    onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                                >
                                    <option value="">-- Select State --</option>
                                    {geoStates.map((s) => (
                                        <option key={s.id} value={s.name}>{s.name}</option>
                                    ))}
                                </select>
                            ) : (
                                <input
                                    type="text"
                                    required
                                    value={formData.state}
                                    onChange={(e) => {
                                        setFormData({ ...formData, state: e.target.value });
                                    }}
                                    placeholder={formData.country ? 'Enter state / province' : 'Select a country first'}
                                    disabled={!formData.country}
                                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition disabled:opacity-50"
                                />
                            )}
                        </div>

                        {/* City */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                City <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={formData.city}
                                onChange={(e) => {
                                    setFormData({ ...formData, city: e.target.value });
                                }}
                                placeholder="e.g., New York"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            />
                        </div>

                        {/* Zip Code / Pincode */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Zip Code / Pincode
                            </label>
                            <input
                                type="text"
                                value={formData.zipCode || ''}
                                onChange={(e) => {
                                    const value = e.target.value.slice(0, 10);
                                    setFormData({ ...formData, zipCode: value });
                                }}
                                placeholder="e.g., 10001 / 400001 / K1A 0B1"
                                maxLength={10}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            />
                            {formData.zipCode && formData.zipCode.trim() && !/^[A-Za-z0-9\s-]{3,10}$/.test(formData.zipCode.trim()) && (
                                <p className="mt-1 text-xs text-red-500">Must be 3–10 alphanumeric characters</p>
                            )}
                        </div>

                        {/* Phone */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Phone <span className="text-red-500">*</span>
                            </label>
                            <div className="flex gap-2">
                                <SearchablePhoneDropdown
                                    value={formData.phoneCode || '+1'}
                                    onChange={(code) => setFormData({ ...formData, phoneCode: code })}
                                />
                                <input
                                    type="text" required
                                    value={formData.phone}
                                    onChange={(e) => {
                                        const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                                        setFormData({ ...formData, phone: formatPhoneNumber(digits) });
                                    }}
                                    placeholder="Enter phone number"
                                    className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition text-sm"
                                />
                            </div>
                            {formData.phone && removePhoneFormatting(formData.phone).length !== 10 && (
                                <p className="mt-1 text-xs text-red-500">Phone number must contain exactly 10 digits</p>
                            )}
                        </div>
                    </div>

                    {/* ── Section: Admin ────────────────────────────────── */}
                    <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">
                        Admin
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 mb-6">
                        {/* Billing Email – full width */}
                        <div className="sm:col-span-2">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Billing Email
                            </label>
                            <input
                                type="email"
                                value={formData.billingEmail || ''}
                                onChange={(e) => setFormData({ ...formData, billingEmail: e.target.value })}
                                placeholder="e.g., billing@facility.com"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            />
                            {formData.billingEmail && formData.billingEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.billingEmail.trim()) && (
                                <p className="mt-1 text-xs text-red-500">Please enter a valid email address</p>
                            )}
                        </div>

                        {/* Company */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Company
                            </label>
                            <CompanyDropdown
                                value={formData.companyId || ''}
                                onChange={(company) => setFormData({ ...formData, companyId: company?.id || '' })}
                                placeholder="Select a company"
                            />
                        </div>

                        {/* Organisation */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Organisation
                            </label>
                            <select
                                value={formData.organisationId || ''}
                                onChange={(e) => setFormData({ ...formData, organisationId: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            >
                                <option value="">— Select an organisation —</option>
                                {organisations.map((org) => (
                                    <option key={org._id} value={org._id}>
                                        {org.name} {org.country ? `(${org.country}${org.state ? `, ${org.state}` : ''})` : ''}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {/* Status */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Status <span className="text-red-500">*</span>
                            </label>
                            <select
                                required
                                value={formData.isActive ? 'active' : 'inactive'}
                                onChange={(e) => setFormData({ ...formData, isActive: e.target.value === 'active' })}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            >
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                            </select>
                        </div>
                    </div>

                    {/* ── Section: Logo ─────────────────────────────── */}
                    <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">
                        Facility Logo
                    </p>
                    <div className="mb-4">
                        <div className="flex items-start gap-4">
                            {/* Preview */}
                            <div className="flex-shrink-0 w-20 h-20 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center bg-gray-50 dark:bg-gray-800 overflow-hidden">
                                {modalLogoPreview ? (
                                    <img src={modalLogoPreview} alt="Facility Logo" className="w-full h-full object-contain p-1" />
                                ) : (
                                    <svg className="w-8 h-8 text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                )}
                            </div>
                            {/* Upload button */}
                            <div className="flex-1">
                                <label className={`inline-flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg border cursor-pointer transition-colors ${isUploadingLogo ? 'opacity-50 cursor-not-allowed' : 'border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600'}`}>
                                    {isUploadingLogo ? (
                                        <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                        </svg>
                                    ) : (
                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                                        </svg>
                                    )}
                                    {isUploadingLogo ? 'Uploading…' : modalLogoPreview ? 'Change Logo' : 'Upload Logo'}
                                    <input type="file" accept="image/*" className="hidden" disabled={isUploadingLogo} onChange={handleLogoFileSelect} />
                                </label>
                                {modalLogoPreview && (
                                    <button type="button" onClick={() => { setModalLogoPreview(null); setPendingLogoBase64(null); }} className="ml-2 text-xs text-red-500 hover:text-red-700 transition-colors">
                                        Remove
                                    </button>
                                )}
                                <p className="mt-1.5 text-xs text-gray-400 dark:text-gray-500">JPG, PNG — max 2MB</p>
                            </div>
                        </div>
                    </div>
                </form>
            </Modal>

            {/* Logo Crop Modal */}
            <Modal
                isOpen={!!logoCropSrc}
                onClose={() => setLogoCropSrc(null)}
                title="Crop Facility Logo"
                description="Adjust the crop area and click Apply Crop."
                maxWidth="lg"
                accent="blue"
            >
                {logoCropSrc && (
                    <ImageCropper
                        imageSrc={logoCropSrc}
                        freeAspect={true}
                        maxOutputPx={250}
                        onCrop={handleLogoCropDone}
                        onCancel={() => setLogoCropSrc(null)}
                    />
                )}
            </Modal>

            {/* Credentials Modal */}
            <Modal
                isOpen={isCredentialsModalOpen}
                onClose={handleCloseCredentialsModal}
                title={selectedShelter ? `Credentials — ${selectedShelter.name}` : 'Manage Credentials'}
                description="Update the login email and password for this shelter account"
                accent="green"
                footer={
                    <div className="flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={handleCloseCredentialsModal}
                            disabled={isUpdatingCredentials}
                            className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="credentials-form"
                            disabled={isUpdatingCredentials}
                            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                        >
                            {isUpdatingCredentials && (
                                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                </svg>
                            )}
                            {isUpdatingCredentials ? 'Updating…' : 'Update Credentials'}
                        </button>
                    </div>
                }
            >
                <form id="credentials-form" onSubmit={handleUpdateCredentials} className="space-y-5">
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
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none transition"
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
                                className="text-xs text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-300 font-medium flex items-center gap-1 transition-colors cursor-pointer"
                            >
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                </svg>
                                Generate
                            </button>
                        </div>
                        <input
                            type={user?.role === 'admin' ? 'text' : 'password'}
                            required
                            value={credentialsData.password}
                            onChange={(e) => {
                                setCredentialsData({ ...credentialsData, password: e.target.value });
                                if (e.target.value) {
                                    setPasswordValidation(validatePasswordStrength(e.target.value));
                                } else {
                                    setPasswordValidation(null);
                                }
                            }}
                            placeholder="Enter or generate a secure password"
                            className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:border-transparent outline-none transition font-mono text-sm ${passwordValidation && !passwordValidation.isValid
                                ? 'border-red-400 dark:border-red-500 focus:ring-red-500'
                                : passwordValidation?.isValid
                                    ? 'border-green-400 dark:border-green-500 focus:ring-green-500'
                                    : 'border-gray-300 dark:border-gray-600 focus:ring-green-500'
                                }`}
                        />
                        {/* Password strength bar */}
                        {credentialsData.password && (
                            <div className="mt-2">
                                <div className="flex gap-1 h-1.5 rounded-full overflow-hidden">
                                    {[1, 2, 3, 4].map((level) => {
                                        const strength = passwordValidation?.isValid ? 4
                                            : credentialsData.password.length >= 12 ? 3
                                                : credentialsData.password.length >= 8 ? 2
                                                    : 1;
                                        return (
                                            <div
                                                key={level}
                                                className={`flex-1 rounded-full transition-colors ${level <= strength
                                                    ? strength === 4 ? 'bg-green-500'
                                                        : strength === 3 ? 'bg-yellow-400'
                                                            : strength === 2 ? 'bg-orange-400'
                                                                : 'bg-red-400'
                                                    : 'bg-gray-200 dark:bg-gray-700'
                                                    }`}
                                            />
                                        );
                                    })}
                                </div>
                                {passwordValidation && !passwordValidation.isValid && passwordValidation.errors.length > 0 && (
                                    <p className="mt-1 text-xs text-red-500">{passwordValidation.errors[0]}</p>
                                )}
                            </div>
                        )}
                    </div>

                </form>
            </Modal>

            {/* Token & Customer ID Modal */}
            <Modal
                isOpen={isTokenModalOpen}
                onClose={handleCloseTokenModal}
                title={selectedShelter ? `Token & Customer ID — ${selectedShelter.name}` : 'Manage Token & Customer ID'}
                description="Update the API token, customer ID, and timezone for this Facility"
                accent="blue"
                footer={
                    <div className="flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={handleCloseTokenModal}
                            disabled={isUpdatingToken}
                            className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="token-form"
                            disabled={isUpdatingToken}
                            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                        >
                            {isUpdatingToken && (
                                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                </svg>
                            )}
                            {isUpdatingToken ? 'Updating…' : 'Update Token & Customer ID'}
                        </button>
                    </div>
                }
            >
                <form id="token-form" onSubmit={handleUpdateToken} className="space-y-5">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Attendance Timezone <span className="text-red-500">*</span>
                        </label>
                        <SearchableTimezoneDropdown
                            value={tokenData.attendance_timezone}
                            onChange={(tz) => setTokenData({ ...tokenData, attendance_timezone: tz })}
                        />
                    </div>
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
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 font-mono text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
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
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                        />
                    </div>

                </form>
            </Modal>

            {/* Upload Excel Modal */}
            <Modal
                isOpen={isUploadModalOpen}
                onClose={handleCloseUploadModal}
                title={uploadShelter ? `Upload Rooms & Beds — ${uploadShelter.name}` : 'Upload Rooms & Beds'}
                description="Import rooms and beds in bulk from an Excel file"
                accent="indigo"
                footer={
                    <div className="flex justify-end">
                        <button
                            type="button"
                            onClick={handleCloseUploadModal}
                            disabled={isUploading}
                            className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Close
                        </button>
                    </div>
                }
            >
                <div className="space-y-5">
                    {/* Download Template */}
                    <div className="flex items-center justify-between gap-4 p-4 bg-gray-50 dark:bg-gray-800/60 rounded-lg border border-gray-200 dark:border-gray-700">
                        <div>
                            <p className="text-sm font-medium text-gray-900 dark:text-gray-100">Need a template?</p>
                            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                Download the sample CSV to see the required format
                            </p>
                        </div>
                        <a
                            href="/roomtemplate.csv"
                            download="roomtemplate"
                            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-lg transition-colors cursor-pointer"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            Download
                        </a>
                    </div>

                    {/* File input */}
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                            Select Excel File <span className="text-red-500">*</span>
                        </label>
                        <label className={`flex flex-col items-center justify-center w-full h-28 border-2 border-dashed rounded-lg cursor-pointer transition-colors ${isUploading ? 'opacity-50 cursor-not-allowed' : 'border-gray-300 dark:border-gray-600 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50/50 dark:hover:bg-indigo-900/10'}`}>
                            <div className="flex flex-col items-center gap-1 pointer-events-none">
                                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                                </svg>
                                <span className="text-sm text-gray-500 dark:text-gray-400">
                                    <span className="font-medium text-indigo-600 dark:text-indigo-400">Click to upload</span> or drag & drop
                                </span>
                                <span className="text-xs text-gray-400">.xlsx, .xls — max 10MB</span>
                            </div>
                            <input
                                type="file"
                                accept=".xlsx,.xls"
                                onChange={handleFileUpload}
                                disabled={isUploading}
                                className="hidden"
                            />
                        </label>
                    </div>

                    {/* Error */}
                    {uploadError && (
                        <div className="flex items-start gap-3 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
                            <svg className="w-5 h-5 text-red-500 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <p className="text-sm text-red-700 dark:text-red-300">{uploadError}</p>
                        </div>
                    )}

                    {/* Uploading state */}
                    {isUploading && (
                        <div className="flex items-center gap-2.5 p-3 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-lg">
                            <svg className="animate-spin w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                            </svg>
                            <p className="text-sm font-medium text-indigo-700 dark:text-indigo-300">Uploading and processing…</p>
                        </div>
                    )}

                </div>
            </Modal>
        </div>
    );
}