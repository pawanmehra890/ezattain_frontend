'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { getAdminLogo, getShelterLogo } from '@/lib/api/logos';
import { routes } from '@/lib/routes';
import Sidebar from './Sidebar';
import ProfileButton from './ProfileButton';
import { ThemeToggle } from './ThemeToggle';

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
                    // For shelter users, check localStorage for profileLogo first (for profile button)
                    const profileLogo = localStorage.getItem('shelter_profile_logo');
                    if (profileLogo) {
                        setUserLogo(profileLogo);
                        setIsLoadingLogo(false);
                        return;
                    }
                    
                    // If no profileLogo, fetch regular logo
                    const response = await getShelterLogo(user.shelterId);
                    if (response.data) {
                        setUserLogo(response.data.logo || response.data.file || null);
                    }
                } else if (user.role === 'staff' || user.role === 'employee') {
                    // For employee/staff users, use stored profile picture if available
                    const employeePicture = localStorage.getItem('employee_profile_picture');
                    if (employeePicture) {
                        setUserLogo(employeePicture);
                    } else {
                        setUserLogo(null);
                    }
                }
            } catch (error) {
                console.error('Failed to fetch user logo:', error);
            } finally {
                setIsLoadingLogo(false);
            }
        };

        fetchLogo();
    }, [user]);

    return (
        <div className="min-h-screen bg-background text-foreground">
            <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

            {/* Main content */}
            <div className="lg:pl-64 transition-all duration-300">
                {/* Top bar */}
                <header className="sticky top-0 z-30 bg-card border-b border-border">
                    <div className="flex items-center justify-between px-4 py-4 lg:px-6">
                        <button
                            onClick={() => setSidebarOpen(true)}
                            className="lg:hidden p-2 rounded-md text-foreground hover:bg-muted"
                            aria-label="Open sidebar"
                        >
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>
                        <div className="flex-1" />
                        {/* Theme Toggle */}
                        <ThemeToggle />
                        {/* Profile Button with Popover */}
                        <ProfileButton userLogo={userLogo} isLoadingLogo={isLoadingLogo} />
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

