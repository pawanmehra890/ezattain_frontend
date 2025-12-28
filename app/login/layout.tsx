'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { routes } from '@/lib/routes';

export default function LoginLayout({ children }: { children: React.ReactNode }) {
    const { isAuthenticated } = useAuth();
    const router = useRouter();
    const hasRedirected = useRef(false);

    useEffect(() => {
        if (hasRedirected.current) return;
        
        if (isAuthenticated) {
            hasRedirected.current = true;
            router.replace(routes.dashboard);
        }
    }, [isAuthenticated, router]);

    return <>{children}</>;
}

