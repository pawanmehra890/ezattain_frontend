'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { sendCompanyRegistrationOtp, registerCompanyRequest } from '@/lib/api/companyRegistrations';
import { getCountries, getStatesByCountry, type Country, type State } from '@/lib/api/geo';
import { routes } from '@/lib/routes';
import OTPVerifyScreen from '@/components/OTPVerifyScreen';

const requiredMark = <span className="text-red-500">*</span>;

type Step = 'form' | 'otp';

const COUNTRY_CODES = [
  { code: '+1', flag: '🇺🇸', name: 'United States' },
  { code: '+1', flag: '🇨🇦', name: 'Canada' },
  { code: '+91', flag: '🇮🇳', name: 'India' },
  { code: '+44', flag: '🇬🇧', name: 'United Kingdom' },
  { code: '+61', flag: '🇦🇺', name: 'Australia' },
  { code: '+971', flag: '🇦🇪', name: 'United Arab Emirates' },
  { code: '+55', flag: '🇧🇷', name: 'Brazil' },
  { code: '+86', flag: '🇨🇳', name: 'China' },
  { code: '+33', flag: '🇫🇷', name: 'France' },
  { code: '+49', flag: '🇩🇪', name: 'Germany' },
  { code: '+39', flag: '🇮🇹', name: 'Italy' },
  { code: '+81', flag: '🇯🇵', name: 'Japan' },
  { code: '+52', flag: '🇲🇽', name: 'Mexico' },
  { code: '+7', flag: '🇷🇺', name: 'Russia' },
  { code: '+27', flag: '🇿🇦', name: 'South Africa' },
  { code: '+34', flag: '🇪🇸', name: 'Spain' },
  { code: '+41', flag: '🇨🇭', name: 'Switzerland' },
  { code: '+90', flag: '🇹🇷', name: 'Turkey' },
  { code: '+54', flag: '🇦🇷', name: 'Argentina' },
  { code: '+43', flag: '🇦🇹', name: 'Austria' },
  { code: '+32', flag: '🇧🇪', name: 'Belgium' },
  { code: '+56', flag: '🇨🇱', name: 'Chile' },
  { code: '+57', flag: '🇨🇴', name: 'Colombia' },
  { code: '+385', flag: '🇭🇷', name: 'Croatia' },
  { code: '+420', flag: '🇨🇿', name: 'Czech Republic' },
  { code: '+45', flag: '🇩🇰', name: 'Denmark' },
  { code: '+20', flag: '🇪🇬', name: 'Egypt' },
  { code: '+358', flag: '🇫🇮', name: 'Finland' },
  { code: '+30', flag: '🇬🇷', name: 'Greece' },
  { code: '+852', flag: '🇭🇰', name: 'Hong Kong' },
  { code: '+36', flag: '🇭🇺', name: 'Hungary' },
  { code: '+62', flag: '🇮🇩', name: 'Indonesia' },
  { code: '+353', flag: '🇮🇪', name: 'Ireland' },
  { code: '+972', flag: '🇮🇱', name: 'Israel' },
  { code: '+60', flag: '🇲🇾', name: 'Malaysia' },
  { code: '+31', flag: '🇳🇱', name: 'Netherlands' },
  { code: '+64', flag: '🇳🇿', name: 'New Zealand' },
  { code: '+47', flag: '🇳🇴', name: 'Norway' },
  { code: '+63', flag: '🇵🇭', name: 'Philippines' },
  { code: '+48', flag: '🇵🇱', name: 'Poland' },
  { code: '+351', flag: '🇵🇹', name: 'Portugal' },
  { code: '+65', flag: '🇸🇬', name: 'Singapore' },
  { code: '+82', flag: '🇰🇷', name: 'South Korea' },
  { code: '+46', flag: '🇸🇪', name: 'Sweden' },
  { code: '+66', flag: '🇹🇭', name: 'Thailand' },
  { code: '+380', flag: '🇺🇦', name: 'Ukraine' },
  { code: '+58', flag: '🇻🇪', name: 'Venezuela' },
  { code: '+84', flag: '🇻🇳', name: 'Vietnam' },
  { code: '+93', flag: '🇦🇫', name: 'Afghanistan' },
  { code: '+355', flag: '🇦🇱', name: 'Albania' },
  { code: '+213', flag: '🇩🇿', name: 'Algeria' },
  { code: '+376', flag: '🇦🇩', name: 'Andorra' },
  { code: '+244', flag: '🇦🇴', name: 'Angola' },
  { code: '+1-264', flag: '🇦🇮', name: 'Anguilla' },
  { code: '+1-268', flag: '🇦🇬', name: 'Antigua and Barbuda' },
  { code: '+374', flag: '🇦🇲', name: 'Armenia' },
  { code: '+297', flag: '🇦🇼', name: 'Aruba' },
  { code: '+994', flag: '🇦🇿', name: 'Azerbaijan' },
  { code: '+1-242', flag: '🇧🇸', name: 'Bahamas' },
  { code: '+973', flag: '🇧🇭', name: 'Bahrain' },
  { code: '+880', flag: '🇧🇩', name: 'Bangladesh' },
  { code: '+1-246', flag: '🇧🇧', name: 'Barbados' },
  { code: '+375', flag: '🇧🇾', name: 'Belarus' },
  { code: '+501', flag: '🇧🇿', name: 'Belize' },
  { code: '+229', flag: '🇧🇯', name: 'Benin' },
  { code: '+1-441', flag: '🇧🇲', name: 'Bermuda' },
  { code: '+975', flag: '🇧🇹', name: 'Bhutan' },
  { code: '+591', flag: '🇧🇴', name: 'Bolivia' },
  { code: '+387', flag: '🇧🇦', name: 'Bosnia and Herzegovina' },
  { code: '+267', flag: '🇧🇼', name: 'Botswana' },
  { code: '+1-284', flag: '🇻🇬', name: 'British Virgin Islands' },
  { code: '+673', flag: '🇧🇳', name: 'Brunei' },
  { code: '+359', flag: '🇧🇬', name: 'Bulgaria' },
  { code: '+226', flag: '🇧🇫', name: 'Burkina Faso' },
  { code: '+257', flag: '🇧🇮', name: 'Burundi' },
  { code: '+855', flag: '🇰🇭', name: 'Cambodia' },
  { code: '+237', flag: '🇨🇲', name: 'Cameroon' },
  { code: '+238', flag: '🇨🇻', name: 'Cape Verde' },
  { code: '+1-345', flag: '🇰🇾', name: 'Cayman Islands' },
  { code: '+236', flag: '🇨🇫', name: 'Central African Republic' },
  { code: '+235', flag: '🇹🇩', name: 'Chad' },
  { code: '+243', flag: '🇨🇩', name: 'DR Congo' },
  { code: '+242', flag: '🇨🇬', name: 'Republic of the Congo' },
  { code: '+506', flag: '🇨🇷', name: 'Costa Rica' },
  { code: '+225', flag: '🇨🇮', name: 'Ivory Coast' },
  { code: '+53', flag: '🇨🇺', name: 'Cuba' },
  { code: '+357', flag: '🇨🇾', name: 'Cyprus' },
  { code: '+253', flag: '🇩🇯', name: 'Djibouti' },
  { code: '+1-767', flag: '🇩🇲', name: 'Dominica' },
  { code: '+1-809', flag: '🇩🇴', name: 'Dominican Republic' },
  { code: '+593', flag: '🇪🇨', name: 'Ecuador' },
  { code: '+503', flag: '🇸🇻', name: 'El Salvador' },
  { code: '+240', flag: '🇬🇶', name: 'Equatorial Guinea' },
  { code: '+291', flag: '🇪🇷', name: 'Eritrea' },
  { code: '+372', flag: '🇪🇪', name: 'Estonia' },
  { code: '+251', flag: '🇪🇹', name: 'Ethiopia' },
  { code: '+679', flag: '🇫🇯', name: 'Fiji' },
  { code: '+594', flag: '🇬🇫', name: 'French Guiana' },
  { code: '+241', flag: '🇬🇦', name: 'Gabon' },
  { code: '+220', flag: '🇬🇲', name: 'Gambia' },
  { code: '+995', flag: '🇬🇪', name: 'Georgia' },
  { code: '+233', flag: '🇬🇭', name: 'Ghana' },
  { code: '+350', flag: '🇬🇮', name: 'Gibraltar' },
  { code: '+1-473', flag: '🇬🇩', name: 'Grenada' },
  { code: '+590', flag: '🇬🇵', name: 'Guadeloupe' },
  { code: '+502', flag: '🇬🇹', name: 'Guatemala' },
  { code: '+224', flag: '🇬🇳', name: 'Guinea' },
  { code: '+245', flag: '🇬🇼', name: 'Guinea-Bissau' },
  { code: '+592', flag: '🇬🇾', name: 'Guyana' },
  { code: '+509', flag: '🇭🇹', name: 'Haiti' },
  { code: '+504', flag: '🇭🇳', name: 'Honduras' },
  { code: '+354', flag: '🇮🇸', name: 'Iceland' },
  { code: '+964', flag: '🇮🇶', name: 'Iraq' },
  { code: '+98', flag: '🇮🇷', name: 'Iran' },
  { code: '+1-876', flag: '🇯🇲', name: 'Jamaica' },
  { code: '+962', flag: '🇯🇴', name: 'Jordan' },
  { code: '+7', flag: '🇰🇿', name: 'Kazakhstan' },
  { code: '+254', flag: '🇰🇪', name: 'Kenya' },
  { code: '+965', flag: '🇰🇼', name: 'Kuwait' },
  { code: '+996', flag: '🇰🇬', name: 'Kyrgyzstan' },
  { code: '+856', flag: '🇱🇦', name: 'Laos' },
  { code: '+371', flag: '🇱🇻', name: 'Latvia' },
  { code: '+961', flag: '🇱🇧', name: 'Lebanon' },
  { code: '+266', flag: '🇱🇸', name: 'Lesotho' },
  { code: '+231', flag: '🇱🇷', name: 'Liberia' },
  { code: '+218', flag: '🇱🇾', name: 'Libya' },
  { code: '+370', flag: '🇱🇹', name: 'Lithuania' },
  { code: '+352', flag: '🇱🇺', name: 'Luxembourg' },
  { code: '+853', flag: '🇲🇴', name: 'Macau' },
  { code: '+389', flag: '🇲🇰', name: 'North Macedonia' },
  { code: '+261', flag: '🇲🇬', name: 'Madagascar' },
  { code: '+265', flag: '🇲🇼', name: 'Malawi' },
  { code: '+960', flag: '🇲🇻', name: 'Maldives' },
  { code: '+223', flag: '🇲🇱', name: 'Mali' },
  { code: '+356', flag: '🇲🇹', name: 'Malta' },
  { code: '+596', flag: '🇲🇶', name: 'Martinique' },
  { code: '+222', flag: '🇲🇷', name: 'Mauritania' },
  { code: '+230', flag: '🇲🇺', name: 'Mauritius' },
  { code: '+373', flag: '🇲🇩', name: 'Moldova' },
  { code: '+377', flag: '🇲🇨', name: 'Monaco' },
  { code: '+976', flag: '🇲🇳', name: 'Mongolia' },
  { code: '+382', flag: '🇲🇪', name: 'Montenegro' },
  { code: '+1-664', flag: '🇲🇸', name: 'Montserrat' },
  { code: '+212', flag: '🇲🇦', name: 'Morocco' },
  { code: '+258', flag: '🇲🇿', name: 'Mozambique' },
  { code: '+95', flag: '🇲🇲', name: 'Myanmar' },
  { code: '+264', flag: '🇳🇦', name: 'Namibia' },
  { code: '+977', flag: '🇳🇵', name: 'Nepal' },
  { code: '+505', flag: '🇳🇮', name: 'Nicaragua' },
  { code: '+227', flag: '🇳🇪', name: 'Niger' },
  { code: '+234', flag: '🇳🇬', name: 'Nigeria' },
  { code: '+968', flag: '🇴🇲', name: 'Oman' },
  { code: '+92', flag: '🇵🇰', name: 'Pakistan' },
  { code: '+970', flag: '🇵🇸', name: 'Palestine' },
  { code: '+507', flag: '🇵🇦', name: 'Panama' },
  { code: '+675', flag: '🇵🇬', name: 'Papua New Guinea' },
  { code: '+595', flag: '🇵🇾', name: 'Paraguay' },
  { code: '+51', flag: '🇵🇪', name: 'Peru' },
  { code: '+974', flag: '🇶🇦', name: 'Qatar' },
  { code: '+262', flag: '🇷🇪', name: 'Reunion' },
  { code: '+40', flag: '🇷🇴', name: 'Romania' },
  { code: '+250', flag: '🇷🇼', name: 'Rwanda' },
  { code: '+1-869', flag: '🇰🇳', name: 'Saint Kitts and Nevis' },
  { code: '+1-758', flag: '🇱🇨', name: 'Saint Lucia' },
  { code: '+1-784', flag: '🇻🇨', name: 'Saint Vincent' },
  { code: '+685', flag: '🇼🇸', name: 'Samoa' },
  { code: '+378', flag: '🇸🇲', name: 'San Marino' },
  { code: '+966', flag: '🇸🇦', name: 'Saudi Arabia' },
  { code: '+221', flag: '🇸🇳', name: 'Senegal' },
  { code: '+381', flag: '🇷🇸', name: 'Serbia' },
  { code: '+248', flag: '🇸🇨', name: 'Seychelles' },
  { code: '+232', flag: '🇸🇱', name: 'Sierra Leone' },
  { code: '+421', flag: '🇸🇰', name: 'Slovakia' },
  { code: '+386', flag: '🇸🇮', name: 'Slovenia' },
  { code: '+252', flag: '🇸🇴', name: 'Somalia' },
  { code: '+94', flag: '🇱🇰', name: 'Sri Lanka' },
  { code: '+249', flag: '🇸🇩', name: 'Sudan' },
  { code: '+597', flag: '🇸🇷', name: 'Suriname' },
  { code: '+268', flag: '🇸🇿', name: 'Eswatini' },
  { code: '+963', flag: '🇸🇾', name: 'Syria' },
  { code: '+886', flag: '🇹🇼', name: 'Taiwan' },
  { code: '+992', flag: '🇹🇯', name: 'Tajikistan' },
  { code: '+255', flag: '🇹🇿', name: 'Tanzania' },
  { code: '+228', flag: '🇹🇬', name: 'Togo' },
  { code: '+1-868', flag: '🇹🇹', name: 'Trinidad and Tobago' },
  { code: '+216', flag: '🇹🇳', name: 'Tunisia' },
  { code: '+993', flag: '🇹🇲', name: 'Turkmenistan' },
  { code: '+1-649', flag: '🇹🇨', name: 'Turks and Caicos' },
  { code: '+256', flag: '🇺🇬', name: 'Uganda' },
  { code: '+598', flag: '🇺🇾', name: 'Uruguay' },
  { code: '+998', flag: '🇺🇿', name: 'Uzbekistan' },
  { code: '+967', flag: '🇾🇪', name: 'Yemen' },
  { code: '+260', flag: '🇿🇲', name: 'Zambia' },
  { code: '+263', flag: '🇿🇼', name: 'Zimbabwe' },
];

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
                                        <input id="firstName" type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)} className={inputClass} required />
                                    </div>
                                    <div>
                                        <label htmlFor="lastName" className="text-sm font-medium">
                                            Last Name {requiredMark}
                                        </label>
                                        <input id="lastName" type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} className={inputClass} required />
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
                                        <select
                                            value={phoneCode}
                                            onChange={(e) => setPhoneCode(e.target.value)}
                                            className="w-32 px-3 py-2.5 border border-input rounded-md bg-card text-foreground focus:ring-2 focus:ring-primary focus:border-primary outline-none transition-all cursor-pointer"
                                        >
                                            {COUNTRY_CODES.map((c) => (
                                                <option key={`${c.flag}-${c.code}-${c.name}`} value={c.code}>
                                                    {c.flag} {c.code} ({c.name})
                                                </option>
                                            ))}
                                        </select>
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
