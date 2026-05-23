'use client';

import { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { routes, companyNeedsPlanSelection } from '@/lib/routes';
import { checkLocalStorageAuth, getStoredUser } from '@/lib/auth/session';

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

    useEffect(() => {
        if (isLoading) return;

        const isAuth = isAuthenticated || checkLocalStorageAuth();
        if (!isAuth) {
            router.replace(routes.login);
            return;
        }

        const activeUser = user ?? getStoredUser();
        if (
            !skipCompanyPlanCheck &&
            companyNeedsPlanSelection(activeUser) &&
            pathname !== routes.companySelectPlan
        ) {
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
    const blockedByPlan =
        !skipCompanyPlanCheck &&
        companyNeedsPlanSelection(activeUser) &&
        pathname !== routes.companySelectPlan;

    if (!isAuth || blockedByPlan) {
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
