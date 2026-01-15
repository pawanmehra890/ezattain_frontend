'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { getAdminLogo, getShelterLogo } from '@/lib/api/logos';
import { routes } from '@/lib/routes';
import Sidebar from './Sidebar';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [userLogo, setUserLogo] = useState<string | null>(null);
    const [isLoadingLogo, setIsLoadingLogo] = useState(false);
    const { user } = useAuth();
    const router = useRouter();

    // Fetch logo based on user role
    useEffect(() => {
        const fetchLogo = async () => {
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
                }
                // Employee/staff users don't have logos, so we'll show initials
            } catch (error) {
                console.error('Failed to fetch user logo:', error);
            } finally {
                setIsLoadingLogo(false);
            }
        };

        fetchLogo();
    }, [user]);

    const handleProfileClick = () => {
        router.push(routes.profile);
    };

    // Get user initials for display
    const getUserInitials = () => {
        if (!user) return 'U';
        if (user.initials) return user.initials;
        if (user.name) {
            const parts = user.name.split(' ');
            if (parts.length >= 2) {
                return (parts[0][0] + parts[1][0]).toUpperCase();
            }
            return user.name.substring(0, 2).toUpperCase();
        }
        if (user.email) {
            return user.email.substring(0, 2).toUpperCase();
        }
        return 'U';
    };

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
            <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

            {/* Main content */}
            <div className="lg:pl-64 transition-all duration-300">
                {/* Top bar */}
                <header className="sticky top-0 z-30 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
                    <div className="flex items-center justify-between px-4 py-4 lg:px-6">
                        <button
                            onClick={() => setSidebarOpen(true)}
                            className="lg:hidden p-2 rounded-md text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                            aria-label="Open sidebar"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>
                        <div className="flex-1" />
                        {/* Profile Button */}
                        <button
                            onClick={handleProfileClick}
                            className="flex items-center justify-center w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                            aria-label="Profile"
                            title="Profile"
                        >
                            {isLoadingLogo ? (
                                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-gray-600 dark:border-gray-300"></div>
                            ) : userLogo ? (
                                <img
                                    src={userLogo}
                                    alt="Profile"
                                    className="w-full h-full rounded-full object-cover"
                                />
                            ) : (
                                <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                                    {getUserInitials()}
                                </span>
                            )}
                        </button>
                    </div>
                </header>

                {/* Page content */}
                <main className="p-4 lg:p-6">
                    {children}
                </main>
            </div>
        </div>
    );
}

