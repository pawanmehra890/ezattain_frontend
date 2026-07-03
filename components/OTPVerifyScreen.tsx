'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { routes } from '@/lib/routes';

export interface OTPVerifyScreenProps {
    email: string;
    /** Override display text e.g. masked phone for SMS OTP */
    destinationLabel?: string;
    onSubmit: (otpString: string) => void | Promise<void>;
    onResend: () => void | Promise<void>;
    onBack?: () => void;
    loading: boolean;
    error: string;
    success: string;
    submitLabel?: string;
    /** OTP validity in seconds (default 2 minutes) */
    otpExpiresInSeconds?: number;
    /** Seconds before resend is allowed (default 30) */
    resendCooldownSeconds?: number;
    /** Prefix for input ids to avoid clashes when used on login vs forgot-password */
    inputIdPrefix?: string;
    /** Show "Back to Login" link (e.g. on forgot-password). If onBack is set, back button is shown in header instead. */
    showBackToLogin?: boolean;
}

function formatCountdown(totalSeconds: number): string {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export default function OTPVerifyScreen({
    email,
    onSubmit,
    onResend,
    onBack,
    loading,
    error,
    success,
    submitLabel = 'Verify OTP',
    otpExpiresInSeconds = 120,
    resendCooldownSeconds = 30,
    inputIdPrefix = 'otp',
    showBackToLogin = false,
}: OTPVerifyScreenProps) {
    const [otp, setOtp] = useState(['', '', '', '', '', '']);
    const [expiresIn, setExpiresIn] = useState(otpExpiresInSeconds);
    const [resendCooldown, setResendCooldown] = useState(resendCooldownSeconds);

    const resetTimers = useCallback(() => {
        setExpiresIn(otpExpiresInSeconds);
        setResendCooldown(resendCooldownSeconds);
    }, [otpExpiresInSeconds, resendCooldownSeconds]);

    useEffect(() => {
        resetTimers();
    }, [resetTimers]);

    useEffect(() => {
        const interval = setInterval(() => {
            setExpiresIn((prev) => (prev > 0 ? prev - 1 : 0));
            setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
        }, 1000);
        return () => clearInterval(interval);
    }, []);

    const handleOtpChange = (index: number, value: string) => {
        if (value.length > 1) return;
        if (!/^\d*$/.test(value)) return;
        const newOtp = [...otp];
        newOtp[index] = value;
        setOtp(newOtp);
        if (value && index < 5) {
            document.getElementById(`${inputIdPrefix}-${index + 1}`)?.focus();
        }
    };

    const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace' && !otp[index] && index > 0) {
            document.getElementById(`${inputIdPrefix}-${index - 1}`)?.focus();
        }
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>, index: number) => {
        e.preventDefault();
        const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
        if (!pasted) return;
        const newOtp = [...otp];
        pasted.split('').forEach((char, i) => {
            if (index + i < 6) newOtp[index + i] = char;
        });
        setOtp(newOtp);
        const nextIndex = Math.min(index + pasted.length, 5);
        document.getElementById(`${inputIdPrefix}-${nextIndex}`)?.focus();
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const otpString = otp.join('');
        if (otpString.length !== 6 || expiresIn === 0) return;
        void onSubmit(otpString);
    };

    const handleResendClick = async () => {
        if (loading || resendCooldown > 0) return;
        await onResend();
        setOtp(['', '', '', '', '', '']);
        resetTimers();
    };

    const isExpired = expiresIn === 0;
    const canResend = !loading && resendCooldown === 0;

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex flex-col items-center space-y-3">
                <p
                    className={`text-sm font-medium ${isExpired ? 'text-destructive' : 'text-muted-foreground'}`}
                    aria-live="polite"
                >
                    {isExpired
                        ? 'OTP expired. Please resend to get a new code.'
                        : `Code expires in ${formatCountdown(expiresIn)}`}
                </p>
                <div className="flex gap-2 justify-center">
                    {otp.map((digit, index) => (
                        <input
                            key={index}
                            id={`${inputIdPrefix}-${index}`}
                            type="text"
                            inputMode="numeric"
                            maxLength={1}
                            value={digit}
                            onChange={(e) => handleOtpChange(index, e.target.value)}
                            onKeyDown={(e) => handleOtpKeyDown(index, e)}
                            onPaste={(e) => handlePaste(e, index)}
                            disabled={isExpired}
                            className="w-12 h-14 text-xl font-bold border-2 border-input rounded-lg text-center text-foreground bg-card focus:border-primary focus:ring-2 focus:ring-primary outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                        />
                    ))}
                </div>
            </div>

            <button
                type="submit"
                disabled={loading || otp.some((d) => !d) || isExpired}
                className="w-full h-11 bg-linear-to-r from-primary to-chart-4 hover:from-primary/90 hover:to-chart-4/90 text-primary-foreground font-semibold rounded-md shadow-lg transition-all hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
            >
                {loading ? 'Verifying...' : submitLabel}
            </button>

            <div className="text-center space-y-2">
                <p className="text-sm text-muted-foreground">Didn&apos;t receive the code?</p>
                <button
                    type="button"
                    onClick={() => void handleResendClick()}
                    disabled={!canResend}
                    className="text-primary hover:underline font-medium text-sm disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline"
                >
                    {resendCooldown > 0
                        ? `Resend OTP in ${formatCountdown(resendCooldown)}`
                        : 'Resend OTP'}
                </button>
            </div>

            {showBackToLogin && !onBack && (
                <p className="text-center text-sm text-muted-foreground">
                    <Link href={routes.login} className="text-primary hover:underline font-medium">
                        Back to Login
                    </Link>
                </p>
            )}
        </form>
    );
}
