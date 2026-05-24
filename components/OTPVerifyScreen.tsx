'use client';

import { useState } from 'react';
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
    /** Prefix for input ids to avoid clashes when used on login vs forgot-password */
    inputIdPrefix?: string;
    /** Show "Back to Login" link (e.g. on forgot-password). If onBack is set, back button is shown in header instead. */
    showBackToLogin?: boolean;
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
    inputIdPrefix = 'otp',
    showBackToLogin = false,
}: OTPVerifyScreenProps) {
    const [otp, setOtp] = useState(['', '', '', '', '', '']);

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
        if (otpString.length !== 6) return;
        void onSubmit(otpString);
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex flex-col items-center space-y-4">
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
                            className="w-12 h-14 text-xl font-bold border-2 border-input rounded-lg text-center text-foreground bg-card focus:border-primary focus:ring-2 focus:ring-primary outline-none transition-all"
                        />
                    ))}
                </div>
            </div>

            <button
                type="submit"
                disabled={loading || otp.some((d) => !d)}
                className="w-full h-11 bg-linear-to-r from-primary to-chart-4 hover:from-primary/90 hover:to-chart-4/90 text-primary-foreground font-semibold rounded-md shadow-lg transition-all hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
            >
                {loading ? 'Verifying...' : submitLabel}
            </button>

            <div className="text-center space-y-2">
                <p className="text-sm text-muted-foreground">Didn&apos;t receive the code?</p>
                <button
                    type="button"
                    onClick={onResend}
                    disabled={loading}
                    className="text-primary hover:underline font-medium text-sm disabled:opacity-50"
                >
                    Resend OTP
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
