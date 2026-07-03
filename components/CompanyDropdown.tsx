'use client';

import { useState, useEffect, useCallback } from 'react';
import { getCompanies, type Company } from '@/lib/api/companies';
import { Building2, ChevronDown, Check, Search } from 'lucide-react';

interface CompanyDropdownProps {
    value?: string;
    onChange?: (company: Company | null) => void;
    placeholder?: string;
    className?: string;
}

export default function CompanyDropdown({
    value,
    onChange,
    placeholder = 'Select a company',
    className = '',
}: CompanyDropdownProps) {
    const [companies, setCompanies] = useState<Company[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);

    const fetchCompanies = useCallback(async (pageNum = 1) => {
        setIsLoading(true);
        try {
            const response = await getCompanies({ page: pageNum, limit: 20 });
            if (response.error) {
                console.error('Failed to fetch companies:', response.error);
                setCompanies([]);
            } else if (response.data) {
                setCompanies(response.data.data);
                setTotalPages(response.data.pagination.totalPages);
                setPage(pageNum);
            }
        } catch (error) {
            console.error('Failed to fetch companies:', error);
            setCompanies([]);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        if (isOpen) {
            fetchCompanies(1);
        }
    }, [isOpen, fetchCompanies]);

    const selectedCompany = value
        ? companies.find((c) => c.id === value)
        : null;

    const lowerSearch = searchQuery.trim().toLowerCase();
    const filteredCompanies = lowerSearch
        ? companies.filter((c) => {
            const name = c.companyName?.toString().toLowerCase() ?? '';
            const email = c.email?.toString().toLowerCase() ?? '';
            return name.includes(lowerSearch) || email.includes(lowerSearch);
        })
        : companies;

    const handleSelect = (company: Company) => {
        if (onChange) {
            onChange(company);
        }
        setIsOpen(false);
    };

    const handleClear = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (onChange) {
            onChange(null);
        }
        setSearchQuery('');
    };

    return (
        <div className={`relative ${className}`}>
            <button
                type="button"
                onClick={() => setIsOpen(!isOpen)}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none flex items-center justify-between"
            >
                <span className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                    <span className="text-sm">
                        {isLoading
                            ? 'Loading…'
                            : selectedCompany
                                ? selectedCompany.companyName
                                : placeholder}
                    </span>
                </span>
                <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
            </button>

            {value && (
                <button
                    type="button"
                    onClick={handleClear}
                    className="absolute right-10 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                    title="Clear selection"
                >
                    ✕
                </button>
            )}

            {isOpen && (
                <div className="absolute top-full mt-2 w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 shadow-lg z-50">
                    {/* Search Input */}
                    <div className="sticky top-0 p-3 border-b border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 rounded-t-lg">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search by company name or email…"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="w-full pl-9 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                            />
                        </div>
                    </div>

                    {/* Company List */}
                    <div className="max-h-64 overflow-y-auto">
                        {isLoading ? (
                            <div className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">Loading companies…</div>
                        ) : filteredCompanies.length === 0 ? (
                            <div className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400">
                                {searchQuery ? 'No companies match your search' : 'No companies available'}
                            </div>
                        ) : (
                            filteredCompanies.map((company) => (
                                <button
                                    key={company.id}
                                    type="button"
                                    onClick={() => handleSelect(company)}
                                    className="w-full text-left px-4 py-2.5 hover:bg-blue-50 dark:hover:bg-gray-600 transition-colors flex items-center justify-between group"
                                >
                                    <div className="flex-1 min-w-0">
                                        <p className="font-medium text-gray-900 dark:text-white truncate">
                                            {company.companyName}
                                        </p>
                                        <p className="text-xs text-gray-500 dark:text-gray-400 truncate">
                                            {company.email}
                                        </p>
                                    </div>
                                    {selectedCompany?.id === company.id && (
                                        <Check className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 ml-2" />
                                    )}
                                </button>
                            ))
                        )}
                    </div>

                    {/* Pagination */}
                    {totalPages > 1 && (
                        <div className="sticky bottom-0 px-4 py-2 border-t border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 rounded-b-lg flex items-center justify-between text-xs text-gray-600 dark:text-gray-400">
                            <span>
                                Page {page} of {totalPages}
                            </span>
                            <div className="flex gap-2">
                                <button
                                    type="button"
                                    onClick={() => fetchCompanies(page - 1)}
                                    disabled={page === 1 || isLoading}
                                    className="px-2 py-1 rounded border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-600 disabled:opacity-50"
                                >
                                    ← Prev
                                </button>
                                <button
                                    type="button"
                                    onClick={() => fetchCompanies(page + 1)}
                                    disabled={page === totalPages || isLoading}
                                    className="px-2 py-1 rounded border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-600 disabled:opacity-50"
                                >
                                    Next →
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
