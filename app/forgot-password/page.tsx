'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { requestOTP, verifyOTP, resetPassword } from '@/lib/api/auth';
import { routes } from '@/lib/routes';

type Step = 'request' | 'verify' | 'reset';

export default function ForgotPasswordPage() {
    const router = useRouter();
    const [step, setStep] = useState<Step>('request');
    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState(['', '', '', '', '', '']);
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showNewPassword, setShowNewPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);
    const [verifiedRole, setVerifiedRole] = useState<string>('');

    const handleRequestOTP = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setLoading(true);

        try {
            const response = await requestOTP({ email });
            if (response.emailSent) {
                setSuccess(`OTP has been sent to ${response.email}. It will expire in ${response.expiresIn}.`);
                setStep('verify');
            } else {
                setError(response.message || 'Failed to send OTP. Please try again.');
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to send OTP. Please try again.';
            setError(message);
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyOTP = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');
        setLoading(true);

        const otpString = otp.join('');

        try {
            const response = await verifyOTP({ email, otp: otpString });
            setVerifiedRole(response.role);
            setSuccess(response.message || 'OTP verified successfully!');
            setStep('reset');
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Invalid OTP. Please try again.';
            setError(message);
        } finally {
            setLoading(false);
        }
    };

    const handleResetPassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        // Validate passwords match
        if (newPassword !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }

        // Validate password strength (minimum 8 characters)
        if (newPassword.length < 8) {
            setError('Password must be at least 8 characters long.');
            return;
        }

        setLoading(true);

        try {
            const response = await resetPassword({ email, password: newPassword });
            setSuccess('Password has been reset successfully! Redirecting to login...');
            setTimeout(() => {
                router.push(routes.login);
            }, 2000);
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to reset password. Please try again.';
            setError(message);
        } finally {
            setLoading(false);
        }
    };

    const handleBack = () => {
        if (step === 'verify') {
            setStep('request');
            setOtp(['', '', '', '', '', '']);
            setError('');
            setSuccess('');
        } else if (step === 'reset') {
            setStep('verify');
            setNewPassword('');
            setConfirmPassword('');
            setError('');
            setSuccess('');
        }
    };

    const handleOtpChange = (index: number, value: string) => {
        if (value.length > 1) return;
        if (!/^\d*$/.test(value)) return;

        const newOtp = [...otp];
        newOtp[index] = value;
        setOtp(newOtp);

        // Auto-focus next input
        if (value && index < 5) {
            const nextInput = document.getElementById(`otp-${index + 1}`);
            nextInput?.focus();
        }
    };

    const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace' && !otp[index] && index > 0) {
            const prevInput = document.getElementById(`otp-${index - 1}`);
            prevInput?.focus();
        }
    };

    const handleResendOTP = async () => {
        setError('');
        setSuccess('');
        setLoading(true);

        try {
            const response = await requestOTP({ email });
            if (response.emailSent) {
                setSuccess('OTP has been resent to your email.');
            } else {
                setError(response.message || 'Failed to resend OTP. Please try again.');
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to resend OTP. Please try again.';
            setError(message);
        } finally {
            setLoading(false);
        }
    };

    const getIcon = () => {
        if (step === 'request') {
            return (
                <svg className="h-8 w-8 text-primary-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
            );
        } else if (step === 'verify') {
            return (
                <svg className="h-8 w-8 text-success-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
            );
        } else {
            return (
                <svg className="h-8 w-8 text-primary-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                </svg>
            );
        }
    };

    const getTitle = () => {
        if (step === 'request') return 'Forgot Password?';
        if (step === 'verify') return 'Verify OTP';
        return 'Reset Password';
    };

    const getDescription = () => {
        if (step === 'request') return 'Enter your email address and we\'ll send you a 6-digit OTP to reset your password';
        if (step === 'verify') return `We've sent a 6-digit code to ${email}`;
        return 'Create a new strong password for your account';
    };

    return (
        <div className="min-h-screen relative flex items-center justify-center p-4 overflow-auto scrollbar-thin" style={{ backgroundImage: 'url(/login-bg.jpg)', backgroundSize: 'cover', backgroundPosition: 'center' }}>
            {/* Background with gradient overlay */}

            <div className="absolute inset-0 bg-linear-to-br from-primary/80 via-primary/70 to-chart-4/80" />
            {/* Content */}
            <div className="relative z-10 w-full max-w-md shadow-2xl border-0 bg-card/95 backdrop-blur-md rounded-lg animate-fade-in-scale">
                <div className="text-center pb-2 pt-8 px-8">
                    {step !== 'request' && (
                        <button
                            onClick={handleBack}
                            className="absolute left-6 top-6 text-muted-foreground hover:text-foreground transition-colors"
                        >
                            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                            </svg>
                        </button>
                    )}
                    <div className={`mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl ${step === 'verify' ? 'bg-linear-to-br from-success to-chart-3' : 'bg-linear-to-br from-primary to-chart-4'} shadow-lg animate-fade-in`}>
                        {getIcon()}
                    </div>
                    <h1 className="text-2xl font-bold bg-linear-to-r from-primary to-chart-4 bg-clip-text text-transparent">
                        {getTitle()}
                    </h1>
                    <p className="text-muted-foreground mt-1 text-sm">
                        {getDescription()}
                    </p>
                </div>

                <div className="pt-4 px-8 pb-8">
                    <form
                        onSubmit={
                            step === 'request' ? handleRequestOTP : step === 'verify' ? handleVerifyOTP : handleResetPassword
                        }
                        className="space-y-6"
                    >
                        {error && (
                            <div className="p-3 bg-destructive/10 border border-destructive/50 rounded-md text-destructive text-sm animate-slide-in-bottom">
                                {error}
                            </div>
                        )}

                        {success && (
                            <div className="p-3 bg-success/10 border border-success/50 rounded-md text-success text-sm animate-slide-in-bottom">
                                {success}
                            </div>
                        )}

                        {step === 'request' && (
                            <>
                                <div className="space-y-2">
                                    <label htmlFor="email" className="text-sm font-medium text-foreground">
                                        Email Address
                                    </label>
                                    <div className="relative">
                                        <svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                                        </svg>
                                        <input
                                            id="email"
                                            type="email"
                                            placeholder="Enter your email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            className="w-full pl-10 h-11 px-4 py-2 border border-input rounded-md bg-card text-foreground focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all"
                                            required
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full h-11 bg-linear-to-r from-primary to-chart-4 hover:from-primary/90 hover:to-chart-4/90 text-primary-foreground font-semibold rounded-md shadow-lg transition-all hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {loading ? 'Sending...' : 'Send OTP'}
                                </button>

                                <p className="text-center text-sm text-muted-foreground">
                                    Remember your password?{' '}
                                    <Link
                                        href={routes.login}
                                        className="text-primary hover:underline font-medium"
                                    >
                                        Back to Login
                                    </Link>
                                </p>
                            </>
                        )}

                        {step === 'verify' && (
                            <>
                                <div className="flex flex-col items-center space-y-4">
                                    <div className="flex gap-2 justify-center">
                                        {otp.map((digit, index) => (
                                            <input
                                                key={index}
                                                id={`otp-${index}`}
                                                type="text"
                                                inputMode="numeric"
                                                maxLength={1}
                                                value={digit}
                                                onChange={(e) => handleOtpChange(index, e.target.value)}
                                                onKeyDown={(e) => handleOtpKeyDown(index, e)}
                                                className="w-12 h-14 text-xl font-bold border-2 border-input rounded-lg text-center text-foreground bg-card focus:border-primary focus:ring-2 focus:ring-primary outline-none transition-all"
                                            />
                                        ))}
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading || otp.some(d => !d)}
                                    className="w-full h-11 bg-linear-to-r from-primary to-chart-4 hover:from-primary/90 hover:to-chart-4/90 text-primary-foreground font-semibold rounded-md shadow-lg transition-all hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {loading ? 'Verifying...' : 'Verify OTP'}
                                </button>

                                <div className="text-center space-y-2">
                                    <p className="text-sm text-muted-foreground">
                                        Didn't receive the code?
                                    </p>
                                    <button
                                        type="button"
                                        onClick={handleResendOTP}
                                        disabled={loading}
                                        className="text-primary hover:underline font-medium text-sm disabled:opacity-50"
                                    >
                                        Resend OTP
                                    </button>
                                </div>

                                <p className="text-center text-sm text-muted-foreground">
                                    <Link
                                        href={routes.login}
                                        className="text-primary hover:underline font-medium"
                                    >
                                        Back to Login
                                    </Link>
                                </p>
                            </>
                        )}

                        {step === 'reset' && (
                            <>
                                <div className="space-y-2">
                                    <label htmlFor="new-password" className="text-sm font-medium text-foreground">
                                        New Password
                                    </label>
                                    <div className="relative">
                                        <svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                        </svg>
                                        <input
                                            id="new-password"
                                            type={showNewPassword ? "text" : "password"}
                                            placeholder="Enter new password"
                                            value={newPassword}
                                            onChange={(e) => setNewPassword(e.target.value)}
                                            className="w-full pl-10 pr-10 h-11 px-4 py-2 border border-input rounded-md bg-card text-foreground focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all"
                                            required
                                            minLength={8}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowNewPassword(!showNewPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                                        >
                                            {showNewPassword ? (
                                                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                                                </svg>
                                            ) : (
                                                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                </svg>
                                            )}
                                        </button>
                                    </div>
                                    <p className="text-xs text-muted-foreground">Must be at least 8 characters</p>
                                </div>

                                <div className="space-y-2">
                                    <label htmlFor="confirm-password" className="text-sm font-medium text-foreground">
                                        Confirm Password
                                    </label>
                                    <div className="relative">
                                        <svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                        </svg>
                                        <input
                                            id="confirm-password"
                                            type={showConfirmPassword ? "text" : "password"}
                                            placeholder="Confirm new password"
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            className="w-full pl-10 pr-10 h-11 px-4 py-2 border border-input rounded-md bg-card text-foreground focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all"
                                            required
                                            minLength={8}
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                                        >
                                            {showConfirmPassword ? (
                                                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                                                </svg>
                                            ) : (
                                                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                                </svg>
                                            )}
                                        </button>
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full h-11 bg-linear-to-r from-primary to-chart-4 hover:from-primary/90 hover:to-chart-4/90 text-primary-foreground font-semibold rounded-md shadow-lg transition-all hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {loading ? 'Resetting...' : 'Reset Password'}
                                </button>

                                <p className="text-center text-sm text-muted-foreground">
                                    <Link
                                        href={routes.login}
                                        className="text-primary hover:underline font-medium"
                                    >
                                        Back to Login
                                    </Link>
                                </p>
                            </>
                        )}
                    </form>
                </div>
            </div>

            {/* Footer */}
            <div className="absolute bottom-4 left-4 right-4 text-center text-primary-foreground/80 text-sm z-10">
                © 2024 Ezattain Management System. All rights reserved.
            </div>
        </div>
    );
}
