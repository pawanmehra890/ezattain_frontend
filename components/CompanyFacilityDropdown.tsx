'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getShelters, type Shelter } from '@/lib/api/shelters';
import { Building2, ChevronDown, Check } from 'lucide-react';

export default function CompanyFacilityDropdown() {
    const { user, selectCompanyShelter } = useAuth();
    const [shelterList, setShelterList] = useState<Shelter[]>([]);
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    const isCompany = user?.role === 'company';
    const selectedShelter = isCompany && user?.shelterId
        ? shelterList.find((s) => s._id === user.shelterId) ?? { _id: user.shelterId, name: user.shelterName ?? 'Selected Facility', code: user.shelterCode ?? '' } as Shelter
        : null;
    const isAllFacilities = isCompany && !user?.shelterId;

    const fetchShelters = useCallback(async () => {
        if (!isCompany) return;
        setIsLoading(true);
        try {
            const response = await getShelters({ noPagination: true, requireCredentials: true });
            const raw = response.data?.data as any;
            const list: Shelter[] = Array.isArray(raw)
                ? raw
                : raw && typeof raw === 'object' && 'data' in raw
                    ? raw.data
                    : raw ? [raw] : [];
            setShelterList(list.filter((s) => s.isActive !== false));
        } catch (error) {
            console.error('Failed to load company facility list:', error);
        } finally {
            setIsLoading(false);
        }
    }, [isCompany]);

    useEffect(() => {
        fetchShelters();
    }, [fetchShelters]);

    useEffect(() => {
        const handler = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const handleShelterSelect = (shelter: Shelter | null) => {
        setDropdownOpen(false);
        if (!isCompany) return;
        if (shelter) {
            selectCompanyShelter({ id: shelter._id, name: shelter.name, code: shelter.code ?? undefined });
        } else {
            selectCompanyShelter(null);
        }
    };

    if (!isCompany) return null;

    return (
        <div className="relative ml-2 lg:ml-0" ref={dropdownRef}>
            <button
                type="button"
                onClick={() => setDropdownOpen((open) => !open)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-gray-600 dark:border-gray-600 bg-gray-800 dark:bg-gray-800 hover:bg-gray-700 dark:hover:bg-gray-700 transition-colors"
            >
                <div className="flex items-center justify-center w-6 h-6 rounded bg-[#ff2d78]/20">
                    <Building2 className="w-3.5 h-3.5 text-[#ff2d78]" />
                </div>
                <span className="text-[10px] font-bold tracking-widest text-[#ff2d78] uppercase">Facility</span>
                <span className="text-sm text-gray-200 font-medium max-w-[140px] truncate">
                    {isLoading ? 'Loading…' : selectedShelter ? selectedShelter.name : 'All Facilities'}
                </span>
                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {dropdownOpen && (
                <div className="absolute left-0 top-full mt-2 w-64 rounded-xl border border-gray-700 bg-gray-900 shadow-xl z-50 overflow-hidden">
                    <button
                        type="button"
                        onClick={() => handleShelterSelect(null)}
                        className="w-full flex items-center justify-between px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-800 transition-colors border-b border-gray-800"
                    >
                        <span className="truncate">All Facilities</span>
                        {isAllFacilities && <Check className="w-4 h-4 text-[#ff2d78] flex-shrink-0 ml-2" />}
                    </button>

                    {isLoading ? (
                        <p className="px-4 py-3 text-xs text-gray-500">Loading facilities…</p>
                    ) : shelterList.length === 0 ? (
                        <p className="px-4 py-3 text-xs text-gray-500">No facilities found</p>
                    ) : (
                        shelterList.map((shelter) => (
                            <button
                                key={shelter._id}
                                type="button"
                                onClick={() => handleShelterSelect(shelter)}
                                className="w-full flex items-center justify-between px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-800 transition-colors"
                            >
                                <span className="truncate">{shelter.name}</span>
                                {selectedShelter?._id === shelter._id && <Check className="w-4 h-4 text-[#ff2d78] flex-shrink-0 ml-2" />}
                            </button>
                        ))
                    )}
                </div>
            )}
        </div>
    );
}
