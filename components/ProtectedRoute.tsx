'use client';

import { useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { routes } from '@/lib/routes';

const checkLocalStorageAuth = (): boolean => {
    if (typeof window !== 'undefined') {
        try {
            const authStatus = localStorage.getItem('isAuthenticated');
            const token = localStorage.getItem('access_token');
            return authStatus === 'true' && token !== null;
        } catch (error) {
            console.error('Error accessing localStorage:', error);
            return false;
        }
    }
    return false;
};

const getStoredUser = () => {
    if (typeof window === 'undefined') return null;
    try {
        const raw = localStorage.getItem('user');
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
};

export default function ProtectedRoute({
    children,
    skipCompanyPlanCheck = false,
}: {
    children: React.ReactNode;
    skipCompanyPlanCheck?: boolean;
}) {
    const { isAuthenticated, isLoading, user } = useAuth();
    const router = useRouter();
    const pathname = usePathname();
    const hasRedirected = useRef(false);

    useEffect(() => {
        if (isLoading) return;
        if (hasRedirected.current) return;

        const isAuth = isAuthenticated || checkLocalStorageAuth();
        if (!isAuth) {
            hasRedirected.current = true;
            router.replace(routes.login);
            return;
        }

        const activeUser = user ?? getStoredUser();
        if (
            !skipCompanyPlanCheck &&
            activeUser?.role === 'company' &&
            activeUser?.hasPlan === false &&
            pathname !== routes.companySelectPlan
        ) {
            hasRedirected.current = true;
            router.replace(routes.companySelectPlan);
        }
    }, [isAuthenticated, isLoading, router, user, pathname, skipCompanyPlanCheck]);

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

    const isAuth = isAuthenticated || checkLocalStorageAuth();
    const activeUser = user ?? getStoredUser();
    const needsPlan =
        !skipCompanyPlanCheck &&
        activeUser?.role === 'company' &&
        activeUser?.hasPlan === false &&
        pathname !== routes.companySelectPlan;

    if (!isAuth || needsPlan) {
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
