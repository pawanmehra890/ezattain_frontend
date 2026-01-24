'use client';

import { useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { routes } from '@/lib/routes';

const IDLE_TIME = 30 * 1000; // 30 seconds

export default function Home() {
  const router = useRouter();
  const pathname = usePathname();
  const { isAuthenticated } = useAuth();

  const idleTimerRef = useRef<NodeJS.Timeout | null>(null);
  const hasRedirected = useRef<boolean>(false);

  // 🔹 Reset idle timer
  const resetIdleTimer = () => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
    }

    idleTimerRef.current = setTimeout(() => {
      localStorage.clear();
      router.replace(routes.login);
    }, IDLE_TIME);
  };

  // 🔹 Idle session listener
  useEffect(() => {
    const events: (keyof WindowEventMap)[] = [
      'mousemove',
      'mousedown',
      'keydown',
      'scroll',
      'touchstart',
    ];

    events.forEach(event =>
      window.addEventListener(event, resetIdleTimer)
    );

    resetIdleTimer(); // start timer

    return () => {
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
      }
      events.forEach(event =>
        window.removeEventListener(event, resetIdleTimer)
      );
    };
  }, []);

  // 🔹 Initial route redirect
  useEffect(() => {
    if (hasRedirected.current) return;

    if (pathname === '/') {
      hasRedirected.current = true;

      if (isAuthenticated) {
        router.replace(routes.dashboard);
      } else {
        router.replace(routes.login);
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
