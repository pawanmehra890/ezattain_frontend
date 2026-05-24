'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import OTPVerifyScreen from '@/components/OTPVerifyScreen';
import { verifyOTP, requestOTP } from '@/lib/api/auth';
import { routes } from '@/lib/routes';
import toast from 'react-hot-toast';

export default function SignupVerifyClient() {
    const router = useRouter();
    const params = useSearchParams();
    const email = params?.get('email') || '';
    const [loading, setLoading] = useState(false);
    const [sentMessage, setSentMessage] = useState('');

    useEffect(() => {
        if (!email) return;
        // Try to request OTP on mount
        (async () => {
            try {
                const res = await requestOTP({ email });
                setSentMessage(res.message || `OTP sent to ${res.email || email}`);
                toast.success(res.message || `OTP sent to ${res.email || email}`);
            } catch (err: any) {
                console.warn('Failed to request OTP:', err);
                setSentMessage('Failed to send OTP. You can retry below.');
            }
        })();
    }, [email]);

    const handleVerify = async (otpString: string): Promise<void> => {
        if (!email) {
            toast.error('Missing email');
            return;
        }
        setLoading(true);
        try {
            await verifyOTP({ email, otp: otpString });
            toast.success('OTP verified. You can now sign in.');
            router.push(routes.login);
        } catch (err: any) {
            const msg = err?.message || 'Invalid OTP. Please try again.';
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    const handleResend = async (): Promise<void> => {
        if (!email) {
            toast.error('Missing email');
            return;
        }
        try {
            const res = await requestOTP({ email });
            toast.success(res.message || `OTP resent to ${res.email || email}`);
        } catch (err: any) {
            toast.error(err?.message || 'Failed to resend OTP');
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-4">
            <div className="w-full max-w-md">
                <div className="mb-4 text-center">
                    <h2 className="text-xl font-semibold">Verify your email</h2>
                    <p className="text-sm text-gray-600">Enter the 6-digit code sent to <strong>{email || 'your email'}</strong>.</p>
                    {sentMessage && <p className="text-xs text-gray-500 mt-2">{sentMessage}</p>}
                </div>
                <OTPVerifyScreen
                    email={email}
                    onSubmit={handleVerify}
                    onResend={handleResend}
                    loading={loading}
                    error={''}
                    success={''}
                    submitLabel="Verify OTP"
                    inputIdPrefix="signup-otp"
                    otpExpiresInSeconds={600}
                />
            </div>
        </div>
    );
}
