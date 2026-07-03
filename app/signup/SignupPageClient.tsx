'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { sendCompanyRegistrationOtp, registerCompanyRequest } from '@/lib/api/companyRegistrations';
import { getCountries, getStatesByCountry, type Country, type State } from '@/lib/api/geo';
import { routes } from '@/lib/routes';
import OTPVerifyScreen from '@/components/OTPVerifyScreen';
import SearchablePhoneDropdown from '@/components/SearchablePhoneDropdown';
import { formatPersonNameInput } from '@/lib/utils/nameValidation';

const requiredMark = <span className="text-red-500">*</span>;

type Step = 'form' | 'otp';

export default function SignupPageClient() {
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [email, setEmail] = useState('');
    const [phoneCode, setPhoneCode] = useState('+1');
    const [phone, setPhone] = useState('');
    const [companyName, setCompanyName] = useState('');
    const [companyAddress, setCompanyAddress] = useState('');
    const [country, setCountry] = useState('');
    const [state, setState] = useState('');
    const [city, setCity] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [step, setStep] = useState<Step>('form');

    const [geoCountries, setGeoCountries] = useState<Country[]>([]);
    const [geoStates, setGeoStates] = useState<State[]>([]);
    const [isLoadingGeoStates, setIsLoadingGeoStates] = useState(false);

    useEffect(() => {
        getCountries().then((res) => {
            if (res.data) setGeoCountries(res.data);
        });
    }, []);

    const handleCountryChange = (selectedName: string) => {
        setCountry(selectedName);
        setState('');
        setGeoStates([]);
        const matched = geoCountries.find((c) => c.name === selectedName);
        if (!matched) return;
        setIsLoadingGeoStates(true);
        getStatesByCountry(matched.id).then((res) => {
            if (res.data) setGeoStates(res.data);
            setIsLoadingGeoStates(false);
        });
    };

    const validate = (): string | null => {
        if (!firstName.trim()) return 'First name is required.';
        if (!lastName.trim()) return 'Last name is required.';
        if (!email.trim()) return 'Email is required.';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Please enter a valid email address.';
        if (!phone.trim()) return 'Mobile number is required.';
        const digits = phone.replace(/\D/g, '');
        if (digits.length !== 10) return 'Please enter a valid 10-digit mobile number.';
        if (!companyName.trim()) return 'Company name is required.';
        if (!companyAddress.trim()) return 'Company address is required.';
        if (!country.trim()) return 'Country is required.';
        if (!state.trim()) return 'State is required.';
        if (!city.trim()) return 'City is required.';
        return null;
    };

    const buildPayload = () => ({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        mobileNumber: phone.replace(/\D/g, ''),
        countryCode: phoneCode,
        companyName: companyName.trim(),
        companyAddress: companyAddress.trim(),
        country: country.trim(),
        state: state.trim(),
        city: city.trim(),
    });

    const handleSendOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        const validationError = validate();
        if (validationError) {
            setError(validationError);
            return;
        }

        setLoading(true);
        try {
            const response = await sendCompanyRegistrationOtp(buildPayload());
            setSuccess(response.message || 'OTP sent to your mobile number.');
            setStep('otp');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to send OTP. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyOtp = async (otpString: string) => {
        setError('');
        setSuccess('');
        setLoading(true);
        try {
            const response = await registerCompanyRequest({ ...buildPayload(), otp: otpString });
            setSuccess(response.message);
            setSubmitted(true);
            setStep('form');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Registration failed. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const handleResendOtp = async () => {
        setError('');
        setSuccess('');
        setLoading(true);
        try {
            const response = await sendCompanyRegistrationOtp(buildPayload());
            setSuccess(response.message || 'OTP resent to your mobile number.');
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to resend OTP.');
        } finally {
            setLoading(false);
        }
    };

    const handleBackToForm = () => {
        setStep('form');
        setError('');
        setSuccess('');
    };

    const inputClass =
        'w-full px-3 py-2.5 border border-input rounded-md bg-card text-foreground focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all';

    const selectClass = inputClass;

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

                <div className="relative z-10 w-full max-w-2xl shadow-2xl border-0 bg-card/95 backdrop-blur-md rounded-lg animate-fade-in-scale my-6">
                    <div className="text-center pb-2 pt-8 px-8 relative">
                        {step === 'otp' && (
                            <button
                                type="button"
                                onClick={handleBackToForm}
                                className="absolute left-6 top-6 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                                aria-label="Back to registration form"
                            >
                                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                                </svg>
                            </button>
                        )}
                        <div className="mx-auto mb-4 flex justify-center">
                            <img src="/logo.png" alt="Ezattain Logo" className="w-[200px]" />
                        </div>
                        <p className="text-xs text-muted-foreground mb-2">Easy Attendance and Time Management</p>
                        <h1 className="text-2xl font-bold bg-linear-to-r from-primary to-chart-4 bg-clip-text text-transparent">
                            {step === 'otp' ? 'Verify Mobile OTP' : 'Register Your Company'}
                        </h1>
                        <p className="text-muted-foreground mt-2 text-sm">
                            {step === 'otp'
                                ? `Enter the 6-digit code sent to ${phoneCode}${phone || 'your mobile number'}.`
                                : 'Submit your details. An admin will review and approve your request.'}
                        </p>
                    </div>

                    <div className="pt-2 px-8 pb-8">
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

                        {submitted ? (
                            <div className="text-center py-8 space-y-4">
                                <p className="text-foreground">
                                    Thank you for registering. You will receive an email with an activation link once an admin approves your request.
                                </p>
                                <Link href={routes.login} className="inline-block text-primary hover:underline font-medium">
                                    Back to Login
                                </Link>
                            </div>
                        ) : step === 'otp' ? (
                            <OTPVerifyScreen
                                email={email}
                                destinationLabel={phoneCode + phone}
                                onSubmit={handleVerifyOtp}
                                onResend={handleResendOtp}
                                onBack={handleBackToForm}
                                loading={loading}
                                error={error}
                                success={success}
                                submitLabel="Verify & Submit"
                                inputIdPrefix="signup-otp"
                                otpExpiresInSeconds={120}
                            />
                        ) : (
                            <form onSubmit={handleSendOtp} className="space-y-4" noValidate>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div>
                                        <label htmlFor="firstName" className="text-sm font-medium">
                                            First Name {requiredMark}
                                        </label>
                                        <input id="firstName" type="text" value={firstName} onChange={(e) => setFirstName(formatPersonNameInput(e.target.value))} className={inputClass} required />
                                    </div>
                                    <div>
                                        <label htmlFor="lastName" className="text-sm font-medium">
                                            Last Name {requiredMark}
                                        </label>
                                        <input id="lastName" type="text" value={lastName} onChange={(e) => setLastName(formatPersonNameInput(e.target.value))} className={inputClass} required />
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="email" className="text-sm font-medium">
                                        Email {requiredMark}
                                    </label>
                                    <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} required />
                                </div>

                                <style>{`
                                    input#phone {
                                        width: 100%;
                                        padding-left: 2.5rem;
                                        height: 2.75rem;
                                        border: 1px solid hsl(var(--input));
                                        border-radius: 0.375rem;
                                        background: hsl(var(--card));
                                        color: hsl(var(--foreground));
                                        outline: none;
                                    }
                                    input#phone:focus {
                                        border-color: hsl(var(--primary));
                                        box-shadow: 0 0 0 2px hsl(var(--primary) / 0.4);
                                    }
                                `}</style>
                                <div>
                                    <label htmlFor="phone" className="text-sm font-medium">
                                        Mobile Number {requiredMark}
                                    </label>
                                    <div className="flex gap-2">
                                        <SearchablePhoneDropdown
                                            value={phoneCode}
                                            onChange={(code) => setPhoneCode(code)}
                                            className="w-40 sm:w-48 px-3 py-2.5 border border-input rounded-md bg-card text-foreground focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all cursor-pointer text-left flex items-center justify-between"
                                        />
                                        <input
                                            id="phone"
                                            type="text"
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                            placeholder="Enter mobile number"
                                            className={`${inputClass} flex-1`}
                                            required
                                        />
                                    </div>
                                </div>

                                <div>
                                    <label htmlFor="companyName" className="text-sm font-medium">
                                        Company Name {requiredMark}
                                    </label>
                                    <input id="companyName" type="text" value={companyName} onChange={(e) => setCompanyName(e.target.value)} className={inputClass} required />
                                </div>

                                <div>
                                    <label htmlFor="companyAddress" className="text-sm font-medium">
                                        Company Address {requiredMark}
                                    </label>
                                    <textarea
                                        id="companyAddress"
                                        value={companyAddress}
                                        onChange={(e) => setCompanyAddress(e.target.value)}
                                        rows={3}
                                        className={inputClass}
                                        required
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <label htmlFor="country" className="text-sm font-medium">
                                            Country {requiredMark}
                                        </label>
                                        <select
                                            id="country"
                                            value={country}
                                            onChange={(e) => handleCountryChange(e.target.value)}
                                            className={selectClass}
                                            required
                                        >
                                            <option value="">— Select Country —</option>
                                            {geoCountries.map((c) => (
                                                <option key={c.id} value={c.name}>{c.name}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label htmlFor="state" className="text-sm font-medium">
                                            State {requiredMark}
                                        </label>
                                        {isLoadingGeoStates ? (
                                            <div className={`${selectClass} text-muted-foreground flex items-center gap-2`}>
                                                <span className="w-3 h-3 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                                                Loading states...
                                            </div>
                                        ) : geoStates.length > 0 ? (
                                            <select
                                                id="state"
                                                value={state}
                                                onChange={(e) => setState(e.target.value)}
                                                className={selectClass}
                                                required
                                            >
                                                <option value="">— Select State —</option>
                                                {geoStates.map((s) => (
                                                    <option key={s.id} value={s.name}>{s.name}</option>
                                                ))}
                                            </select>
                                        ) : (
                                            <input
                                                id="state"
                                                type="text"
                                                value={state}
                                                onChange={(e) => setState(e.target.value)}
                                                className={inputClass}
                                                placeholder={country ? 'Enter state' : 'Select country first'}
                                                disabled={!country}
                                                required
                                            />
                                        )}
                                    </div>
                                    <div>
                                        <label htmlFor="city" className="text-sm font-medium">
                                            City {requiredMark}
                                        </label>
                                        <input id="city" type="text" value={city} onChange={(e) => setCity(e.target.value)} className={inputClass} required />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full h-11 bg-linear-to-r from-primary to-chart-4 hover:from-primary/90 hover:to-chart-4/90 text-primary-foreground font-semibold rounded-md shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed mt-2"
                                >
                                    {loading ? 'Sending OTP...' : 'Continue'}
                                </button>

                                <p className="text-center text-sm text-muted-foreground pt-1">
                                    Already registered?{' '}
                                    <Link href={routes.login} className="text-primary hover:underline font-medium">
                                        Login
                                    </Link>
                                </p>
                            </form>
                        )}
                    </div>
                </div>

                <div className="absolute bottom-4 left-4 right-4 text-center text-primary-foreground/80 text-sm z-10">
                    © {new Date().getFullYear()} Ezattain Management System. All rights reserved.
                </div>
            </div>
        </div>
    );
}
