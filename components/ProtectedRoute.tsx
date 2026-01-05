'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { routes } from '@/lib/routes';

// Helper function to check localStorage for auth
const checkLocalStorageAuth = (): boolean => {
    if (typeof window !== 'undefined') {
        try {
            const authStatus = localStorage.getItem('isAuthenticated');
            const token = localStorage.getItem('access_token');
            return authStatus === 'true' && token !== null;
        } catch (error) {
            // Handle cases where localStorage is unavailable (e.g., private browsing)
            console.error('Error accessing localStorage:', error);
            return false;
        }
    }
    return false;
};

export default function ProtectedRoute({ children }: { children: React.ReactNode }) {
    const { isAuthenticated, isLoading } = useAuth();
    const router = useRouter();
    const hasRedirected = useRef(false);

    useEffect(() => {
        // Wait for auth check to complete before redirecting
        if (isLoading) return;
        if (hasRedirected.current) return;

        // Check localStorage as fallback in case context hasn't updated yet
        const isAuth = isAuthenticated || checkLocalStorageAuth();

        if (!isAuth) {
            hasRedirected.current = true;
            router.replace(routes.login);
        }
    }, [isAuthenticated, isLoading, router]);

    // Show loading while checking authentication
    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600 dark:text-gray-400">Loading...</p>
                </div>
            </div>
        );
    }

    // Check localStorage as fallback before showing loading
    const isAuth = isAuthenticated || checkLocalStorageAuth();

    if (!isAuth) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600 dark:text-gray-400">Loading...</p>
                </div>
            </div>
        );
    }

    return <>{children}</>;
}

