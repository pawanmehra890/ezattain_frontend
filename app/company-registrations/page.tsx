'use client';

import { useCallback, useEffect, useState, useMemo } from 'react';
import toast from 'react-hot-toast';
import Modal from '@/components/Modal';
import {
    approveCompanyRegistration,
    getCompanyRegistrations,
    updateCompanyRegistration,
    deleteCompanyRegistration,
    type CompanyRegistrationRequest,
} from '@/lib/api/companyRegistrations';
import {
    getCountries,
    getStatesByCountry,
    getCitiesByState,
    type Country,
    type State,
    type City,
} from '@/lib/api/geo';
import SearchablePhoneDropdown from '@/components/SearchablePhoneDropdown';
import { useAuth } from '@/contexts/AuthContext';
import { Eye, Pencil, Trash2 } from 'lucide-react';

function formatDate(value?: string) {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-GB');
}

function statusBadge(status: string) {
    const styles: Record<string, string> = {
        pending: 'bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-300',
        approved: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300',
        activated: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
        rejected: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300',
    };
    return (
        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${styles[status] || styles.pending}`}>
            {status}
        </span>
    );
}

export default function CompanyRegistrationsPage() {
    const { user } = useAuth();
    const isAdmin = user?.role === 'admin';

    const [requests, setRequests] = useState<CompanyRegistrationRequest[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [approvingId, setApprovingId] = useState<string | null>(null);

    // View Modal state
    const [selected, setSelected] = useState<CompanyRegistrationRequest | null>(null);
    const [isViewOpen, setIsViewOpen] = useState(false);

    // Edit Modal state
    const [isEditOpen, setIsEditOpen] = useState(false);
    const [editForm, setEditForm] = useState<CompanyRegistrationRequest | null>(null);
    const [isSaving, setIsSaving] = useState(false);

    // Geo API states
    const [geoCountries, setGeoCountries] = useState<Country[]>([]);
    const [geoStates, setGeoStates] = useState<State[]>([]);
    const [geoCities, setGeoCities] = useState<City[]>([]);
    const [isLoadingGeoStates, setIsLoadingGeoStates] = useState(false);
    const [isLoadingGeoCities, setIsLoadingGeoCities] = useState(false);

    // Text search states
    const [searchQuery, setSearchQuery] = useState('');
    const [appliedQuery, setAppliedQuery] = useState('');

    // Filtering states
    const [filterCountry, setFilterCountry] = useState('');
    const [filterState, setFilterState] = useState('');
    const [filterCity, setFilterCity] = useState('');

    const [filterStatesList, setFilterStatesList] = useState<State[]>([]);
    const [filterCitiesList, setFilterCitiesList] = useState<City[]>([]);
    const [isFilterStatesLoading, setIsFilterStatesLoading] = useState(false);
    const [isFilterCitiesLoading, setIsFilterCitiesLoading] = useState(false);

    const fetchRequests = useCallback(async () => {
        setIsLoading(true);
        try {
            const data = await getCompanyRegistrations();
            setRequests(data);
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to load company registrations');
            setRequests([]);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (isAdmin) {
            fetchRequests();
            getCountries().then((res) => {
                if (res.data) setGeoCountries(res.data);
            });
        }
    }, [isAdmin, fetchRequests]);

    const handleToggleStatus = (row: CompanyRegistrationRequest) => {
        const nextStatus = row.status === 'activated' ? 'deactive' : 'activated';

        setRequests((prev) =>
            prev.map((r) => (r.id === row.id ? { ...r, status: nextStatus } : r))
        );
        setSelected((prev) => prev ? { ...prev, status: nextStatus } : null);
        toast.success(`Status updated to ${nextStatus}`);
    };

    const handleApprove = async (row: CompanyRegistrationRequest) => {
        if (row.status !== 'pending') return;
        if (!window.confirm(`Approve "${row.companyName}" and send activation email to ${row.email}?`)) return;

        setApprovingId(row.id);
        try {
            const res = await approveCompanyRegistration(row.id);
            toast.success(res.message || 'Company approved');
            await fetchRequests();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to approve company');
        } finally {
            setApprovingId(null);
        }
    };

    const handleOpenEdit = async (row: CompanyRegistrationRequest) => {
        setEditForm({ ...row });
        setGeoStates([]);
        setGeoCities([]);
        setIsEditOpen(true);

        let countriesList = geoCountries;
        if (countriesList.length === 0) {
            const res = await getCountries();
            if (res.data) {
                setGeoCountries(res.data);
                countriesList = res.data;
            }
        }

        const matchedCountry = countriesList.find((c) => c.name.toLowerCase() === row.country.toLowerCase());
        if (matchedCountry) {
            setIsLoadingGeoStates(true);
            const statesRes = await getStatesByCountry(matchedCountry.id);
            if (statesRes.data) {
                setGeoStates(statesRes.data);

                const matchedState = statesRes.data.find((s) => s.name.toLowerCase() === row.state.toLowerCase());
                if (matchedState) {
                    setIsLoadingGeoCities(true);
                    const citiesRes = await getCitiesByState(matchedState.id, matchedCountry.id);
                    if (citiesRes.data) {
                        setGeoCities(citiesRes.data);
                    }
                    setIsLoadingGeoCities(false);
                }
            }
            setIsLoadingGeoStates(false);
        }
    };

    const handleCountryChange = async (selectedName: string) => {
        if (!editForm) return;
        setEditForm((prev) => prev ? { ...prev, country: selectedName, state: '', city: '' } : null);
        setGeoStates([]);
        setGeoCities([]);

        const matched = geoCountries.find((c) => c.name === selectedName);
        if (matched) {
            setIsLoadingGeoStates(true);
            const res = await getStatesByCountry(matched.id);
            if (res.data) setGeoStates(res.data);
            setIsLoadingGeoStates(false);
        }
    };

    const handleStateChange = async (selectedName: string) => {
        if (!editForm) return;
        setEditForm((prev) => prev ? { ...prev, state: selectedName, city: '' } : null);
        setGeoCities([]);

        const matchedCountry = geoCountries.find((c) => c.name === editForm.country);
        const matchedState = geoStates.find((s) => s.name === selectedName);
        if (matchedCountry && matchedState) {
            setIsLoadingGeoCities(true);
            const res = await getCitiesByState(matchedState.id, matchedCountry.id);
            if (res.data) setGeoCities(res.data);
            setIsLoadingGeoCities(false);
        }
    };

    // Filter Change Handlers
    const handleFilterCountryChange = async (selectedName: string) => {
        setFilterCountry(selectedName);
        setFilterState('');
        setFilterCity('');
        setFilterStatesList([]);
        setFilterCitiesList([]);

        const matched = geoCountries.find((c) => c.name === selectedName);
        if (matched) {
            setIsFilterStatesLoading(true);
            const res = await getStatesByCountry(matched.id);
            if (res.data) setFilterStatesList(res.data);
            setIsFilterStatesLoading(false);
        }
    };

    const handleFilterStateChange = async (selectedName: string) => {
        setFilterState(selectedName);
        setFilterCity('');
        setFilterCitiesList([]);

        const matchedCountry = geoCountries.find((c) => c.name === filterCountry);
        const matchedState = filterStatesList.find((s) => s.name === selectedName);
        if (matchedCountry && matchedState) {
            setIsFilterCitiesLoading(true);
            const res = await getCitiesByState(matchedState.id, matchedCountry.id);
            if (res.data) setFilterCitiesList(res.data);
            setIsFilterCitiesLoading(false);
        }
    };

    const handleSaveEdit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editForm) return;

        if (!editForm.firstName.trim()) return toast.error('First name is required');
        if (!editForm.lastName.trim()) return toast.error('Last name is required');
        if (!editForm.email.trim()) return toast.error('Email is required');
        if (!editForm.mobileNumber.trim()) return toast.error('Mobile number is required');
        if (editForm.mobileNumber.replace(/\D/g, '').length !== 10) {
            return toast.error('Please enter a valid 10-digit mobile number');
        }
        if (!editForm.companyName.trim()) return toast.error('Company name is required');
        if (!editForm.companyAddress.trim()) return toast.error('Company address is required');
        if (!editForm.country.trim()) return toast.error('Country is required');
        if (!editForm.state.trim()) return toast.error('State is required');
        if (!editForm.city.trim()) return toast.error('City is required');

        setIsSaving(true);
        try {
            const payload: Partial<CompanyRegistrationRequest> = {
                firstName: editForm.firstName.trim(),
                lastName: editForm.lastName.trim(),
                email: editForm.email.trim(),
                mobileNumber: editForm.mobileNumber.replace(/\D/g, ''),
                countryCode: editForm.countryCode,
                companyName: editForm.companyName.trim(),
                companyAddress: editForm.companyAddress.trim(),
                country: editForm.country.trim(),
                state: editForm.state.trim(),
                city: editForm.city.trim(),
            };
            const res = await updateCompanyRegistration(editForm.id, payload);
            toast.success(res.message || 'Registration updated successfully');
            setIsEditOpen(false);
            setEditForm(null);
            await fetchRequests();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to update registration');
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (row: CompanyRegistrationRequest) => {
        if (!window.confirm(`Are you sure you want to delete the registration request for "${row.companyName}"? This action cannot be undone.`)) {
            return;
        }

        try {
            const res = await deleteCompanyRegistration(row.id);
            toast.success(res.message || 'Registration deleted successfully');
            await fetchRequests();
        } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Failed to delete registration');
        }
    };

    // Memoized filtered requests list
    const filteredRequests = useMemo(() => {
        let list = requests;

        // Apply Country/State/City filters
        list = list.filter((r) => {
            const matchCountry = !filterCountry || r.country.toLowerCase() === filterCountry.toLowerCase();
            const matchState = !filterState || r.state.toLowerCase() === filterState.toLowerCase();
            const matchCity = !filterCity || r.city.toLowerCase() === filterCity.toLowerCase();
            return matchCountry && matchState && matchCity;
        });

        // Apply Text Search (Name, Email, Phone Number)
        const query = appliedQuery.trim().toLowerCase();
        if (query) {
            list = list.filter((r) => {
                const fullName = [r.firstName, r.lastName].filter(Boolean).join(' ').toLowerCase();
                const email = (r.email || '').toLowerCase();
                const companyName = (r.companyName || '').toLowerCase();
                const phone = (r.mobileNumber || '').replace(/\D/g, '');
                const queryPhone = query.replace(/\D/g, '');

                const matchName = fullName.includes(query);
                const matchEmail = email.includes(query);
                const matchCompany = companyName.includes(query);
                const matchPhone = queryPhone !== '' && phone.includes(queryPhone);

                return matchName || matchEmail || matchCompany || matchPhone;
            });
        }

        return list;
    }, [requests, filterCountry, filterState, filterCity, appliedQuery]);

    if (!isAdmin) {
        return (
            <div className="text-center py-12 text-gray-500 dark:text-gray-400">
                You do not have permission to view this page.
            </div>
        );
    }

    return (
        <div>
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-1">Company Registration Requests</h1>
                <p className="text-gray-500 dark:text-gray-400 text-sm">Review and approve new company sign-ups.</p>
            </div>

            {/* Filter Section */}
            <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 mb-6">
                <div className="flex flex-wrap items-end gap-3">


                    {/* Country Filter */}
                    <div className="min-w-[150px] flex-1">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Country
                        </label>
                        <select
                            value={filterCountry}
                            onChange={(e) => handleFilterCountryChange(e.target.value)}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition text-sm cursor-pointer"
                        >
                            <option value="">All Countries</option>
                            {geoCountries.map((c) => (
                                <option key={c.id} value={c.name}>{c.name}</option>
                            ))}
                        </select>
                    </div>

                    {/* State Filter */}
                    <div className="min-w-[150px] flex-1">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            State
                        </label>
                        {isFilterStatesLoading ? (
                            <div className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-400 flex items-center gap-2 text-sm">
                                <div className="w-3 h-3 border-2 border-[#ff2d78] border-t-transparent rounded-full animate-spin" />
                                Loading...
                            </div>
                        ) : filterStatesList.length > 0 ? (
                            <select
                                value={filterState}
                                onChange={(e) => handleFilterStateChange(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition text-sm cursor-pointer"
                            >
                                <option value="">All States</option>
                                {filterStatesList.map((s) => (
                                    <option key={s.id} value={s.name}>{s.name}</option>
                                ))}
                            </select>
                        ) : (
                            <input
                                type="text"
                                value={filterState}
                                onChange={(e) => setFilterState(e.target.value)}
                                placeholder={filterCountry ? 'Enter state' : 'Select country first'}
                                disabled={!filterCountry}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-750 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition disabled:opacity-50 text-sm text-ellipsis overflow-hidden whitespace-nowrap"
                            />
                        )}
                    </div>

                    {/* City Filter */}
                    <div className="min-w-[150px] flex-1">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            City
                        </label>
                        {isFilterCitiesLoading ? (
                            <div className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-400 flex items-center gap-2 text-sm">
                                <div className="w-3 h-3 border-2 border-[#ff2d78] border-t-transparent rounded-full animate-spin" />
                                Loading...
                            </div>
                        ) : filterCitiesList.length > 0 ? (
                            <select
                                value={filterCity}
                                onChange={(e) => setFilterCity(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition text-sm cursor-pointer"
                            >
                                <option value="">All Cities</option>
                                {filterCitiesList.map((c) => (
                                    <option key={c.id} value={c.name}>{c.name}</option>
                                ))}
                            </select>
                        ) : (
                            <input
                                type="text"
                                value={filterCity}
                                onChange={(e) => setFilterCity(e.target.value)}
                                placeholder={filterState ? 'Enter city' : 'Select state first'}
                                disabled={!filterState}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-750 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition disabled:opacity-50 text-sm text-ellipsis overflow-hidden whitespace-nowrap"
                            />
                        )}
                    </div>
                    {/* Search Input Box */}
                    <div className="w-[300px]">
                        <label htmlFor="searchQuery" className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Search (Name, Email, Phone Number)
                        </label>
                        <input
                            id="searchQuery"
                            type="text"
                            placeholder="Enter search term..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                    setAppliedQuery(searchQuery);
                                }
                            }}
                            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition text-sm"
                        />
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 h-10">
                        <button
                            onClick={() => setAppliedQuery(searchQuery)}
                            className="inline-flex items-center justify-center gap-2 px-4 bg-[#ff2d78] hover:bg-[#e0266a] text-white text-sm font-medium rounded-md h-10 transition-colors"
                        >
                            <svg
                                className="w-4 h-4"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            Search
                        </button>
                        <button
                            onClick={() => {
                                setSearchQuery('');
                                setAppliedQuery('');
                                setFilterCountry('');
                                setFilterState('');
                                setFilterCity('');
                                setFilterStatesList([]);
                                setFilterCitiesList([]);
                            }}
                            className="inline-flex items-center justify-center gap-2 px-4 border border-gray-300 dark:border-gray-600 rounded-md text-sm font-medium text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 h-10 transition-colors"
                        >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                            Reset
                        </button>
                    </div>
                </div>
            </div>

            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                    <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                        Showing {filteredRequests.length} of {requests.length} Requests
                    </h2>
                </div>

                <div className="overflow-x-auto">
                    <table className="w-full">
                        <thead>
                            <tr className="bg-[#ff2d78] text-white">
                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Name</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Email</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Company</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Mobile</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Status</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Submitted</th>
                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                            {isLoading ? (
                                <tr>
                                    <td colSpan={7} className="px-4 py-10 text-center text-gray-500">Loading...</td>
                                </tr>
                            ) : filteredRequests.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="px-4 py-10 text-center text-gray-500">
                                        {requests.length === 0 ? 'No registration requests yet.' : 'No registration requests match your filter criteria.'}
                                    </td>
                                </tr>
                            ) : (
                                filteredRequests.map((row) => (
                                    <tr key={row.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/40">
                                        <td className="px-4 py-3 text-sm text-gray-900 dark:text-white">
                                            {row.firstName} {row.lastName}
                                        </td>
                                        <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{row.email}</td>
                                        <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{row.companyName}</td>
                                        <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{row.countryCode ? `${row.countryCode} ${row.mobileNumber}` : row.mobileNumber}</td>
                                        <td className="px-4 py-3 text-sm">{statusBadge(row.status)}</td>
                                        <td className="px-4 py-3 text-sm text-gray-700 dark:text-gray-300">{formatDate(row.createdAt)}</td>
                                        <td className="px-4 py-3 text-sm">
                                            <div className="flex items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => { setSelected(row); setIsViewOpen(true); }}
                                                    className="p-1.5 rounded-md text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
                                                    title="View details"
                                                >
                                                    <Eye className="w-4 h-4" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleOpenEdit(row)}
                                                    className="p-1.5 rounded-md text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700"
                                                    title="Edit request"
                                                >
                                                    <Pencil className="w-4 h-4" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDelete(row)}
                                                    className="p-1.5 rounded-md text-red-500 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/30"
                                                    title="Delete request"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                                {row.status === 'pending' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleApprove(row)}
                                                        disabled={approvingId === row.id}
                                                        className="px-3 py-1.5 rounded-md bg-[#ff2d78] hover:bg-[#e0266a] text-white text-xs font-medium disabled:opacity-50"
                                                    >
                                                        {approvingId === row.id ? 'Approving...' : 'Approve'}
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
            </div>

            {/* View Details Modal */}
            <Modal
                isOpen={isViewOpen}
                onClose={() => { setIsViewOpen(false); setSelected(null); }}
                title="Registration Details"
                accent="purple"
            >
                {selected && (
                    <div className="space-y-3 text-sm">
                        <div><span className="font-medium text-gray-500">Name:</span> {selected.firstName} {selected.lastName}</div>
                        <div><span className="font-medium text-gray-500">Email:</span> {selected.email}</div>
                        <div><span className="font-medium text-gray-500">Mobile:</span> {selected.countryCode ? `${selected.countryCode} ${selected.mobileNumber}` : selected.mobileNumber}</div>
                        <div><span className="font-medium text-gray-500">Company:</span> {selected.companyName}</div>
                        <div><span className="font-medium text-gray-500">Address:</span> {selected.companyAddress}</div>
                        <div><span className="font-medium text-gray-500">Location:</span> {selected.city}, {selected.state}, {selected.country}</div>
                        <div className="flex items-center gap-3">
                            <span className="font-medium text-gray-500">Status:</span>
                            {statusBadge(selected.status)}
                            <button
                                type="button"
                                onClick={() => handleToggleStatus(selected)}
                                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${selected.status === 'activated' ? 'bg-[#ff2d78]' : 'bg-gray-200 dark:bg-gray-700'
                                    }`}
                            >
                                <span
                                    aria-hidden="true"
                                    className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${selected.status === 'activated' ? 'translate-x-5' : 'translate-x-0'
                                        }`}
                                />
                            </button>
                            <span className="text-xs text-gray-400 font-medium italic">
                                (Toggle to {selected.status === 'activated' ? 'Deactivate' : 'Activate'})
                            </span>
                        </div>
                        <div><span className="font-medium text-gray-500">Submitted:</span> {formatDate(selected.createdAt)}</div>
                        {selected.status === 'pending' && (
                            <button
                                type="button"
                                onClick={() => { setIsViewOpen(false); handleApprove(selected); }}
                                disabled={approvingId === selected.id}
                                className="mt-4 w-full px-4 py-2 rounded-md bg-[#ff2d78] hover:bg-[#e0266a] text-white font-medium disabled:opacity-50"
                            >
                                {approvingId === selected.id ? 'Approving...' : 'Approve Company'}
                            </button>
                        )}
                    </div>
                )}
            </Modal>

            {/* Edit Registration Modal */}
            <Modal
                isOpen={isEditOpen}
                onClose={() => { setIsEditOpen(false); setEditForm(null); }}
                title="Edit Registration Details"
                accent="purple"
            >
                {editForm && (
                    <form onSubmit={handleSaveEdit} className="space-y-4 text-sm">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                    First Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={editForm.firstName}
                                    onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                    Last Name <span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={editForm.lastName}
                                    onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Email <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="email"
                                required
                                value={editForm.email}
                                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Mobile Number <span className="text-red-500">*</span>
                            </label>
                            <div className="flex gap-2">
                                <SearchablePhoneDropdown
                                    value={editForm.countryCode || '+1'}
                                    onChange={(code) => setEditForm({ ...editForm, countryCode: code })}
                                    className="w-40 sm:w-48 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition cursor-pointer text-left flex items-center justify-between"
                                />
                                <input
                                    type="text"
                                    required
                                    value={editForm.mobileNumber}
                                    onChange={(e) => setEditForm({ ...editForm, mobileNumber: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                                    placeholder="Enter mobile number"
                                    className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Company Name <span className="text-red-500">*</span>
                            </label>
                            <input
                                type="text"
                                required
                                value={editForm.companyName}
                                onChange={(e) => setEditForm({ ...editForm, companyName: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Company Address <span className="text-red-500">*</span>
                            </label>
                            <textarea
                                required
                                rows={2}
                                value={editForm.companyAddress}
                                onChange={(e) => setEditForm({ ...editForm, companyAddress: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition"
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            {/* Country Dropdown */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                    Country <span className="text-red-500">*</span>
                                </label>
                                <select
                                    value={editForm.country}
                                    onChange={(e) => handleCountryChange(e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition"
                                >
                                    <option value="">-- Select Country --</option>
                                    {geoCountries.map((c) => (
                                        <option key={c.id} value={c.name}>{c.name}</option>
                                    ))}
                                </select>
                            </div>

                            {/* State Dropdown */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                    State <span className="text-red-500">*</span>
                                </label>
                                {isLoadingGeoStates ? (
                                    <div className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-400 flex items-center gap-2">
                                        <div className="w-3 h-3 border-2 border-[#ff2d78] border-t-transparent rounded-full animate-spin" />
                                        Loading...
                                    </div>
                                ) : geoStates.length > 0 ? (
                                    <select
                                        value={editForm.state}
                                        onChange={(e) => handleStateChange(e.target.value)}
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition"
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
                                        value={editForm.state}
                                        onChange={(e) => setEditForm({ ...editForm, state: e.target.value.replace(/[^a-zA-Z\s'-]/g, '') })}
                                        placeholder={editForm.country ? 'Enter state' : 'Select country first'}
                                        disabled={!editForm.country}
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition disabled:opacity-50"
                                    />
                                )}
                            </div>

                            {/* City Dropdown */}
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                    City <span className="text-red-500">*</span>
                                </label>
                                {isLoadingGeoCities ? (
                                    <div className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-400 flex items-center gap-2">
                                        <div className="w-3 h-3 border-2 border-[#ff2d78] border-t-transparent rounded-full animate-spin" />
                                        Loading...
                                    </div>
                                ) : geoCities.length > 0 ? (
                                    <select
                                        value={editForm.city}
                                        onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition"
                                    >
                                        <option value="">-- Select City --</option>
                                        {geoCities.map((c) => (
                                            <option key={c.id} value={c.name}>{c.name}</option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        type="text"
                                        required
                                        value={editForm.city}
                                        onChange={(e) => setEditForm({ ...editForm, city: e.target.value.replace(/[^a-zA-Z\s'-]/g, '') })}
                                        placeholder={editForm.state ? 'Enter city' : 'Select state first'}
                                        disabled={!editForm.state}
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition disabled:opacity-50"
                                    />
                                )}
                            </div>
                        </div>

                        <div className="pt-2 flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => { setIsEditOpen(false); setEditForm(null); }}
                                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-750 transition text-sm font-medium"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={isSaving}
                                className="px-4 py-2 bg-[#ff2d78] hover:bg-[#e0266a] text-white rounded-lg transition text-sm font-medium disabled:opacity-50"
                            >
                                {isSaving ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </form>
                )}
            </Modal>
        </div>
    );
}
