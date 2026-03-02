'use client';

import { useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { routes } from '@/lib/routes';

export default function Home() {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated } = useAuth();
  const hasRedirected = useRef<boolean>(false);

  // 🔹 Initial route redirect (idle / session timeout is handled by InactivityHandler in layout)
  useEffect(() => {
    console.log("isAuthenticated", isAuthenticated);
    console.log("pathname", pathname);
    console.log("hasRedirected", hasRedirected.current);

    if (hasRedirected.current) return;

    if (pathname === '/') {
      hasRedirected.current = true;

      if (isAuthenticated) {
        router.replace(routes.dashboard);
      } else {
        router.replace('/home');
      }
    }
  }, [isAuthenticated, pathname, router]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
        <p className="mt-4 text-gray-600 dark:text-gray-400">
          Loading...
        </p>
      </div>
    </div>
  );
}
