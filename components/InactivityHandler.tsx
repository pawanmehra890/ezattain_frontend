'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { routes } from '@/lib/routes';

const IDLE_MINUTES = 15;
const IDLE_MS = IDLE_MINUTES * 60 * 1000;
const WARNING_SECONDS = 15;

export default function InactivityHandler() {
    const router = useRouter();
    const { logout, isAuthenticated } = useAuth();
    const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const warningTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const logoutRef = useRef(logout);
    const routerRef = useRef(router);
    const [showWarning, setShowWarning] = useState(false);
    const [countdown, setCountdown] = useState(WARNING_SECONDS);

    logoutRef.current = logout;
    routerRef.current = router;

    const doLogout = useCallback(() => {
        if (idleTimerRef.current) {
            clearTimeout(idleTimerRef.current);
            idleTimerRef.current = null;
        }
        if (warningTimerRef.current) {
            clearInterval(warningTimerRef.current);
            warningTimerRef.current = null;
        }
        setShowWarning(false);
        logoutRef.current();
        routerRef.current.replace(routes.login);
    }, []);

    const startIdleTimer = useCallback(() => {
        if (idleTimerRef.current) {
            clearTimeout(idleTimerRef.current);
        }
        idleTimerRef.current = setTimeout(() => {
            idleTimerRef.current = null;
            setShowWarning(true);
            setCountdown(WARNING_SECONDS);
            let left = WARNING_SECONDS;
            warningTimerRef.current = setInterval(() => {
                left -= 1;
                setCountdown(left);
                if (left <= 0 && warningTimerRef.current) {
                    clearInterval(warningTimerRef.current);
                    warningTimerRef.current = null;
                    doLogout();
                }
            }, 1000);
        }, IDLE_MS);
    }, [doLogout]);

    const resetIdleTimer = useCallback(() => {
        if (!isAuthenticated) return;
        if (showWarning) return; // don't reset while warning is showing (user must click Stay logged in)
        if (warningTimerRef.current) {
            clearInterval(warningTimerRef.current);
            warningTimerRef.current = null;
        }
        setShowWarning(false);
        startIdleTimer();
    }, [isAuthenticated, showWarning, startIdleTimer]);

    const handleStayLoggedIn = useCallback(() => {
        if (warningTimerRef.current) {
            clearInterval(warningTimerRef.current);
            warningTimerRef.current = null;
        }
        setShowWarning(false);
        startIdleTimer();
    }, [startIdleTimer]);

    useEffect(() => {
        if (!isAuthenticated) {
            if (idleTimerRef.current) {
                clearTimeout(idleTimerRef.current);
                idleTimerRef.current = null;
            }
            if (warningTimerRef.current) {
                clearInterval(warningTimerRef.current);
                warningTimerRef.current = null;
            }
            setShowWarning(false);
            return;
        }
        if (showWarning) return; // don't reset or start timer while warning popup is showing

        const events: (keyof WindowEventMap)[] = [
            'mousemove',
            'mousedown',
            'keydown',
            'scroll',
            'touchstart',
            'click',
        ];

        events.forEach((event) => window.addEventListener(event, resetIdleTimer));
        startIdleTimer();

        return () => {
            if (idleTimerRef.current) {
                clearTimeout(idleTimerRef.current);
                idleTimerRef.current = null;
            }
            if (warningTimerRef.current) {
                clearInterval(warningTimerRef.current);
                warningTimerRef.current = null;
            }
            events.forEach((event) => window.removeEventListener(event, resetIdleTimer));
        };
    }, [isAuthenticated, showWarning, resetIdleTimer, startIdleTimer]);

    if (!showWarning) return null;

    return (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60 p-4">
            <div className="bg-card border border-border rounded-lg shadow-xl max-w-sm w-full p-6 animate-in fade-in zoom-in duration-200">
                <h3 className="text-lg font-semibold text-foreground mb-2">Session expiring</h3>
                <p className="text-muted-foreground text-sm mb-4">
                    You have been inactive for {IDLE_MINUTES} minutes. You will be logged out in{' '}
                    <span className="font-bold text-foreground">{countdown}</span> seconds.
                </p>
                <div className="flex gap-3">
                    <button
                        type="button"
                        onClick={handleStayLoggedIn}
                        className="flex-1 h-10 rounded-md bg-primary text-primary-foreground font-medium hover:bg-primary/90 transition-colors"
                    >
                        Stay logged in
                    </button>
                    <button
                        type="button"
                        onClick={doLogout}
                        className="flex-1 h-10 rounded-md border border-input bg-muted text-foreground font-medium hover:bg-muted/80 transition-colors"
                    >
                        Log out now
                    </button>
                </div>
            </div>
        </div>
    );
}
