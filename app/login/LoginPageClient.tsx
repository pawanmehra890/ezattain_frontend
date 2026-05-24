'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { routes, companyNeedsPlanSelection } from '@/lib/routes';
import { requestCompanyLoginOTP, verifyLoginOTP } from '@/lib/api/auth';
import { getShelters, type Shelter } from '@/lib/api/shelters';
import OTPVerifyScreen from '@/components/OTPVerifyScreen';
import PhoneInput, { isValidPhoneNumber } from 'react-phone-number-input';
import 'react-phone-number-input/style.css';
import { Building2, MapPin, Phone, Mail, ChevronRight, Search } from 'lucide-react';

type Step = 'credentials' | 'otp' | 'select-facility';
type LoginMethod = 'email' | 'mobile';

export default function LoginPage() {
    const [step, setStep] = useState<Step>('credentials');
    const [loginMethod, setLoginMethod] = useState<LoginMethod>('email');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState<string | undefined>(undefined);
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [role, setRole] = useState('company');
    const [otpChannel, setOtpChannel] = useState<'email' | 'sms'>('email');
    const [otpDestination, setOtpDestination] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);

    // Facility selection state
    const [shelters, setShelters] = useState<Shelter[]>([]);
    const [shelterSearch, setShelterSearch] = useState('');
    const [isFetchingShelters, setIsFetchingShelters] = useState(false);
    // Pending login data — held until shelter is selected
    const [pendingToken, setPendingToken] = useState<string | null>(null);
    const [pendingUser, setPendingUser] = useState<any>(null);

    const { loginDirect, selectCompanyShelter, isAuthenticated, isLoading, user } = useAuth();
    const router = useRouter();

    useEffect(() => {
        if (!isLoading && isAuthenticated) {
            if (companyNeedsPlanSelection(user)) {
                router.replace(routes.companySelectPlan);
            } else {
                router.replace(routes.dashboard);
            }
        }
    }, [isAuthenticated, isLoading, router, user]);

    // Fetch shelters after company credentials are verified, before completing login
    const fetchAndHandleShelters = async (token: string, apiUser: any) => {
        if (companyNeedsPlanSelection(apiUser)) {
            const ok = await loginDirect(token, apiUser);
            if (ok) router.replace(routes.companySelectPlan);
            return;
        }

        setIsFetchingShelters(true);
        try {
            // Temporarily store token so axiosInstance can use it for the shelters call
            if (typeof window !== 'undefined') {
                localStorage.setItem('access_token', token);
            }
            const res = await getShelters({ noPagination: true, requireCredentials: true });
            const raw = res.data?.data as any;
            const list: Shelter[] = Array.isArray(raw)
                ? raw
                : raw && typeof raw === 'object' && 'data' in raw
                    ? raw.data
                    : raw ? [raw] : [];
            const active = list.filter((s) => s.isActive !== false);

            if (active.length === 0) {
                // No facilities yet — login without shelter, go to My Facilities page
                const ok = await loginDirect(token, apiUser);
                if (ok) router.replace(routes.companyShelters);
            } else {
                // One or more shelters — auto-select the first, go straight to dashboard
                // User can switch facility at any time via the header dropdown
                const s = active[0];
                const ok = await loginDirect(token, { ...apiUser, shelterId: s._id, shelterName: s.name, shelterCode: s.code });
                if (ok) {
                    selectCompanyShelter({ id: s._id, name: s.name, code: s.code });
                    router.replace(routes.dashboard);
                }
            }
        } catch {
            // Fallback: complete login without shelter selection
            const ok = await loginDirect(token, apiUser);
            if (ok) router.replace(routes.dashboard);
        } finally {
            setIsFetchingShelters(false);
        }
    };

    // Step 1: Email/Mobile + Password → send OTP
    const handleContinue = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        if (loginMethod === 'email' && !email.trim()) {
            setError('Email address is required.');
            return;
        }
        if (loginMethod === 'mobile') {
            if (!phone) {
                setError('Mobile number is required.');
                return;
            }
            if (!isValidPhoneNumber(phone)) {
                setError('Please enter a valid mobile number.');
                return;
            }
        }
        if (!password) {
            setError('Password is required.');
            return;
        }

        setLoading(true);
        try {
            const payload =
                loginMethod === 'email'
                    ? { loginMethod: 'email' as const, email: email.trim(), password }
                    : { loginMethod: 'mobile' as const, mobileNumber: phone!, password };

            const res = await requestCompanyLoginOTP(payload);
            if ((res as any).mfaEnabled === false && (res as any).access_token) {
                const token = (res as any).access_token;
                const apiUser = (res as any).user;
                await fetchAndHandleShelters(token, apiUser);
            } else {
                const channel = res.channel || (loginMethod === 'mobile' ? 'sms' : 'email');
                setOtpChannel(channel);
                setOtpDestination(
                    channel === 'sms'
                        ? (res.mobileNumber || phone || '')
                        : (res.email || email.trim()),
                );
                setEmail(res.email || email.trim());
                setRole(res.role || 'company');
                setSuccess(
                    channel === 'sms'
                        ? 'OTP sent to your mobile. Enter it below.'
                        : 'OTP sent to your email. Enter it below.',
                );
                setStep('otp');
            }
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Invalid credentials.';
            setError(message);
        } finally {
            setLoading(false);
        }
    };

    // Step 2: OTP verified
    const handleVerifyOTP = async (otpString: string) => {
        setError('');
        setSuccess('');
        setLoading(true);
        try {
            const data = await verifyLoginOTP({ email, otp: otpString, role: 'company' });
            await fetchAndHandleShelters(data.access_token, data.user);
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Invalid OTP. Please try again.';
            setError(message);
        } finally {
            setLoading(false);
        }
    };

    // Step 3: Shelter selected from popup
    const handleShelterSelect = async (shelter: Shelter) => {
        if (!pendingToken || !pendingUser) return;
        setLoading(true);
        try {
            const ok = await loginDirect(pendingToken, {
                ...pendingUser,
                shelterId: shelter._id,
                shelterName: shelter.name,
                shelterCode: shelter.code,
            });
            if (ok) {
                selectCompanyShelter({ id: shelter._id, name: shelter.name, code: shelter.code });
                router.replace(routes.dashboard);
            }
        } finally {
            setLoading(false);
        }
    };

    const handleBack = () => {
        setStep('credentials');
        setError('');
        setSuccess('');
    };

    const handleResendOTP = async () => {
        setError('');
        setSuccess('');
        setLoading(true);
        try {
            const payload =
                loginMethod === 'email'
                    ? { loginMethod: 'email' as const, email: email.trim(), password }
                    : { loginMethod: 'mobile' as const, mobileNumber: phone!, password };
            const res = await requestCompanyLoginOTP(payload);
            setSuccess(
                (res.channel || loginMethod) === 'sms'
                    ? 'OTP resent to your mobile.'
                    : 'OTP resent to your email.',
            );
        } catch (err) {
            const message = err instanceof Error ? err.message : 'Failed to resend OTP.';
            setError(message);
        } finally {
            setLoading(false);
        }
    };

    const filteredShelters = shelters.filter((s) =>
        !shelterSearch.trim() ||
        s.name.toLowerCase().includes(shelterSearch.toLowerCase()) ||
        s.city?.toLowerCase().includes(shelterSearch.toLowerCase()) ||
        s.code?.toLowerCase().includes(shelterSearch.toLowerCase())
    );

    if (isLoading) {
        return (
            <div className="light" data-force-theme="light">
                <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-primary/20 via-primary/30 to-chart-4/20">
                    <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
                        <p className="mt-4 text-foreground">Loading...</p>
                    </div>
                </div>
            </div>
        );
    }

    if (isAuthenticated) return null;

    return (
        <div className="light">
            <div className="min-h-screen relative flex items-center justify-center p-4 overflow-auto scrollbar-thin" style={{ backgroundImage: 'url(/login-bg.jpg)', backgroundSize: 'cover', backgroundPosition: 'center' }}>
                <div className="absolute inset-0 bg-linear-to-br from-primary/80 via-primary/70 to-chart-4/80" />

                {/* ── Facility picker modal overlay ── */}
                {step === 'select-facility' && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                        <div className="w-full max-w-lg bg-card rounded-2xl shadow-2xl overflow-hidden animate-fade-in-scale">
                            {/* Modal header */}
                            <div className="flex items-center justify-between px-6 py-5 border-b border-border">
                                <div className="flex items-center gap-3">
                                    <div className="w-9 h-9 rounded-xl bg-[#ff2d78]/10 flex items-center justify-center">
                                        <Building2 className="w-5 h-5 text-[#ff2d78]" />
                                    </div>
                                    <div>
                                        <h2 className="text-base font-semibold text-foreground">Select a Facility</h2>
                                        <p className="text-xs text-muted-foreground">Choose which facility to manage</p>
                                    </div>
                                </div>
                            </div>

                            {/* Search */}
                            <div className="px-6 pt-4 pb-2">
                                <div className="relative">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                    <input
                                        type="text"
                                        placeholder="Search by name, city or code..."
                                        value={shelterSearch}
                                        onChange={(e) => setShelterSearch(e.target.value)}
                                        className="w-full pl-9 pr-4 py-2 rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-[#ff2d78]/40 text-sm"
                                    />
                                </div>
                            </div>

                            {/* Shelter list */}
                            <div className="px-6 pb-6 max-h-[380px] overflow-y-auto space-y-2 mt-2">
                                {isFetchingShelters ? (
                                    <div className="flex justify-center py-10">
                                        <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-[#ff2d78]" />
                                    </div>
                                ) : filteredShelters.length === 0 ? (
                                    <p className="text-center py-10 text-sm text-muted-foreground">
                                        {shelterSearch ? 'No facilities match your search.' : 'No facilities found.'}
                                    </p>
                                ) : (
                                    filteredShelters.map((shelter) => (
                                        <button
                                            key={shelter._id}
                                            onClick={() => handleShelterSelect(shelter)}
                                            disabled={loading}
                                            className="w-full flex items-center gap-3 p-3.5 rounded-xl border border-border bg-background hover:border-[#ff2d78]/60 hover:bg-[#ff2d78]/5 transition-all text-left group disabled:opacity-60"
                                        >
                                            <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-[#ff2d78]/10 flex items-center justify-center">
                                                {shelter.logo ? (
                                                    <img src={shelter.logo} alt={shelter.name} className="w-8 h-8 rounded-lg object-cover" />
                                                ) : (
                                                    <Building2 className="w-5 h-5 text-[#ff2d78]" />
                                                )}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="font-medium text-sm text-foreground truncate">{shelter.name}</span>
                                                    <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded font-mono flex-shrink-0">{shelter.code}</span>
                                                </div>
                                                {(shelter.city || shelter.state) && (
                                                    <span className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                                                        <MapPin className="w-3 h-3" />
                                                        {[shelter.city, shelter.state].filter(Boolean).join(', ')}
                                                    </span>
                                                )}
                                            </div>
                                            <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-[#ff2d78] transition-colors flex-shrink-0" />
                                        </button>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* ── Login card ── */}
                <div className="relative z-10 w-full max-w-md shadow-2xl border-0 bg-card/95 backdrop-blur-md rounded-lg animate-fade-in-scale">
                    <div className="text-center pb-2 pt-8 px-8">
                        {step === 'otp' && (
                            <button
                                type="button"
                                onClick={handleBack}
                                className="absolute left-6 top-6 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                            >
                                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                                </svg>
                            </button>
                        )}
                        <div className="mx-auto mb-4 flex justify-center">
                            <img src="./logo.png" alt="Facility Logo" className="w-[250px]" />
                        </div>
                        {step === 'otp' ? (
                            <>
                                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-linear-to-br from-success to-chart-3 shadow-lg">
                                    <svg className="h-8 w-8 text-primary-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                    </svg>
                                </div>
                                <h1 className="text-2xl font-bold bg-linear-to-r from-primary to-chart-4 bg-clip-text text-transparent">Verify OTP</h1>
                                <p className="text-muted-foreground mt-1 text-sm">
                                    We&apos;ve sent a 6-digit code to {otpDestination || email}
                                </p>
                            </>
                        ) : (
                            <>
                                <div className="flex items-center justify-center gap-2 mb-2">
                                    <svg className="h-4 w-4 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                                    </svg>
                                    <span className="text-xs font-semibold tracking-widest uppercase text-primary">Company Portal</span>
                                </div>
                                <h1 className="text-2xl font-bold bg-linear-to-r from-primary to-chart-4 bg-clip-text text-transparent">Company Login</h1>
                                <p className="text-muted-foreground mt-1 text-sm">Sign in with email or mobile.</p>
                            </>
                        )}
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

                        {step === 'credentials' && (
                            <form onSubmit={handleContinue} className="space-y-5">
                                {/* Email / Mobile tabs */}
                                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-muted/60">
                                    <button
                                        type="button"
                                        onClick={() => setLoginMethod('email')}
                                        className={`flex items-center justify-center gap-2 py-2.5 rounded-md text-sm font-medium transition-all ${
                                            loginMethod === 'email'
                                                ? 'bg-white text-gray-900 shadow-sm'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        <Mail className="w-4 h-4" />
                                        Email
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setLoginMethod('mobile')}
                                        className={`flex items-center justify-center gap-2 py-2.5 rounded-md text-sm font-medium transition-all ${
                                            loginMethod === 'mobile'
                                                ? 'bg-white text-gray-900 shadow-sm'
                                                : 'text-muted-foreground hover:text-foreground'
                                        }`}
                                    >
                                        <Phone className="w-4 h-4" />
                                        Mobile
                                    </button>
                                </div>

                                {loginMethod === 'email' ? (
                                    <div className="space-y-2">
                                        <label htmlFor="email" className="text-sm font-medium text-gray-700">Email Address</label>
                                        <div className="relative">
                                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                            <input
                                                id="email"
                                                type="email"
                                                placeholder="company@example.com"
                                                value={email}
                                                onChange={(e) => setEmail(e.target.value)}
                                                className="w-full pl-10 h-11 px-4 py-2 border border-input rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-primary outline-none transition-all"
                                                required
                                            />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        <label htmlFor="phone" className="text-sm font-medium text-gray-700">Mobile Number</label>
                                        <style>{`
                                            input#login-phone {
                                                width: 100%;
                                                padding-left: 2.5rem;
                                                height: 2.75rem;
                                                border: 1px solid hsl(var(--input));
                                                border-radius: 0.375rem;
                                                background: white;
                                                color: #111827;
                                                outline: none;
                                            }
                                            input#login-phone:focus {
                                                border-color: hsl(var(--primary));
                                                box-shadow: 0 0 0 2px hsl(var(--primary) / 0.4);
                                            }
                                        `}</style>
                                        <PhoneInput
                                            international
                                            defaultCountry="US"
                                            id="login-phone"
                                            value={phone}
                                            onChange={setPhone}
                                            placeholder="Mobile"
                                            className="w-full"
                                            withCountryCallingCode
                                            countryCallingCodeEditable={false}
                                        />
                                    </div>
                                )}

                                <div className="space-y-2">
                                    <label htmlFor="password" className="text-sm font-medium text-gray-700">Password</label>
                                    <div className="relative">
                                        <svg className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                        </svg>
                                        <input
                                            id="password"
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder="••••••••"
                                            value={password}
                                            onChange={(e) => setPassword(e.target.value)}
                                            className="w-full pl-10 pr-10 h-11 px-4 py-2 border border-input rounded-md bg-white text-gray-900 focus:ring-2 focus:ring-primary outline-none transition-all"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setShowPassword(!showPassword)}
                                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
                                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                                        >
                                            {showPassword ? (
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

                                <div className="flex justify-end text-sm">
                                    <Link href={routes.forgotPassword} className="text-primary hover:underline font-medium">
                                        Forgot password?
                                    </Link>
                                </div>

                                <button
                                    type="submit"
                                    disabled={loading || isFetchingShelters}
                                    className="w-full h-11 bg-linear-to-r from-primary to-chart-4 hover:from-primary/90 hover:to-chart-4/90 text-primary-foreground font-semibold rounded-md shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {loading || isFetchingShelters ? 'Please wait...' : 'Continue'}
                                </button>
                                <div className="mt-6 text-center text-sm text-muted-foreground space-y-2">
                                    <p>Don&apos;t have an account? <Link href="/signup" className="text-primary hover:underline font-medium">Register Company</Link></p>
                                    <p>Admin? <Link href={routes.adminLogin} className="text-primary hover:underline font-medium">Login as Admin</Link></p>
                                </div>
                            </form>
                        )}

                        {step === 'otp' && (
                            <OTPVerifyScreen
                                email={email}
                                destinationLabel={otpDestination}
                                onSubmit={handleVerifyOTP}
                                onResend={handleResendOTP}
                                onBack={handleBack}
                                loading={loading}
                                error={error}
                                success={success}
                                submitLabel="Continue"
                                inputIdPrefix="login-otp"
                                otpExpiresInSeconds={120}
                            />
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
