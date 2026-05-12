'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { routes } from '@/lib/routes';

const IDLE_MS = 50 * 60 * 1000; // 5 minutes
const WARNING_SECONDS = 30;     // 30-second countdown before logout

export default function InactivityHandler() {
    const { logout, isAuthenticated } = useAuth();
    const router = useRouter();

    const [showWarning, setShowWarning] = useState(false);
    const [countdown, setCountdown] = useState(WARNING_SECONDS);

    // Keep latest values accessible inside timers without re-creating them
    const logoutRef = useRef(logout);
    const routerRef = useRef(router);
    const isAuthRef = useRef(isAuthenticated);
    const showWarningRef = useRef(showWarning);

    logoutRef.current = logout;
    routerRef.current = router;
    isAuthRef.current = isAuthenticated;
    showWarningRef.current = showWarning;

    const idleTimerRef    = useRef<ReturnType<typeof setTimeout>  | null>(null);
    const warningTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

    // ── helpers ──────────────────────────────────────────────────────────────

    const clearIdleTimer = () => {
        if (idleTimerRef.current) {
            clearTimeout(idleTimerRef.current);
            idleTimerRef.current = null;
        }
    };

    const clearWarningTimer = () => {
        if (warningTimerRef.current) {
            clearInterval(warningTimerRef.current);
            warningTimerRef.current = null;
        }
    };

    const doLogout = () => {
        clearIdleTimer();
        clearWarningTimer();
        setShowWarning(false);
        logoutRef.current();
        routerRef.current.replace(routes.login);
    };

    const startWarningCountdown = () => {
        setShowWarning(true);
        setCountdown(WARNING_SECONDS);
        let left = WARNING_SECONDS;

        warningTimerRef.current = setInterval(() => {
            left -= 1;
            setCountdown(left);
            if (left <= 0) {
                clearWarningTimer();
                doLogout();
            }
        }, 1000);
    };

    const startIdleTimer = () => {
        clearIdleTimer();
        idleTimerRef.current = setTimeout(() => {
            idleTimerRef.current = null;
            startWarningCountdown();
        }, IDLE_MS);
    };

    const handleActivity = () => {
        // Ignore activity while warning is showing — user must click a button
        if (!isAuthRef.current || showWarningRef.current) return;
        startIdleTimer();
    };

    // ── "Stay logged in" button ───────────────────────────────────────────────
    const handleStayLoggedIn = () => {
        clearWarningTimer();
        setShowWarning(false);
        startIdleTimer();
    };

    // ── Main effect: runs once on mount / when auth changes ──────────────────
    useEffect(() => {
        if (!isAuthenticated) {
            clearIdleTimer();
            clearWarningTimer();
            setShowWarning(false);
            return;
        }

        // Start the idle timer and listen for activity
        startIdleTimer();

        const events: (keyof WindowEventMap)[] = [
            'mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click',
        ];
        events.forEach((e) => window.addEventListener(e, handleActivity, { passive: true }));

        return () => {
            clearIdleTimer();
            clearWarningTimer();
            events.forEach((e) => window.removeEventListener(e, handleActivity));
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAuthenticated]);

    // ── UI ───────────────────────────────────────────────────────────────────
    if (!showWarning) return null;

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4">
            <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl max-w-sm w-full p-6">
                {/* Icon */}
                <div className="flex items-center justify-center w-12 h-12 rounded-full bg-yellow-100 dark:bg-yellow-900/30 mx-auto mb-4">
                    <svg className="w-6 h-6 text-yellow-600 dark:text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                            d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
                    </svg>
                </div>

                <h3 className="text-lg font-semibold text-gray-900 dark:text-white text-center mb-2">
                    Session Expiring
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 text-center mb-2">
                    You've been inactive for 5 minutes.
                </p>
                <p className="text-sm text-gray-700 dark:text-gray-300 text-center mb-6">
                    You will be logged out in{' '}
                    <span className="font-bold text-red-600 dark:text-red-400 text-base">{countdown}</span>{' '}
                    seconds.
                </p>

                {/* Countdown bar */}
                <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-1.5 mb-6 overflow-hidden">
                    <div
                        className="h-1.5 rounded-full bg-red-500 transition-all duration-1000"
                        style={{ width: `${(countdown / WARNING_SECONDS) * 100}%` }}
                    />
                </div>

                <div className="flex gap-3">
                    <button
                        type="button"
                        onClick={handleStayLoggedIn}
                        className="flex-1 h-10 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium transition-colors text-sm"
                    >
                        Stay Logged In
                    </button>
                    <button
                        type="button"
                        onClick={doLogout}
                        className="flex-1 h-10 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600 font-medium transition-colors text-sm"
                    >
                        Log Out Now
                    </button>
                </div>
            </div>
        </div>
    );
}

