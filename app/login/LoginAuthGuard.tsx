'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { routes, companyNeedsPlanSelection } from '@/lib/routes';

export default function LoginAuthGuard({ children }: { children: React.ReactNode }) {
    const { isAuthenticated, isLoading, user } = useAuth();
    const router = useRouter();
    const hasRedirected = useRef(false);

    useEffect(() => {
        if (isLoading || hasRedirected.current) return;

        if (isAuthenticated) {
            hasRedirected.current = true;
            if (companyNeedsPlanSelection(user)) {
                router.replace(routes.companySelectPlan);
            } else {
                router.replace(routes.dashboard);
            }
        }
    }, [isAuthenticated, isLoading, router, user]);

    return <>{children}</>;
}