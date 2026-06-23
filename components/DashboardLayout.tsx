'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getAdminLogo, getShelterLogo } from '@/lib/api/logos';
import { getAdminProfile } from '@/lib/api/profile';
import { getShelters, getMyFacilities, type Shelter } from '@/lib/api/shelters';
import Sidebar from './Sidebar';
import ProfileButton from './ProfileButton';
import NotificationDropdown from './NotificationDropdown';
import { ThemeToggle } from './ThemeToggle';
import { Building2, ChevronDown, Check } from 'lucide-react';
import { usePathname } from 'next/navigation';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const { user, selectCompanyShelter, isFacilitySwitching } = useAuth();
    const pathname = usePathname();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [isCollapsed, setIsCollapsed] = useState(false);
    const [mounted, setMounted] = useState(false);
    const [time, setTime] = useState(new Date());

    useEffect(() => {
        setMounted(true);
        const timer = setInterval(() => {
            setTime(new Date());
        }, 1000);
        return () => clearInterval(timer);
    }, []);

    useEffect(() => {
        const stored = localStorage.getItem('sidebar-collapsed');
        if (stored === 'true') {
            setIsCollapsed(true);
        }
    }, []);

    const toggleCollapse = () => {
        setIsCollapsed((prev) => {
            const next = !prev;
            localStorage.setItem('sidebar-collapsed', String(next));
            return next;
        });
    };
    const [userLogo, setUserLogo] = useState<string | null>(null);
    const [isLoadingLogo, setIsLoadingLogo] = useState(false);
    const [shelterList, setShelterList] = useState<Shelter[]>([]);
    const [dropdownOpen, setDropdownOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Show facility dropdown on every page for company role; staff get their
    // assigned facilities (from employee_facilities) with the same UI.
    const isCompany = user?.role === 'company';
    const isStaff = user?.role === 'staff';
    const isAdmin = user?.role === 'admin';
    const showFacilityDropdown = isCompany || isStaff;



    const fetchLogo = useCallback(async () => {
        if (!user) return;

        setIsLoadingLogo(true);
        try {
            if (user.role === 'admin') {
                const response = await getAdminLogo();
                if (response.data) {
                    setUserLogo(response.data.logo || response.data.file || null);
                }
            } else if (user.role === 'shelter' && user.shelterId) {
                const response = await getShelterLogo(user.shelterId);
                if (response.data) {
                    setUserLogo(response.data.logo || response.data.file || null);
                }
            } else if (user.role === 'staff' || user.role === 'employee') {
                const employeePicture = localStorage.getItem('employee_profile_picture');
                setUserLogo(employeePicture || null);
            } else if (user.role === 'company') {
                const storedPicture = localStorage.getItem('company_profile_picture');
                if (storedPicture) {
                    setUserLogo(storedPicture);
                } else {
                    const profile = await getAdminProfile();
                    if (profile.profilePicture) {
                        const pictureData = profile.profilePicture.startsWith('data:') || profile.profilePicture.startsWith('http')
                            ? profile.profilePicture
                            : `data:image/png;base64,${profile.profilePicture}`;
                        setUserLogo(pictureData);
                    }
                }
            }
        } catch (error) {
            console.error('Failed to fetch user logo:', error);
        } finally {
            setIsLoadingLogo(false);
        }
    }, [user]);

    // Fetch logo on mount / user change
    useEffect(() => {
        fetchLogo();
    }, [fetchLogo]);

    // Re-fetch logo whenever any upload page fires the 'logo-updated' event
    useEffect(() => {
        const handler = (e: Event) => {
            const detail = (e as CustomEvent).detail;
            if (detail?.url) {
                setUserLogo(detail.url);
            } else {
                fetchLogo();
            }
        };
        window.addEventListener('logo-updated', handler);
        return () => window.removeEventListener('logo-updated', handler);
    }, [fetchLogo]);

    // Fetch facility list for the header dropdown.
    // Company → all their facilities with token+customerId.
    // Staff → only facilities assigned to them (employee_facilities mapping).
    useEffect(() => {
        if (!showFacilityDropdown) return;
        const request = isStaff
            ? getMyFacilities({ requireCredentials: true })
            : getShelters({ noPagination: true, requireCredentials: true });
        request.then((res) => {
            const raw = res.data?.data as any;
            const list: Shelter[] = Array.isArray(raw)
                ? raw
                : raw && typeof raw === 'object' && 'data' in raw
                    ? raw.data
                    : raw ? [raw] : [];
            setShelterList(list.filter((s) => s.isActive !== false));
        }).catch(() => { });
    }, [showFacilityDropdown, isStaff]);

    // Close dropdown on outside click
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
                setDropdownOpen(false);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    // The currently selected facility (from user context)
    const selectedShelter = showFacilityDropdown && user?.shelterId
        ? shelterList.find((s) => s._id === user.shelterId) ?? { _id: user.shelterId, name: user.shelterName ?? 'Selected Facility', code: user.shelterCode ?? '' } as Shelter
        : null;

    const handleShelterSelect = (shelter: Shelter | null) => {
        setDropdownOpen(false);
        if (!showFacilityDropdown) return;
        if (shelter) {
            selectCompanyShelter({ id: shelter._id, name: shelter.name, code: shelter.code ?? undefined });
        } else if (isCompany) {
            // "All Facilities" is a company-only option; staff are always scoped to a facility.
            selectCompanyShelter(null);
        }
    };

    const isAllFacilities = isCompany && !user?.shelterId;

    return (
        <div className="min-h-screen bg-background text-foreground">
            <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} isCollapsed={isCollapsed} />

            {/* Main content */}
            <div className={`transition-all duration-300 ${isCollapsed ? 'lg:pl-16' : 'lg:pl-64'}`}>
                {/* Top bar */}
                <header className="sticky top-0 z-30 bg-card border-b border-border">
                    <div className="relative flex items-center justify-between px-4 py-4 lg:px-6">
                        {/* Live Date and Time Widget (Center Top Vertical) */}
                        {mounted && (
                            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center text-center select-none pointer-events-none hidden sm:flex">
                                <span className="text-[10px] lg:text-[11px] font-bold tracking-widest text-[#ff2d78] uppercase">
                                    {time.toLocaleDateString('en-US', {
                                        weekday: 'long',
                                        month: 'short',
                                        day: 'numeric',
                                        year: 'numeric',
                                    })}
                                </span>
                                <span className="text-sm lg:text-base font-bold text-foreground mt-0.5 font-mono">
                                    {time.toLocaleTimeString('en-US', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                        second: '2-digit',
                                        hour12: true,
                                    })}
                                </span>
                            </div>
                        )}

                        {/* Mobile sidebar trigger */}
                        <button
                            onClick={() => setSidebarOpen(true)}
                            className="lg:hidden p-2 rounded-md text-foreground hover:bg-muted"
                            aria-label="Open sidebar"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>

                        {/* Desktop collapse toggle */}
                        <button
                            onClick={toggleCollapse}
                            className="hidden lg:flex p-2 rounded-md text-foreground hover:bg-muted mr-4 transition-colors"
                            aria-label="Toggle sidebar collapse"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>

                        {/* Facility dropdown — shown for company (all facilities) and staff (assigned facilities) */}
                        {showFacilityDropdown && (
                            <div className="relative ml-2 lg:ml-0" ref={dropdownRef}>
                                <button
                                    onClick={() => setDropdownOpen((o) => !o)}
                                    className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-gray-600 dark:border-gray-600 bg-gray-800 dark:bg-gray-800 hover:bg-gray-700 dark:hover:bg-gray-700 transition-colors"
                                >
                                    {/* Icon */}
                                    <div className="flex items-center justify-center w-6 h-6 rounded bg-[#ff2d78]/20">
                                        <Building2 className="w-3.5 h-3.5 text-[#ff2d78]" />
                                    </div>
                                    {/* Badge */}
                                    <span className="text-[10px] font-bold tracking-widest text-[#ff2d78] uppercase">
                                        Facility
                                    </span>
                                    {/* Label */}
                                    <span className="text-sm text-gray-200 font-medium max-w-[140px] truncate">
                                        {selectedShelter ? selectedShelter.name : (isCompany ? 'All Facilities' : 'Select Facility')}
                                    </span>
                                    <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${dropdownOpen ? 'rotate-180' : ''}`} />
                                </button>

                                {/* Dropdown list */}
                                {dropdownOpen && (
                                    <div className="absolute left-0 top-full mt-2 w-64 rounded-xl border border-gray-700 bg-gray-900 shadow-xl z-50 overflow-hidden">
                                        {/* "All Facilities" is company-only; staff are always scoped to a specific facility */}
                                        {isCompany && (
                                            <button
                                                type="button"
                                                onClick={() => handleShelterSelect(null)}
                                                className="w-full flex items-center justify-between px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-800 transition-colors border-b border-gray-800"
                                            >
                                                <span className="truncate">All Facilities</span>
                                                {isAllFacilities && <Check className="w-4 h-4 text-[#ff2d78] flex-shrink-0 ml-2" />}
                                            </button>
                                        )}

                                        {shelterList.length === 0 ? (
                                            <p className="px-4 py-3 text-xs text-gray-500">No facilities found</p>
                                        ) : (
                                            shelterList.map((s) => (
                                                <button
                                                    key={s._id}
                                                    onClick={() => handleShelterSelect(s)}
                                                    className="w-full flex items-center justify-between px-4 py-2.5 text-sm text-gray-300 hover:bg-gray-800 transition-colors"
                                                >
                                                    <span className="truncate">{s.name}</span>
                                                    {selectedShelter?._id === s._id && <Check className="w-4 h-4 text-[#ff2d78] flex-shrink-0 ml-2" />}
                                                </button>
                                            ))
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="flex-1" />
                        {isAdmin && <NotificationDropdown />}
                        {/* Theme Toggle */}
                        <ThemeToggle />
                        {/* Profile Button with Popover */}
                        <div className="ml-2 shrink-0">
                            <ProfileButton userLogo={userLogo} isLoadingLogo={isLoadingLogo} />
                        </div>
                    </div>
                </header>

                {/* Page content */}
                <main className="relative p-4 lg:p-6 min-h-[calc(100vh-4.5rem)]">
                    {showFacilityDropdown && isFacilitySwitching && (
                        <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/75 backdrop-blur-[2px]">
                            <div className="flex flex-col items-center gap-3 rounded-xl border border-border bg-card px-8 py-6 shadow-lg">
                                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
                                <p className="text-sm font-medium text-foreground">Loading facility data...</p>
                            </div>
                        </div>
                    )}
                    <div
                        key={user?.shelterId ?? 'all-facilities'}
                        className={showFacilityDropdown && isFacilitySwitching ? 'pointer-events-none select-none opacity-60' : undefined}
                    >
                        {children}
                    </div>
                </main>
            </div>
        </div>
    );
}
