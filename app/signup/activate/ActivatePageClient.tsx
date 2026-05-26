'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getCompanyActivationDetails, activateCompanyAccount, type CompanyActivationDetails } from '@/lib/api/companyRegistrations';
import { routes } from '@/lib/routes';
import { validateActivationPassword, ACTIVATION_PASSWORD_REQUIREMENTS } from '@/lib/utils/password';

function ActivateForm() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const token = searchParams.get('token') || '';

    const [details, setDetails] = useState<CompanyActivationDetails | null>(null);
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);
    const [loadingDetails, setLoadingDetails] = useState(true);
    const [passwordValidation, setPasswordValidation] = useState<ReturnType<typeof validateActivationPassword> | null>(null);

    useEffect(() => {
        if (!token) {
            setLoadingDetails(false);
            setError('Invalid activation link.');
            return;
        }

        let cancelled = false;
        setError('');
        setLoadingDetails(true);

        getCompanyActivationDetails(token)
            .then((data) => {
                if (!cancelled) setDetails(data);
            })
            .catch((err) => {
                if (!cancelled) {
                    setDetails(null);
                    setError(err instanceof Error ? err.message : 'Invalid activation link');
                }
            })
            .finally(() => {
                if (!cancelled) setLoadingDetails(false);
            });

        return () => {
            cancelled = true;
        };
    }, [token]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        const validation = validateActivationPassword(password);
        if (!validation.isValid) {
            setError(validation.message);
            setPasswordValidation(validation);
            return;
        }
        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }

        setLoading(true);
        try {
            const res = await activateCompanyAccount(token, password);
            setSuccess(res.message || 'Account activated successfully.');
            setTimeout(() => router.push(routes.login), 1200);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Activation failed.');
        } finally {
            setLoading(false);
        }
    };

    const readOnlyFieldClass =
        'w-full px-3 py-2.5 border border-gray-300 rounded-md bg-gray-100 text-gray-900 outline-none read-only:cursor-default';

    const inputClass =
        'w-full px-3 py-2.5 border border-gray-300 rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-primary focus:border-primary outline-none';

    const labelClass = 'text-sm font-medium text-gray-700';

    return (
        <div className="light">
            <div
                className="min-h-screen relative flex items-center justify-center p-4 overflow-auto"
                style={{
                    backgroundImage: 'url(/login-bg.jpg)',
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                }}
            >
                <div className="absolute inset-0 bg-linear-to-br from-primary/80 via-primary/70 to-chart-4/80" />

                <div className="relative z-10 w-full max-w-lg shadow-2xl border-0 bg-card/95 backdrop-blur-md rounded-lg animate-fade-in-scale my-6">
                    <div className="text-center pb-2 pt-8 px-8">
                        <div className="mx-auto mb-4 flex justify-center">
                            <img src="/logo.png" alt="Ezattain Logo" className="w-[200px]" />
                        </div>
                        <h1 className="text-2xl font-bold bg-linear-to-r from-primary to-chart-4 bg-clip-text text-transparent">
                            Activate Your Account
                        </h1>
                        <p className="text-muted-foreground mt-1 text-sm">
                            Your registration was approved. Set your password to complete signup.
                        </p>
                    </div>

                    <div className="pt-4 px-8 pb-8">
                        {error && (
                            <div className="mb-4 p-3 bg-destructive/10 border border-destructive/50 rounded-md text-destructive text-sm">
                                {error}
                            </div>
                        )}
                        {success && (
                            <div className="mb-4 p-3 bg-success/10 border border-success/50 rounded-md text-success text-sm">
                                {success}
                            </div>
                        )}

                        {loadingDetails ? (
                            <div className="py-10 text-center text-muted-foreground">Loading your details...</div>
                        ) : details ? (
                            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className={labelClass}>First Name</label>
                                        <input readOnly value={details.firstName} className={readOnlyFieldClass} />
                                    </div>
                                    <div>
                                        <label className={labelClass}>Last Name</label>
                                        <input readOnly value={details.lastName} className={readOnlyFieldClass} />
                                    </div>
                                </div>
                                <div>
                                    <label className={labelClass}>Email</label>
                                    <input readOnly value={details.email} className={readOnlyFieldClass} />
                                </div>
                                <div>
                                    <label className={labelClass}>Mobile Number</label>
                                    <input readOnly value={`${details.countryCode || '+1'} ${details.mobileNumber}`} className={readOnlyFieldClass} />
                                </div>
                                <div>
                                    <label className={labelClass}>Company Name</label>
                                    <input readOnly value={details.companyName} className={readOnlyFieldClass} />
                                </div>
                                <div>
                                    <label className={labelClass}>Company Address</label>
                                    <textarea readOnly value={details.companyAddress} rows={3} className={readOnlyFieldClass} />
                                </div>
                                <div className="grid grid-cols-3 gap-3">
                                    <div>
                                        <label className={labelClass}>Country</label>
                                        <input readOnly value={details.country} className={readOnlyFieldClass} />
                                    </div>
                                    <div>
                                        <label className={labelClass}>State</label>
                                        <input readOnly value={details.state} className={readOnlyFieldClass} />
                                    </div>
                                    <div>
                                        <label className={labelClass}>City</label>
                                        <input readOnly value={details.city} className={readOnlyFieldClass} />
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="password" className={labelClass}>
                                        Password <span className="text-red-500">*</span>
                                    </label>
                                    <ul className="mt-1 mb-2 space-y-1 text-xs text-muted-foreground">
                                        {ACTIVATION_PASSWORD_REQUIREMENTS.map((rule) => {
                                            const met =
                                                rule.startsWith('Password must be at least 8')
                                                    ? password.length >= 8
                                                    : rule.includes('uppercase')
                                                        ? /[A-Z]/.test(password)
                                                        : rule.includes('lowercase')
                                                            ? /[a-z]/.test(password)
                                                            : /[!@#$%^&*()_+\-=\[\]{}|;:,.<>?]/.test(password);
                                            return (
                                                <li
                                                    key={rule}
                                                    className={password ? (met ? 'text-green-600' : 'text-red-600') : ''}
                                                >
                                                    {password ? (met ? '✓' : '•') : '•'} {rule}
                                                </li>
                                            );
                                        })}
                                    </ul>
                                    <div className="relative">
                                        <input
                                            id="password"
                                            type={showPassword ? 'text' : 'password'}
                                            value={password}
                                            onChange={(e) => {
                                                setPassword(e.target.value);
                                                setPasswordValidation(
                                                    e.target.value ? validateActivationPassword(e.target.value) : null,
                                                );
                                            }}
                                            className={inputClass}
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                                        >
                                            {showPassword ? 'Hide' : 'Show'}
                                        </button>
                                    </div>
                                    {passwordValidation && !passwordValidation.isValid && (
                                        <ul className="mt-2 text-sm text-red-600 list-disc list-inside">
                                            {passwordValidation.errors.map((item) => (
                                                <li key={item}>{item}</li>
                                            ))}
                                        </ul>
                                    )}
                                </div>

                                <div>
                                    <label htmlFor="confirmPassword" className={labelClass}>
                                        Confirm Password <span className="text-red-500">*</span>
                                    </label>
                                    <div className="relative">
                                        <input
                                            id="confirmPassword"
                                            type={showConfirmPassword ? 'text' : 'password'}
                                            value={confirmPassword}
                                            onChange={(e) => setConfirmPassword(e.target.value)}
                                            className={inputClass}
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                                        >
                                            {showConfirmPassword ? 'Hide' : 'Show'}
                                        </button>
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full h-11 bg-linear-to-r from-primary to-chart-4 hover:from-primary/90 hover:to-chart-4/90 text-primary-foreground font-semibold rounded-md shadow-lg disabled:opacity-50"
                                >
                                    {loading ? 'Activating...' : 'Complete Signup'}
                                </button>
                            </form>
                        ) : null}

                        <p className="text-center text-sm text-muted-foreground pt-4">
                            Already activated?{' '}
                            <Link href={routes.login} className="text-primary hover:underline font-medium">
                                Login
                            </Link>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function ActivatePageClient() {
    return (
        <Suspense fallback={<div className="min-h-screen flex items-center justify-center">Loading...</div>}>
            <ActivateForm />
        </Suspense>
    );
}
