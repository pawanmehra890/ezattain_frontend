'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { routes, companyNeedsPlanSelection } from '@/lib/routes';

/**
 * This page is kept as a fallback redirect.
 * The actual facility selection now happens as a modal popup on the login page.
 * If a company user lands here directly, redirect them appropriately.
 */
export default function SelectFacilityPage() {
    const { user, isLoading } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (isLoading) return;
        if (!user) { router.replace(routes.login); return; }
        if (companyNeedsPlanSelection(user)) { router.replace(routes.companySelectPlan); return; }
        if (user.role !== 'company') { router.replace(routes.dashboard); return; }
        // Company user with shelter already selected → go to dashboard
        if (user.shelterId) { router.replace(routes.dashboard); return; }
        // No shelter selected → send back to login to pick one
        router.replace(routes.login);
    }, [user, isLoading, router]);

    return (
        <div className="min-h-screen flex items-center justify-center bg-background">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#ff2d78]" />
        </div>
    );
}
