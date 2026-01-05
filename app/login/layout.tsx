'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { routes } from '@/lib/routes';

export default function LoginLayout({ children }: { children: React.ReactNode }) {
    const { isAuthenticated, isLoading } = useAuth();
    const router = useRouter();
    const hasRedirected = useRef(false);

    useEffect(() => {
        // Wait for auth to finish loading before checking authentication
        if (isLoading || hasRedirected.current) return;
        
        if (isAuthenticated) {
            hasRedirected.current = true;
            router.replace(routes.dashboard);
        }
    }, [isAuthenticated, isLoading, router]);

    return <>{children}</>;
}

