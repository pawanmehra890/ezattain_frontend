'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getShelters, getSheltersByCompanyId, type Shelter } from '@/lib/api/shelters';
import { type Company } from '@/lib/api/companies';
import CompanyDropdown from './CompanyDropdown';
import toast from 'react-hot-toast';

interface CompanyFacilityFiltersProps {
    selectedCompanyId?: string;
    onCompanyChange: (company: Company | null) => void;
    selectedShelterId: string;
    onShelterChange: (shelterId: string) => void;
}

export default function CompanyFacilityFilters({
    selectedCompanyId,
    onCompanyChange,
    selectedShelterId,
    onShelterChange,
}: CompanyFacilityFiltersProps) {
    const { user } = useAuth();
    const isAdmin = user?.role === 'admin';
    const isCompany = user?.role === 'company';

    const [shelters, setShelters] = useState<Shelter[]>([]);
    const [isLoading, setIsLoading] = useState(false);

    // Dynamic facility fetching based on selectedCompanyId / user context
    const fetchFacilities = useCallback(async () => {
        // If not admin or company role, do not fetch anything
        if (!isAdmin && !isCompany) return;

        setIsLoading(true);
        try {
            let response;
            if (selectedCompanyId) {
                // Fetch only shelters belonging to the selected company
                response = await getSheltersByCompanyId({
                    companyId: selectedCompanyId,
                    noPagination: true,
                    requireCredentials: true,
                });
            } else if (isCompany && user?.companyId) {
                // Fetch company's own facilities
                response = await getSheltersByCompanyId({
                    companyId: user.companyId,
                    noPagination: true,
                    requireCredentials: true,
                });
            } else {
                // Admin with no company selected: fetch all facilities
                response = await getShelters({ noPagination: true, requireCredentials: true });
            }

            if (response.error) {
                console.error('Failed to fetch facilities:', response.error);
                setShelters([]);
            } else if (response.data) {
                const list = response.data.data;
                const normalizedList = Array.isArray(list)
                    ? list
                    : list && typeof list === 'object' && 'data' in list
                        ? (list as any).data
                        : [];
                
                // Filter active shelters only
                setShelters(normalizedList.filter((s: Shelter) => s.isActive !== false));
            }
        } catch (error) {
            console.error('Error loading company facilities:', error);
            setShelters([]);
        } finally {
            setIsLoading(false);
        }
    }, [selectedCompanyId, isAdmin, isCompany, user?.companyId]);

    // Re-fetch facilities when selected company changes
    useEffect(() => {
        fetchFacilities();
    }, [fetchFacilities]);

    // Show only for admin role, hide for company and other roles
    if (!isAdmin) return null;

    return (
        <>
            {/* Company Selection Dropdown (Only visible to admin role) */}
            {isAdmin && (
                <div className="w-full">
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Company
                    </label>
                    <CompanyDropdown
                        value={selectedCompanyId}
                        onChange={(company) => {
                            onCompanyChange(company);
                            // Clear facility choice when company changes
                            onShelterChange('');
                        }}
                        placeholder="All Companies"
                    />
                </div>
            )}

            {/* Facility Selection Dropdown (Visible to admin and company roles) */}
            <div className="w-full">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Facility
                </label>
                <select
                    value={selectedShelterId}
                    onChange={(e) => onShelterChange(e.target.value)}
                    disabled={isLoading || (isAdmin && !selectedCompanyId)}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none h-10 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    <option value="">
                        {isLoading ? 'Loading facilities…' : 'All Facilities'}
                    </option>
                    {shelters.map((shelter) => (
                        <option key={shelter._id || shelter.id} value={shelter._id || shelter.id}>
                            {shelter.name}
                        </option>
                    ))}
                </select>
            </div>
        </>
    );
}
