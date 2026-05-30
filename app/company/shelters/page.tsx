'use client';

import { useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import {
    getShelters,
    createShelter,
    deleteShelter,
    checkShelterCode,
    resolveShelterId,
    type Shelter,
    type CreateShelterRequest,
} from '@/lib/api/shelters';
import { getCountries, getStatesByCountry, type Country, type State } from '@/lib/api/geo';
import { getOrganisations, type Organisation } from '@/lib/api/organisations';
import { formatPhoneNumber, removePhoneFormatting } from '@/lib/utils/phone';
import { getShelterLogo, uploadShelterLogo, isBase64ImageData } from '@/lib/api/logos';
import { getAllBeds, getCompleteRoomsData } from '@/lib/api/rooms';
import Modal from '@/components/Modal';
import ImageCropper from '@/components/ImageCropper';
import { useAuth } from '@/contexts/AuthContext';
import { Building2, MapPin, Phone, Mail, Pencil, Trash2, Plus, KeyRound, Lock } from 'lucide-react';
import { generateSecurePassword, validatePasswordStrength } from '@/lib/utils/password';
import { updateShelterCredentials } from '@/lib/api/shelters';
import { useCompanyPlanLimits } from '@/lib/hooks/useCompanyPlanLimits';
import { COUNTRY_CODES, parsePhoneWithCountryCode } from '@/lib/constants/countryCodes';
import SearchablePhoneDropdown from '@/components/SearchablePhoneDropdown';

interface ShelterWithOccupancy extends Shelter {
    totalBeds?: number;
    occupiedBeds?: number;
}

export default function CompanySheltersPage() {
    const { user, selectCompanyShelter } = useAuth();
    const { limits: planLimits, canAdd, reload: reloadPlanLimits } = useCompanyPlanLimits(user?.role === 'company');

    const [shelters, setShelters] = useState<ShelterWithOccupancy[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');

    // Add / Edit modal
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingShelter, setEditingShelter] = useState<Shelter | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Logo crop
    const [logoCropSrc, setLogoCropSrc] = useState<string | null>(null);
    const [modalLogoPreview, setModalLogoPreview] = useState<string | null>(null);
    /** Set only when the user crops a new image in this session (never for existing CDN URLs). */
    const [pendingLogoBase64, setPendingLogoBase64] = useState<string | null>(null);
    const [isUploadingLogo, setIsUploadingLogo] = useState(false);

    /** Stable edit ID for submit — avoids stale state re-uploading preview URL on update. */
    const editingShelterIdRef = useRef<string | null>(null);
    /** True while the Add/Edit modal was opened via Edit (not Add). */
    const isEditModeRef = useRef(false);
    /** True only after the user selects a new image file in this modal session. */
    const userPickedNewLogoRef = useRef(false);

    const resetLogoSession = () => {
        userPickedNewLogoRef.current = false;
        setPendingLogoBase64(null);
        setLogoCropSrc(null);
    };
    const [deletingShelterId, setDeletingShelterId] = useState<string | null>(null);

    // Token modal state
    const [isTokenModalOpen, setIsTokenModalOpen] = useState(false);
    const [tokenShelter, setTokenShelter] = useState<Shelter | null>(null);
    const [tokenData, setTokenData] = useState({ token: '', customerId: '' });

    // Credentials modal state
    const [isCredentialsModalOpen, setIsCredentialsModalOpen] = useState(false);
    const [selectedShelter, setSelectedShelter] = useState<Shelter | null>(null);
    const [credentialsData, setCredentialsData] = useState({ email: '', password: '' });
    const [isUpdatingCredentials, setIsUpdatingCredentials] = useState(false);
    const [passwordValidation, setPasswordValidation] = useState<any | null>(null);

    // Facility ID duplicate check
    const [codeCheckError, setCodeCheckError] = useState<string | null>(null);
    const [isCheckingCode, setIsCheckingCode] = useState(false);

    const [formData, setFormData] = useState({
        name: '',
        code: '',
        address: '',
        city: '',
        state: '',
        country: '',
        phone: '',
        phoneCode: '+1',
        dhsid: '',
        email: '',
        capacity: '',
        zipCode: '',
        billingEmail: '',
        organisationId: '',
        isActive: true,
    });

    // Geo data
    const [geoCountries, setGeoCountries] = useState<Country[]>([]);
    const [geoStates, setGeoStates] = useState<State[]>([]);
    const [isLoadingGeoStates, setIsLoadingGeoStates] = useState(false);

    // Organisations
    const [organisations, setOrganisations] = useState<Organisation[]>([]);

    // ── Fetch ──────────────────────────────────────────────────────────────
    const fetchShelters = async () => {
        setIsLoading(true);
        try {
            const res = await getShelters({ noPagination: true, includeInactive: true });
            if (res.error) { toast.error(res.error); return; }

            const raw = res.data?.data as any;
            const rawList: any[] = Array.isArray(raw)
                ? raw
                : raw && typeof raw === 'object' && 'data' in raw
                    ? raw.data
                    : raw ? [raw] : [];
            const list: Shelter[] = rawList.map((s) => ({ ...s, _id: s._id || s.id }));

            // Enrich with bed counts in parallel
            const enriched: ShelterWithOccupancy[] = await Promise.all(
                list.map(async (s) => {
                    try {
                        const bedsRes = await getCompleteRoomsData(s._id);
                        if (bedsRes.data?.summary) {
                            return {
                                ...s,
                                totalBeds: bedsRes.data.summary.totalBeds ?? 0,
                                occupiedBeds: bedsRes.data.summary.totalOccupiedBeds ?? 0,
                            };
                        }
                    } catch { /* non-fatal */ }
                    return s;
                })
            );

            setShelters(enriched);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to fetch shelters');
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchShelters();
        getCountries().then((r) => { if (r.data) setGeoCountries(r.data); });
        getOrganisations().then((r) => { if (r.data?.data) setOrganisations(r.data.data as Organisation[]); });
    }, []);

    // ── Filtered list ──────────────────────────────────────────────────────
    const filtered = shelters.filter((s) =>
        !s.isDeleted &&
        s.status !== 'deleted' &&
        (!searchQuery ||
            s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (s.city || '').toLowerCase().includes(searchQuery.toLowerCase()))
    );

    // ── Modal helpers ──────────────────────────────────────────────────────
    const openAddModal = () => {
        if (!canAdd('facilities')) {
            const max = planLimits?.limits.facilities;
            toast.error(
                max != null
                    ? `Your ${planLimits?.planName || 'current'} plan allows up to ${max} facilities. Upgrade your plan to add more.`
                    : 'You cannot add more facilities on your current plan.',
            );
            return;
        }
        setEditingShelter(null);
        editingShelterIdRef.current = null;
        isEditModeRef.current = false;
        resetLogoSession();
        setFormData({ name: '', code: '', address: '', city: '', state: '', country: '', phone: '', phoneCode: '+1', dhsid: '', email: '', capacity: '', zipCode: '', billingEmail: '', organisationId: '', isActive: true });
        setGeoStates([]);
        setModalLogoPreview(null);
        setIsModalOpen(true);
    };

    const openEditModal = async (shelter: Shelter) => {
        const shelterId = resolveShelterId(shelter);
        isEditModeRef.current = true;
        editingShelterIdRef.current = shelterId;
        resetLogoSession();
        setEditingShelter(shelter);
        const parsedPhone = parsePhoneWithCountryCode(shelter.phone || '', (shelter as any).countryCode);
        setFormData({
            name: shelter.name,
            code: shelter.code,
            address: shelter.address || '',
            city: shelter.city,
            state: shelter.state || '',
            country: shelter.country || '',
            phone: formatPhoneNumber(parsedPhone.number),
            phoneCode: parsedPhone.code,
            dhsid: shelter.dhsid || '',
            email: shelter.email || '',
            capacity: '',
            zipCode: (shelter as any).zipCode || '',
            billingEmail: shelter.billingEmail || '',
            organisationId: shelter.organisationId || '',
            isActive: shelter.isActive ?? true,
        });
        setGeoStates([]);
        if (shelter.country) {
            let countriesList = geoCountries;
            if (countriesList.length === 0) {
                const res = await getCountries();
                if (res.data) { setGeoCountries(res.data); countriesList = res.data; }
            }
            const matched = countriesList.find((c) => c.name === shelter.country);
            if (matched) {
                setIsLoadingGeoStates(true);
                const statesRes = await getStatesByCountry(matched.id);
                if (statesRes.data) setGeoStates(statesRes.data);
                setIsLoadingGeoStates(false);
            }
        }
        setModalLogoPreview(shelter.logo || null);
        if (!shelter.logo && shelterId) {
            getShelterLogo(shelterId).then((r) => {
                if (r.data?.logo) setModalLogoPreview(r.data.logo);
                else if (r.data?.file) setModalLogoPreview(r.data.file);
            });
        }
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setIsModalOpen(false);
        setEditingShelter(null);
        editingShelterIdRef.current = null;
        isEditModeRef.current = false;
        resetLogoSession();
        setModalLogoPreview(null);
        setGeoStates([]);
        setCodeCheckError(null);
    };

    // ── Logo handlers ──────────────────────────────────────────────────────
    const handleLogoFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
        if (file.size > 2 * 1024 * 1024) { toast.error('Logo must be under 2MB'); return; }
        userPickedNewLogoRef.current = true;
        const reader = new FileReader();
        reader.onload = (ev) => { if (ev.target?.result) setLogoCropSrc(ev.target.result as string); };
        reader.readAsDataURL(file);
    };

    const handleLogoCropDone = async (cropped: string) => {
        if (!userPickedNewLogoRef.current || !isBase64ImageData(cropped)) return;
        setLogoCropSrc(null);
        setModalLogoPreview(cropped);
        const editShelterId = editingShelterIdRef.current;
        if (editShelterId && isEditModeRef.current) {
            setIsUploadingLogo(true);
            try {
                const res = await uploadShelterLogo(cropped, editShelterId);
                if (res.error) {
                    toast.error(res.error);
                } else {
                    toast.success('Logo updated');
                    const freshUrl = res.data?.logo || cropped;
                    setModalLogoPreview(freshUrl);
                    setShelters((prev) =>
                        prev.map((s) => resolveShelterId(s) === editShelterId ? { ...s, logo: freshUrl } : s)
                    );
                }
            } catch { toast.error('Failed to upload logo'); }
            finally {
                setIsUploadingLogo(false);
                userPickedNewLogoRef.current = false;
            }
        } else {
            setPendingLogoBase64(cropped);
        }
    };

    // ── Submit ─────────────────────────────────────────────────────────────
    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSubmitting(true);
        try {
            if (!/^\d{3}$/.test(formData.code)) {
                toast.error('Facility ID must be exactly 3 digits'); return;
            }
            if (codeCheckError) {
                toast.error(codeCheckError); return;
            }
            const phoneDigits = removePhoneFormatting(formData.phone);
            if (!/^\d{10}$/.test(phoneDigits)) {
                toast.error('Phone number must contain exactly 10 digits'); return;
            }
            if (!formData.dhsid?.trim()) {
                toast.error('DHS ID is required'); return;
            }
            if (!/^[A-Za-z0-9]{5,7}$/.test(formData.dhsid.trim())) {
                toast.error('DHSID must be 5-7 alphanumeric characters'); return;
            }
            if (formData.zipCode?.trim() && !/^\d{3,8}$/.test(formData.zipCode.trim())) {
                toast.error('Zip Code / Pincode must be between 3 and 8 digits'); return;
            }

            const payload: any = {
                name: formData.name,
                code: formData.code,
                address: formData.address,
                city: formData.city,
                state: formData.state,
                ...(formData.country?.trim() && { country: formData.country.trim() }),
                phone: phoneDigits,
                countryCode: formData.phoneCode,
                dhsid: formData.dhsid.trim(),
                isActive: formData.isActive ?? true,
                ...(formData.billingEmail?.trim() && { billingEmail: formData.billingEmail.trim() }),
                ...(formData.zipCode?.trim() && { zipCode: formData.zipCode.trim() }),
                ...(formData.organisationId?.trim() && { organisationId: formData.organisationId.trim() }),
            };
            const updateShelterId = isEditModeRef.current
                ? (editingShelterIdRef.current ?? resolveShelterId(editingShelter))
                : null;
            if (updateShelterId) payload.id = updateShelterId;

            const res = await createShelter(payload);
            if (res.error) { toast.error(res.error); return; }

            // Update: save facility fields only — never POST /logo/shelter
            if (isEditModeRef.current) {
                toast.success('Facility updated!');
                closeModal();
                fetchShelters();
                reloadPlanLimits();
                return;
            }

            // Create: upload logo only if user cropped a new image in this session
            if (pendingLogoBase64 && isBase64ImageData(pendingLogoBase64)) {
                const resData = res.data?.data as any;
                const targetId = resolveShelterId(resData?.shelter)
                    || resolveShelterId(resData)
                    || null;

                if (targetId) {
                    const logoRes = await uploadShelterLogo(pendingLogoBase64, targetId);
                    if (logoRes.error) {
                        toast.error(`Facility saved but logo upload failed: ${logoRes.error}`);
                    }
                }
            }

            toast.success('Facility created!');
            closeModal();
            fetchShelters();
            reloadPlanLimits();
        } finally {
            setIsSubmitting(false);
        }
    };

    // ── Token modal ────────────────────────────────────────────────────────
    const openTokenModal = (shelter: Shelter) => {
        setTokenShelter(shelter);
        setTokenData({ token: shelter.token || '', customerId: shelter.customerId?.toString() || '' });
        setIsTokenModalOpen(true);
    };

    const closeTokenModal = () => {
        setIsTokenModalOpen(false);
        setTokenShelter(null);
        setTokenData({ token: '', customerId: '' });
    };

    // ── Credentials modal ─────────────────────────────────────────────────
    const openCredentialsModal = (shelter: Shelter) => {
        setSelectedShelter(shelter);
        setCredentialsData({ email: shelter.email || '', password: '' });
        setPasswordValidation(null);
        setIsCredentialsModalOpen(true);
    };

    const closeCredentialsModal = () => {
        setIsCredentialsModalOpen(false);
        setSelectedShelter(null);
        setCredentialsData({ email: '', password: '' });
        setPasswordValidation(null);
    };

    const handleUpdateCredentials = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedShelter) return;
        if (!credentialsData.email || !credentialsData.password) { toast.error('Please fill in both email and password'); return; }

        const validation = validatePasswordStrength(credentialsData.password);
        setPasswordValidation(validation);
        if (!validation.isValid) { toast.error(validation.message); return; }

        setIsUpdatingCredentials(true);
        try {
            const response = await updateShelterCredentials(selectedShelter._id, credentialsData);
            if (response.error) { toast.error(response.error); return; }
            toast.success('Credentials updated successfully!');
            closeCredentialsModal();
            await fetchShelters();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to update credentials');
        } finally {
            setIsUpdatingCredentials(false);
        }
    };

    // ── Delete ─────────────────────────────────────────────────────────────
    const handleDelete = async (shelter: Shelter) => {
        if (!window.confirm(`Delete "${shelter.name}"? This cannot be undone.`)) return;
        setDeletingShelterId(shelter._id);
        try {
            const res = await deleteShelter(shelter._id);
            if (res.error) { toast.error(res.error); return; }
            toast.success('Facility deleted');
            if (user?.shelterId === shelter._id) {
                selectCompanyShelter(null);
            }
            setShelters((prev) => prev.filter((s) => s._id !== shelter._id));
            await Promise.all([fetchShelters(), reloadPlanLimits()]);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to delete facility');
        } finally {
            setDeletingShelterId(null);
        }
    };

    // ── Render ─────────────────────────────────────────────────────────────
    return (
        <div>
            {/* Page header */}
            <div className="mb-6 flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-1">My Facilities</h1>
                    <p className="text-gray-500 dark:text-gray-400 text-sm">
                        Manage your facilities
                        {planLimits?.limits.facilities != null && (
                            <span className="ml-2">
                                ({planLimits.usage.facilities}/{planLimits.limits.facilities} used)
                            </span>
                        )}
                    </p>
                </div>
                <button
                    onClick={openAddModal}
                    disabled={!canAdd('facilities')}
                    title={
                        !canAdd('facilities') && planLimits?.limits.facilities != null
                            ? `Plan limit reached (${planLimits.usage.facilities}/${planLimits.limits.facilities})`
                            : undefined
                    }
                    className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff2d78] hover:bg-[#e0266a] text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <Plus className="w-4 h-4" />
                    Add Facility
                </button>
            </div>

            {/* Cards */}
            {isLoading ? (
                <div className="flex items-center justify-center py-20">
                    <svg className="animate-spin h-8 w-8 text-pink-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                </div>
            ) : filtered.length === 0 ? (
                <div className="text-center py-20 text-gray-500 dark:text-gray-400">
                    {searchQuery ? 'No facilities match your search.' : 'No facilities found. Click Add Facility to get started.'}
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {filtered.map((shelter) => (
                        <ShelterCard
                            key={shelter._id}
                            shelter={shelter}
                            onEdit={() => openEditModal(shelter)}
                            onDelete={() => handleDelete(shelter)}
                            onToken={() => openTokenModal(shelter)}
                            onCredentials={() => openCredentialsModal(shelter)}
                            isDeleting={deletingShelterId === shelter._id}
                        />
                    ))}
                </div>
            )}

            {/* Add / Edit Modal */}
            <Modal
                isOpen={isModalOpen}
                onClose={closeModal}
                title={editingShelter ? 'Update Facility' : 'Add New Facility'}
                description={editingShelter ? 'Update the facility information below' : 'Fill in the details to register a new facility'}
                maxWidth="xl"
                accent="blue"
                footer={
                    <div className="flex justify-end gap-3">
                        <button
                            type="button"
                            form="shelter-form"
                            onClick={closeModal}
                            disabled={isSubmitting}
                            className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="shelter-form"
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
                                ? (editingShelter ? 'Updating…' : 'Creating…')
                                : (editingShelter ? 'Submit' : 'Submit')}
                        </button>
                    </div>
                }
            >
                <form id="shelter-form" onSubmit={handleSubmit}>
                    {/* ── Identity ─────────────────────────────────────── */}
                    <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Identity</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 mb-5">
                        <div className="sm:col-span-2">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Facility Name <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text" required
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                placeholder="e.g., Downtown Facility"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Facility ID <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text" required
                                value={formData.code}
                                onChange={(e) => {
                                    setFormData({ ...formData, code: e.target.value.replace(/\D/g, '').slice(0, 3) });
                                    setCodeCheckError(null);
                                }}
                                onBlur={async () => {
                                    // Only call API when client-side validation passes
                                    if (!/^\d{3}$/.test(formData.code)) return;
                                    setIsCheckingCode(true);
                                    setCodeCheckError(null);
                                    try {
                                        const res = await checkShelterCode(
                                            formData.code,
                                            editingShelter?._id,
                                        );
                                        if (res.error) {
                                            // Network/server error — silently ignore, server will catch on submit
                                        } else if (res.data && !res.data.available) {
                                            setCodeCheckError(
                                                res.data.conflictName
                                                    ? `Already used by "${res.data.conflictName}"`
                                                    : 'This Facility ID is already taken',
                                            );
                                        }
                                    } finally {
                                        setIsCheckingCode(false);
                                    }
                                }}
                                placeholder="e.g., 001" maxLength={3}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            />
                            {isCheckingCode && (
                                <p className="mt-1 text-xs text-gray-400">Checking availability…</p>
                            )}
                            {!isCheckingCode && codeCheckError && (
                                <p className="mt-1 text-xs text-red-500">{codeCheckError}</p>
                            )}
                            {!isCheckingCode && !codeCheckError && formData.code && formData.code.length !== 3 && (
                                <p className="mt-1 text-xs text-red-500">Must be exactly 3 digits</p>
                            )}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                DHS ID <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text" required
                                value={formData.dhsid}
                                onChange={(e) => setFormData({ ...formData, dhsid: e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 7) })}
                                placeholder="e.g., 12345 or ABC12" maxLength={7}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            />
                            {formData.dhsid && (formData.dhsid.length < 5 || formData.dhsid.length > 7) && (
                                <p className="mt-1 text-xs text-red-500">5–7 alphanumeric characters</p>
                            )}
                        </div>
                    </div>

                    {/* ── Location ─────────────────────────────────────── */}
                    <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Location</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 mb-5">
                        <div className="sm:col-span-2">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Address <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text" required
                                value={formData.address}
                                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                                placeholder="e.g., 123 Main Street"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Country</label>
                            <select
                                value={formData.country}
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
                                {geoCountries.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)}
                            </select>
                        </div>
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
                                    {geoStates.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
                                </select>
                            ) : (
                                <input
                                    type="text" required
                                    value={formData.state}
                                    onChange={(e) => setFormData({ ...formData, state: e.target.value.replace(/[^a-zA-Z\s'-]/g, '') })}
                                    placeholder={formData.country ? 'Enter state / province' : 'Select a country first'}
                                    disabled={!formData.country}
                                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition disabled:opacity-50"
                                />
                            )}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                City <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text" required
                                value={formData.city}
                                onChange={(e) => setFormData({ ...formData, city: e.target.value.replace(/[^a-zA-Z\s'-]/g, '') })}
                                placeholder="e.g., New York"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Zip Code / Pincode</label>
                            <input
                                type="text"
                                value={formData.zipCode}
                                onChange={(e) => setFormData({ ...formData, zipCode: e.target.value.replace(/\D/g, '').slice(0, 8) })}
                                placeholder="e.g., 10001234" maxLength={8}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            />
                            {formData.zipCode && (formData.zipCode.length < 3 || formData.zipCode.length > 8) && (
                                <p className="mt-1 text-xs text-red-500">Must be between 3 and 8 digits</p>
                            )}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Phone <span className="text-red-500">*</span>
                            </label>
                            <div className="flex gap-2">
                                <SearchablePhoneDropdown
                                    value={formData.phoneCode}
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

                    {/* ── Admin ─────────────────────────────────────────── */}
                    <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Admin</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 mb-6">
                        <div className="sm:col-span-2">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Billing Email</label>
                            <input
                                type="email"
                                value={formData.billingEmail}
                                onChange={(e) => setFormData({ ...formData, billingEmail: e.target.value })}
                                placeholder="e.g., billing@facility.com"
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            />
                            {formData.billingEmail && formData.billingEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.billingEmail.trim()) && (
                                <p className="mt-1 text-xs text-red-500">Please enter a valid email address</p>
                            )}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Organisation</label>
                            <select
                                value={formData.organisationId}
                                onChange={(e) => setFormData({ ...formData, organisationId: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            >
                                <option value="">— Select an organisation —</option>
                                {organisations.map((org) => (
                                    <option key={org._id} value={org._id}>
                                        {org.name}{org.country ? ` (${org.country}${org.state ? `, ${org.state}` : ''})` : ''}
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
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                            >
                                <option value="active">Active</option>
                                <option value="inactive">Inactive</option>
                            </select>
                        </div>
                    </div>

                    {/* ── Facility Logo ─────────────────────────────────── */}
                    <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Facility Logo</p>
                    <div className="mb-4">
                        <div className="flex items-start gap-4">
                            <div className="flex-shrink-0 w-20 h-20 rounded-lg border-2 border-dashed border-gray-300 dark:border-gray-600 flex items-center justify-center bg-gray-50 dark:bg-gray-800 overflow-hidden">
                                {modalLogoPreview ? (
                                    <img src={modalLogoPreview} alt="Facility Logo" className="w-full h-full object-contain p-1" />
                                ) : (
                                    <svg className="w-8 h-8 text-gray-300 dark:text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                )}
                            </div>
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
                                    <button type="button" onClick={() => { setModalLogoPreview(null); userPickedNewLogoRef.current = false; setPendingLogoBase64(null); }} className="ml-2 text-xs text-red-500 hover:text-red-700 transition-colors">
                                        Remove
                                    </button>
                                )}
                                <p className="mt-1.5 text-xs text-gray-400 dark:text-gray-500">JPG, PNG — max 2MB</p>
                            </div>
                        </div>
                    </div>
                </form>
            </Modal>

            {/* Credentials Modal */}
            <Modal
                isOpen={isCredentialsModalOpen}
                onClose={closeCredentialsModal}
                title={selectedShelter ? `Credentials — ${selectedShelter.name}` : 'Manage Credentials'}
                description="Update the login email and password for this shelter account"
                accent="green"
                footer={
                    <div className="flex justify-end gap-3">
                        <button
                            type="button"
                            onClick={closeCredentialsModal}
                            disabled={isUpdatingCredentials}
                            className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            form="credentials-form-company"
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
                <form id="credentials-form-company" onSubmit={handleUpdateCredentials} className="space-y-5">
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
                                if (e.target.value) { setPasswordValidation(validatePasswordStrength(e.target.value)); } else { setPasswordValidation(null); }
                            }}
                            placeholder="Enter or generate a secure password"
                            className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:border-transparent outline-none transition font-mono text-sm ${passwordValidation && !passwordValidation.isValid
                                ? 'border-red-400 dark:border-red-500 focus:ring-red-500'
                                : passwordValidation?.isValid
                                    ? 'border-green-400 dark:border-green-500 focus:ring-green-500'
                                    : 'border-gray-300 dark:border-gray-600 focus:ring-green-500'
                                }`}
                        />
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

            {/* Token & Customer ID Modal — read-only view */}
            <Modal
                isOpen={isTokenModalOpen}
                onClose={closeTokenModal}
                title={tokenShelter ? `Token & Customer ID — ${tokenShelter.name}` : 'Token & Customer ID'}
                description="API token and customer ID for this facility"
                accent="blue"
                footer={
                    <div className="flex justify-end">
                        <button
                            type="button"
                            onClick={closeTokenModal}
                            className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer"
                        >
                            Close
                        </button>
                    </div>
                }
            >
                <div className="space-y-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-1">Token</p>
                        <p className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 font-mono text-sm text-gray-900 dark:text-white break-all">
                            {tokenData.token || <span className="text-gray-400 italic">No token set</span>}
                        </p>
                    </div>
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-1">Customer ID</p>
                        <p className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm text-gray-900 dark:text-white">
                            {tokenData.customerId || <span className="text-gray-400 italic">No customer ID set</span>}
                        </p>
                    </div>
                </div>
            </Modal>
        </div>
    );
}

// ── Shelter Card component ─────────────────────────────────────────────────────
function ShelterCard({
    shelter,
    onEdit,
    onDelete,
    onToken,
    onCredentials,
    isDeleting,
}: {
    shelter: ShelterWithOccupancy;
    onEdit: () => void;
    onDelete: () => void;
    onToken: () => void;
    onCredentials: () => void;
    isDeleting: boolean;
}) {
    const total = shelter.totalBeds ?? 0;
    const occupied = shelter.occupiedBeds ?? 0;
    const occupancyPct = total > 0 ? Math.round((occupied / total) * 100) : 0;

    return (
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 flex flex-col gap-4 shadow-sm hover:shadow-md transition-shadow">
            {/* Header: icon + name + status */}
            <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-lg bg-pink-100 dark:bg-pink-900/30 flex items-center justify-center flex-shrink-0 overflow-hidden">
                    {shelter.logo ? (
                        <img src={shelter.logo} alt={shelter.name} className="w-full h-full object-contain" />
                    ) : (
                        <Building2 className="w-5 h-5 text-pink-500" />
                    )}
                </div>
                {/* Key icon on left side of card header */}

                <div className="min-w-0">
                    <h3 className="font-semibold text-gray-900 dark:text-white text-base leading-tight truncate">{shelter.name}</h3>
                    <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-medium ${!shelter.token
                        ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'
                        : shelter.isActive
                            ? 'bg-[#ff2d78] text-white'
                            : 'bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400'
                        }`}>
                        {!shelter.token ? 'Pending' : shelter.isActive ? 'Active' : 'Inactive'}
                    </span>
                </div>
            </div>

            {/* Contact details */}
            <div className="space-y-1.5 text-sm text-gray-600 dark:text-gray-400">
                {(shelter.address || shelter.city) && (
                    <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 mt-0.5 flex-shrink-0 text-gray-400" />
                        <span className="truncate">
                            {[shelter.address, shelter.city, shelter.state].filter(Boolean).join(', ')}
                        </span>
                    </div>
                )}
                {shelter.phone && (
                    <div className="flex items-center gap-2">
                        <Phone className="w-4 h-4 flex-shrink-0 text-gray-400" />
                        <span>{shelter.countryCode ? `${shelter.countryCode} ` : ''}{formatPhoneNumber(shelter.phone)}</span>
                    </div>
                )}
                {shelter.billingEmail && (
                    <div className="flex items-center gap-2">
                        <Mail className="w-4 h-4 flex-shrink-0 text-gray-400" />
                        <span className="truncate">{shelter.billingEmail}</span>
                    </div>
                )}
            </div>

            {/* Occupancy bar */}
            {total > 0 && (
                <div>
                    <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs text-gray-500 dark:text-gray-400 flex items-center gap-1">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                            </svg>
                            Occupancy
                        </span>
                        <span className="text-xs font-semibold text-gray-700 dark:text-gray-300">{occupied}/{total}</span>
                    </div>
                    <div className="w-full h-1.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-pink-500 rounded-full transition-all duration-500"
                            style={{ width: `${occupancyPct}%` }}
                        />
                    </div>
                </div>
            )}

            {/* Action buttons */}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-gray-100 dark:border-gray-700">
                <div className="flex items-center gap-1.5">
                    <button
                        onClick={onEdit}
                        title="Edit facility"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                        <Pencil className="w-3.5 h-3.5" />
                        Edit
                    </button>
                    <button
                        onClick={onDelete}
                        disabled={isDeleting || !!shelter.token}
                        title={shelter.token ? 'Cannot delete — token is set' : 'Delete facility'}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm border border-red-300 dark:border-red-700 rounded-md text-red-600 dark:text-red-400 bg-white dark:bg-gray-700 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors font-medium disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                        <Trash2 className="w-3.5 h-3.5" />
                        {isDeleting ? 'Deleting...' : 'Delete'}
                    </button>
                </div>

                <div className="flex justify-self-end items-end gap-2">
                    {shelter.token && (
                        <button
                            onClick={onToken}
                            title="View / update token & customer ID"
                            className="inline-flex items-center justify-center w-8 h-8 rounded-md border border-yellow-300 dark:border-yellow-600 text-yellow-600 dark:text-yellow-400 bg-white dark:bg-gray-700 hover:bg-yellow-50 dark:hover:bg-yellow-900/20 transition-colors"
                        >
                            <KeyRound className="w-4 h-4" />
                        </button>
                    )}
                </div>
                {/* Key icon removed from right-side actions (moved to card header) */}
            </div>
        </div>
    );
}
