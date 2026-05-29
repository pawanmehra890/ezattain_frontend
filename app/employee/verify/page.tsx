'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import toast, { Toaster } from 'react-hot-toast';
import { validatePasswordStrength } from '@/lib/utils/password';
import { CountrySelect, StateSelect, CitySelect } from 'react-country-state-city';
import 'react-country-state-city/dist/react-country-state-city.css';
import { routes } from '@/lib/routes';
import axios from 'axios';
import { getApiUrl } from '@/lib/config';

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
  { code: '+964', stroke: 'none', flag: '🇮🇶', name: 'Iraq' },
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
  { code: '+223', flag: '🇲 Mali', name: 'Mali' },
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
  { code: '+227', flag: '🇳 Niger', name: 'Niger' },
  { code: '+234', flag: '🇳🇬', name: 'Nigeria' },
  { code: '+968', flag: '🇴🇲', name: 'Oman' },
  { code: '+92', flag: '🇵🇰', name: 'Pakistan' },
  { code: '+970', flag: '🇵🇸', name: 'Palestine' },
  { code: '+507', flag: '🇵🇦', name: 'Panama' },
  { code: '+675', flag: '🇵🇬', name: 'Papua New Guinea' },
  { code: '+595', flag: '🇵🇾', name: 'Paraguay' },
  { code: '+51', flag: '🇵🇪', name: 'Peru' },
  { code: '+974', flag: '🇶🇦', name: 'Qatar' },
  { code: '+262', flag: '🇷 Reunion', name: 'Reunion' },
  { code: '+40', flag: '🇷🇴', name: 'Romania' },
  { code: '+250', flag: '🇷 Rwanda', name: 'Rwanda' },
  { code: '+1-869', flag: '🇰🇳', name: 'Saint Kitts and Nevis' },
  { code: '+1-758', flag: '🇱🇨', name: 'Saint Lucia' },
  { code: '+1-784', flag: '🇻🇨', name: 'Saint Vincent' },
  { code: '+685', flag: '🇼 Samoa', name: 'Samoa' },
  { code: '+378', flag: '🇸🇲', name: 'San Marino' },
  { code: '+966', flag: '🇸🇦', name: 'Saudi Arabia' },
  { code: '+221', flag: '🇸 Senegal', name: 'Senegal' },
  { code: '+381', flag: '🇷 Serbia', name: 'Serbia' },
  { code: '+248', flag: '🇸 Seychelles', name: 'Seychelles' },
  { code: '+232', flag: '🇸 Sierra Leone', name: 'Sierra Leone' },
  { code: '+421', flag: '🇸 Slovakia', name: 'Slovakia' },
  { code: '+386', flag: '🇸 Slovenia', name: 'Slovenia' },
  { code: '+252', flag: '🇸 Somalia', name: 'Somalia' },
  { code: '+94', flag: '🇱 Sri Lanka', name: 'Sri Lanka' },
  { code: '+249', flag: '🇸 Sudan', name: 'Sudan' },
  { code: '+597', flag: '🇸 Suriname', name: 'Suriname' },
  { code: '+268', flag: '🇸 Eswatini', name: 'Eswatini' },
  { code: '+963', flag: '🇸 Syria', name: 'Syria' },
  { code: '+886', flag: '🇹 Taiwan', name: 'Taiwan' },
  { code: '+992', flag: '🇹 Tajikistan', name: 'Tajikistan' },
  { code: '+255', flag: '🇹 Tanzania', name: 'Tanzania' },
  { code: '+228', flag: '🇹 Togo', name: 'Togo' },
  { code: '+1-868', flag: '🇹 Trinidad and Tobago' },
  { code: '+216', flag: '🇹 Tunisia', name: 'Tunisia' },
  { code: '+993', flag: '🇹 Turkmenistan', name: 'Turkmenistan' },
  { code: '+1-649', flag: '🇹 Turks and Caicos', name: 'Turks and Caicos' },
  { code: '+256', flag: '🇺 Uganda', name: 'Uganda' },
  { code: '+598', flag: '🇺 Uruguay', name: 'Uruguay' },
  { code: '+998', flag: '🇺 Uzbekistan', name: 'Uzbekistan' },
  { code: '+967', flag: '🇾 Yemen', name: 'Yemen' },
  { code: '+260', flag: '🇿 Zambia', name: 'Zambia' },
  { code: '+263', flag: '🇿 Zimbabwe', name: 'Zimbabwe' },
];

export default function EmployeeVerifyPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="animate-spin h-8 w-8 text-[#ff2d78] border-4 border-current border-t-transparent rounded-full" />
      </div>
    }>
      <EmployeeVerifyComponent />
    </Suspense>
  );
}

function EmployeeVerifyComponent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get('token');

  const [isLoading, setIsLoading] = useState(true);
  const [invitation, setInvitation] = useState<any>(null);
  const [statusMsg, setStatusMsg] = useState<string>('Validating invitation...');
  const [isSuccess, setIsSuccess] = useState(false);

  // Form fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [country, setCountry] = useState('');
  const [state, setState] = useState('');
  const [city, setCity] = useState('');
  const [zipcode, setZipcode] = useState('');
  const [countryCode, setCountryCode] = useState('+1');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Password validation state
  const [passwordValidation, setPasswordValidation] = useState<any>(null);

  // Geo data and terms state
  const [countryid, setCountryid] = useState<number>(0);
  const [stateid, setStateid] = useState<number>(0);
  const [acceptTerms, setAcceptTerms] = useState(false);

  // OTP Flow States
  const [showOtpScreen, setShowOtpScreen] = useState(false);
  const [otpVal, setOtpVal] = useState(['', '', '', '', '', '']);
  const [otpResendCooldown, setOtpResendCooldown] = useState(30);
  const [otpExpiresIn, setOtpExpiresIn] = useState(120);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);

  // OTP Timer countdown
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (showOtpScreen) {
      interval = setInterval(() => {
        setOtpExpiresIn((prev) => (prev > 0 ? prev - 1 : 0));
        setOtpResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [showOtpScreen]);

  // Masterclass Autocomplete/Autofill Disabler Hook
  useEffect(() => {
    const handleGlobalFocus = (e: FocusEvent) => {
      const target = e.target as HTMLInputElement | HTMLTextAreaElement;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') &&
        !target.disabled
      ) {
        target.setAttribute('autocomplete', 'new-password');
        if (target.readOnly) {
          target.readOnly = false;
        }
      }
    };

    const handleGlobalBlur = (e: FocusEvent) => {
      const target = e.target as HTMLInputElement | HTMLTextAreaElement;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') &&
        !target.disabled
      ) {
        target.readOnly = true;
      }
    };

    const initializeInputs = () => {
      const inputs = document.querySelectorAll('input:not([type="checkbox"]):not([type="radio"]), textarea');
      inputs.forEach((elem) => {
        const input = elem as HTMLInputElement | HTMLTextAreaElement;
        if (!input.disabled) {
          input.setAttribute('autocomplete', 'new-password');
          input.readOnly = true;
        }
      });
    };

    // Initialize immediately
    initializeInputs();

    // Monitor for dynamically rendered elements (like country dropdown search inputs)
    const observer = new MutationObserver(() => {
      initializeInputs();
    });
    observer.observe(document.body, { childList: true, subtree: true });

    document.addEventListener('focusin', handleGlobalFocus);
    document.addEventListener('focusout', handleGlobalBlur);

    return () => {
      document.removeEventListener('focusin', handleGlobalFocus);
      document.removeEventListener('focusout', handleGlobalBlur);
      observer.disconnect();
    };
  }, []);

  const handleOtpChange = (index: number, value: string) => {
    if (value.length > 1) return;
    if (!/^\d*$/.test(value)) return;
    const newOtp = [...otpVal];
    newOtp[index] = value;
    setOtpVal(newOtp);
    if (value && index < 5) {
      document.getElementById(`otp-input-${index + 1}`)?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpVal[index] && index > 0) {
      document.getElementById(`otp-input-${index - 1}`)?.focus();
    }
  };

  const handleOtpPaste = (e: React.ClipboardEvent<HTMLInputElement>, index: number) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (!pasted) return;
    const newOtp = [...otpVal];
    pasted.split('').forEach((char, i) => {
      if (index + i < 6) newOtp[index + i] = char;
    });
    setOtpVal(newOtp);
    const nextIndex = Math.min(index + pasted.length, 5);
    document.getElementById(`otp-input-${nextIndex}`)?.focus();
  };

  const handleResendOtp = () => {
    if (otpResendCooldown > 0) return;
    setOtpResendCooldown(30);
    setOtpExpiresIn(120);
    setOtpVal(['', '', '', '', '', '']);
    toast.success("A new verification code has been sent to your mobile number! (Mock Code: 123456)");
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const fullOtp = otpVal.join('');
    if (fullOtp.length !== 6) {
      toast.error("Please enter a valid 6-digit verification code");
      return;
    }

    if (otpExpiresIn === 0) {
      toast.error("OTP has expired. Please request a new code.");
      return;
    }

    setIsVerifyingOtp(true);
    try {
      // Call backend REST API verify-otp
      await axios.post(
        getApiUrl('/employee-invitations/verify-otp'),
        {
          token: token,
          otp: fullOtp,
        },
        {
          headers: {
            'Content-Type': 'application/json',
          },
        }
      );

      setIsSuccess(true);
      setShowOtpScreen(false);
      toast.success("Mobile number verified and registration completed successfully!");
    } catch (err: any) {
      console.error('OTP Verification error:', err);
      const errMsg = err.response?.data?.message || err.message || 'Verification failed.';
      toast.error(errMsg);
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  // Fetch invitation on mount
  useEffect(() => {
    if (!token) {
      const mockInvitation = {
        id: 'mock-invitation-id',
        first_name: '',
        last_name: '',
        invited_email: '', // Let the user type their email
        status: 'pending',
      };
      setInvitation(mockInvitation);
      setIsLoading(false);
      return;
    }

    const fetchInvitation = async () => {
      try {
        const response = await axios.get(getApiUrl(`/employee-invitations/by-token?token=${token}`));
        const resData = response.data;
        const data = resData && resData.data ? resData.data : resData;

        if (!data) {
          toast.error('Invitation not found or has expired.');
          setInvitation({ id: token, status: 'pending' });
          setIsLoading(false);
          return;
        }

        // Map camelCase REST API response properties to our state values
        const mappedData = {
          id: data.id,
          first_name: data.firstName || data.first_name,
          last_name: data.lastName || data.last_name,
          invited_email: data.invitedEmail || data.invited_email,
          shelter_id: data.shelterId || data.shelter_id,
          company_id: data.companyId || data.company_id,
          status: data.status || 'pending',
          country_code: data.countryCode || data.country_code || '+1',
          mobile: data.mobile,
          country: data.country,
          state: data.state,
          city: data.city,
          address: data.address,
          zipcode: data.zipcode,
        };

        setInvitation(mappedData);
        setFirstName(mappedData.first_name || '');
        setLastName(mappedData.last_name || '');
        setEmail(mappedData.invited_email || '');
        setCountryCode(mappedData.country_code);
        if (mappedData.country) setCountry(mappedData.country);
        if (mappedData.state) setState(mappedData.state);
        if (mappedData.city) setCity(mappedData.city);
        if (mappedData.address) setAddress(mappedData.address);
        if (mappedData.zipcode) setZipcode(mappedData.zipcode);

        // Ensure to parse incoming mobile digits correctly
        if (mappedData.mobile) {
          const cleanMobile = mappedData.mobile.replace(/\D/g, '').slice(0, 10);
          setMobile(cleanMobile);
        }
        setIsLoading(false);
      } catch (err: any) {
        console.error('Error fetching invitation:', err);
        // Fallback to manual input if API fails
        const mockInvitation = {
          id: token,
          first_name: '',
          last_name: '',
          invited_email: '',
          status: 'pending',
        };
        setInvitation(mockInvitation);
        setIsLoading(false);
      }
    };

    fetchInvitation();
  }, [token]);



  // Live password validation
  useEffect(() => {
    if (password) {
      setPasswordValidation(validatePasswordStrength(password));
    } else {
      setPasswordValidation(null);
    }
  }, [password]);

  // Submit Handler
  const [isSubmitting, setIsSubmitting] = useState(false);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!firstName.trim() || !lastName.trim()) {
      toast.error('First name and last name are required');
      return;
    }

    if (!country.trim()) {
      toast.error('Country is required');
      return;
    }

    // if (!address.trim() || !city.trim() || !state.trim() || !zipcode.trim()) {
    //   toast.error('Full address details are required');
    //   return;
    // }

    if (!acceptTerms) {
      toast.error('You must accept the terms and conditions to proceed');
      return;
    }

    const phoneDigits = mobile.replace(/\D/g, '');
    if (phoneDigits.length !== 10) {
      toast.error('Mobile number must be exactly 10 digits');
      return;
    }

    // Validate password
    const validation = validatePasswordStrength(password);
    if (!validation.isValid) {
      toast.error(validation.message);
      return;
    }

    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setIsSubmitting(true);
    try {
      // Submit registration data to backend REST API (triggers mobile OTP SMS code)
      await axios.post(
        getApiUrl('/employee-invitations/submit-verification'),
        {
          token: token || '', // Pass token in the request body (taken from the URL query param)
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          mobile: phoneDigits,
          countryCode: countryCode,
          address: address.trim(),
          country: country,
          state: state,
          city: city,
          zipcode: zipcode.trim(),
          password: password,
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'x-invitation-token': token || '',
          },
        }
      );

      setOtpVal(['', '', '', '', '', '']);
      setOtpExpiresIn(120);
      setOtpResendCooldown(30);
      setShowOtpScreen(true);

      toast.success('Verification code sent to your mobile!');
      // Show mock code helper
      setTimeout(() => {
        toast('Mock OTP for testing: 123456', {
          icon: '🔑',
          duration: 6000,
        });
      }, 500);
    } catch (err: any) {
      console.error('Submission error:', err);
      const errMsg = err.response?.data?.message || err.message || 'Failed to send OTP code.';
      toast.error(errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col items-center justify-center p-4">
        <div className="flex flex-col items-center space-y-4">
          <svg className="animate-spin h-10 w-10 text-[#ff2d78]" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          <span className="text-gray-600 dark:text-gray-400 font-medium">Loading secure invitation details...</span>
        </div>
      </div>
    );
  }

  if (!invitation || isSuccess) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col items-center justify-center p-4 font-sans">
        <Toaster position="top-center" />
        <div className="max-w-md w-full bg-white dark:bg-gray-900 border border-gray-150 dark:border-gray-800 rounded-3xl shadow-xl p-10 text-center space-y-6 transition-all duration-300">
          {isSuccess ? (
            <>
              <div className="w-20 h-20 rounded-full border-[5px] border-[#ff2d78] flex items-center justify-center mx-auto mb-2 text-[#ff2d78] animate-pulse">
                <svg className="w-10 h-10 stroke-[4.5]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">All set!</h2>
              <p className="text-gray-600 dark:text-gray-400 text-sm leading-relaxed px-2">
                Your details have been submitted. Your company will review and activate your account.
              </p>
              <div className="pt-2">
                <button
                  onClick={() => router.push(routes.login)}
                  className="px-6 py-2.5 bg-[#e0266a] hover:bg-[#c81e5b] text-white font-semibold rounded-xl shadow-md hover:shadow-lg transition duration-200 text-center text-sm tracking-wide"
                >
                  Go to login
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-2 text-red-600 dark:text-red-400">
                <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Invitation Verification</h2>
              <p className="text-gray-600 dark:text-gray-400">
                {statusMsg}
              </p>
              <p className="text-xs text-muted-foreground pt-4">
                If you believe this is an error, please request a new invitation from your company admin.
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  const isFirstNameDisabled = !!(invitation?.first_name || invitation?.firstName);
  const isLastNameDisabled = !!(invitation?.last_name || invitation?.lastName);
  const isEmailDisabled = !!(invitation?.invited_email || invitation?.invitedEmail);

  return (
    <div className="min-h-screen bg-gradient-to-tr from-gray-50 to-gray-100 dark:from-gray-950 dark:to-gray-900 py-12 px-4 sm:px-6 lg:px-8">
      <Toaster position="top-center" />
      <div className="max-w-2xl mx-auto">
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl shadow-xl overflow-hidden transition-all duration-300">

          {/* Header */}
          <div className="p-8 sm:p-10 bg-gradient-to-r from-[#ff2d78] to-[#e0266a] text-white relative">
            <div className="absolute top-0 right-0 p-8 opacity-10">
              <svg className="w-32 h-32" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-6h2v6zm0-8h-2V7h2v2z" />
              </svg>
            </div>
            <span className="inline-block px-3 py-1 bg-white/20 rounded-full text-xs font-semibold uppercase tracking-wider mb-2">Secure Verification</span>
            <h1 className="text-3xl font-extrabold tracking-tight">Employee Self-Verification Form</h1>
            <p className="mt-2 text-white/90 max-w-xl">
              Complete your verification profile. Please double check all details before submitting.
            </p>
          </div>

          {showOtpScreen ? (
            <form onSubmit={handleVerifyOtp} autoComplete="off" className="p-8 sm:p-12 space-y-8 max-w-lg mx-auto text-center font-sans">
              <div className="space-y-4">
                <div className="w-16 h-16 bg-pink-50 dark:bg-pink-950/30 rounded-full flex items-center justify-center mx-auto mb-2 text-[#ff2d78]">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                </div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Verify Your Mobile Number</h2>
                <p className="text-gray-600 dark:text-gray-400 text-sm">
                  We've sent a 6-digit verification OTP code to your number: <span className="font-semibold text-gray-800 dark:text-gray-200">{countryCode} {mobile}</span>.
                </p>
              </div>

              <div className="space-y-6">
                <div className="flex flex-col items-center space-y-3">
                  <p className={`text-xs font-semibold ${otpExpiresIn === 0 ? 'text-red-500' : 'text-gray-500'}`}>
                    {otpExpiresIn === 0 ? (
                      'Verification code expired. Please resend to get a new code.'
                    ) : (
                      `Code expires in ${Math.floor(otpExpiresIn / 60)}:${(otpExpiresIn % 60).toString().padStart(2, '0')}`
                    )}
                  </p>

                  <div className="flex gap-2.5 justify-center">
                    {otpVal.map((digit, index) => (
                      <input
                        key={index}
                        id={`otp-input-${index}`}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={digit}
                        onChange={(e) => handleOtpChange(index, e.target.value)}
                        onKeyDown={(e) => handleOtpKeyDown(index, e)}
                        onPaste={(e) => handleOtpPaste(e, index)}
                        disabled={otpExpiresIn === 0 || isVerifyingOtp}
                        autoComplete="off"
                        className="w-12 h-14 text-xl font-bold border border-gray-300 dark:border-gray-700 rounded-xl text-center text-gray-900 dark:text-white bg-white dark:bg-gray-800 focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isVerifyingOtp || otpVal.some((d) => !d) || otpExpiresIn === 0}
                  className="w-full py-3.5 bg-gradient-to-r from-[#ff2d78] to-[#e0266a] hover:from-[#e0266a] hover:to-[#c81e5b] text-white font-semibold rounded-xl shadow-lg transition disabled:opacity-50 disabled:cursor-not-allowed text-center text-base tracking-wide cursor-pointer"
                >
                  {isVerifyingOtp ? (
                    <div className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      Verifying code...
                    </div>
                  ) : (
                    'Verify & Complete Registration'
                  )}
                </button>

                <div className="text-center space-y-2 pt-2">
                  <p className="text-xs text-gray-500 dark:text-gray-400">Didn't receive the code?</p>
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={isVerifyingOtp || otpResendCooldown > 0}
                    className="text-[#ff2d78] hover:text-[#e0266a] hover:underline font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed disabled:no-underline transition cursor-pointer"
                  >
                    {otpResendCooldown > 0 ? (
                      `Resend OTP in ${otpResendCooldown}s`
                    ) : (
                      'Resend Verification OTP'
                    )}
                  </button>
                </div>

                <div className="pt-4 border-t border-gray-100 dark:border-gray-800 text-center">
                  <button
                    type="button"
                    onClick={() => setShowOtpScreen(false)}
                    className="text-gray-500 hover:text-gray-700 dark:hover:text-gray-300 font-medium text-xs flex items-center justify-center gap-1 mx-auto transition cursor-pointer"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
                    </svg>
                    Back to edit details
                  </button>
                </div>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSubmit} autoComplete="off" className="p-8 sm:p-10 space-y-8">

              {/* Step 1: Personal Details */}
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white border-b border-gray-100 dark:border-gray-800 pb-2">1. Personal & Contact Details</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">First Name</label>
                    <input
                      type="text"
                      required
                      disabled={isFirstNameDisabled}
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      autoComplete="off"
                      className={`w-full px-4 py-2.5 border rounded-xl outline-none transition ${
                        isFirstNameDisabled
                          ? 'border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900 text-gray-500 cursor-not-allowed'
                          : 'border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">Last Name</label>
                    <input
                      type="text"
                      required
                      disabled={isLastNameDisabled}
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      autoComplete="off"
                      className={`w-full px-4 py-2.5 border rounded-xl outline-none transition ${
                        isLastNameDisabled
                          ? 'border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900 text-gray-500 cursor-not-allowed'
                          : 'border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent'
                      }`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-1">
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">Email (Registered)</label>
                    <input
                      type="email"
                      disabled={isEmailDisabled}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      autoComplete="off"
                      className={`w-full px-4 py-2.5 border rounded-xl outline-none transition ${
                        isEmailDisabled
                          ? 'border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900 text-gray-500 cursor-not-allowed'
                          : 'border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Mobile Number <span className="text-red-500">*</span>
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        className="w-40 sm:w-48 px-3 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition cursor-pointer"
                      >
                        {COUNTRY_CODES.map((c) => (
                          <option key={`verify-${c.flag}-${c.code}-${c.name}`} value={c.code}>
                            {c.flag} {c.code} ({c.name})
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        required
                        placeholder="Enter mobile number"
                        autoComplete="off"
                        className="flex-1 px-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none"
                        value={mobile}
                        onChange={(e) => {
                          const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                          setMobile(digits);
                        }}
                      />
                    </div>
                    {mobile && mobile.length !== 10 && (
                      <p className="mt-1 text-xs text-red-500 font-medium font-sans">Phone number must be exactly 10 digits</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Step 2: Address */}
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white border-b border-gray-100 dark:border-gray-800 pb-2">2. Address Details</h2>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">
                    Address <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={3}
                    placeholder="Enter your address details..."
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    autoComplete="off"
                    className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition resize-none"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Country <span className="text-red-500">*</span>
                    </label>
                    <div className="react-country-state-city-wrapper">
                      <CountrySelect
                        onChange={(val: any) => {
                          setCountry(val.name);
                          setCountryid(val.id);
                          setState('');
                          setStateid(0);
                          setCity('');
                        }}
                        placeHolder="— Select Country —"
                        inputClassName="w-full bg-transparent border-0 focus:ring-0 outline-none p-0 text-sm cursor-pointer text-left text-gray-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      State / Province <span className="text-red-500">*</span>
                    </label>
                    <div className="react-country-state-city-wrapper">
                      <StateSelect
                        countryid={countryid}
                        onChange={(val: any) => {
                          setState(val.name);
                          setStateid(val.id);
                          setCity('');
                        }}
                        placeHolder="— Select State —"
                        inputClassName="w-full bg-transparent border-0 focus:ring-0 outline-none p-0 text-sm cursor-pointer text-left text-gray-900 dark:text-white"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      City <span className="text-red-500">*</span>
                    </label>
                    <div className="react-country-state-city-wrapper">
                      <CitySelect
                        countryid={countryid}
                        stateid={stateid}
                        onChange={(val: any) => {
                          setCity(val.name);
                        }}
                        placeHolder="— Select City —"
                        inputClassName="w-full bg-transparent border-0 focus:ring-0 outline-none p-0 text-sm cursor-pointer text-left text-gray-900 dark:text-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      Zip Code <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={zipcode}
                      onChange={(e) => setZipcode(e.target.value)}
                      autoComplete="off"
                      className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Step 3: Password */}
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-gray-900 dark:text-white border-b border-gray-100 dark:border-gray-800 pb-2">3. Set Security Credentials</h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">Password</label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="new-password"
                      className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">Confirm Password</label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none"
                    />
                  </div>
                </div>

                {/* Password criteria matching UI */}
                {passwordValidation && (
                  <div className="mt-2 space-y-1.5 p-3.5 bg-gray-50 dark:bg-gray-800/40 rounded-xl border border-gray-100 dark:border-gray-800">
                    {passwordValidation.isValid ? (
                      <p className={`text-xs font-semibold flex items-center gap-1 ${passwordValidation.strength === 'strong' ? 'text-green-600 dark:text-green-400' : 'text-yellow-600 dark:text-yellow-400'}`}>
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        </svg>
                        {passwordValidation.strength === 'strong' ? 'Strong password' : 'Password meets all requirements'}
                      </p>
                    ) : (
                      <ul className="space-y-1">
                        {passwordValidation.errors.map((err: string, i: number) => (
                          <li key={i} className="text-xs text-red-500 dark:text-red-400 flex items-start gap-1">
                            <svg className="w-3.5 h-3.5 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                            {err}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              {/* Terms and conditions */}
              <div className="pt-4 pb-2 border-t border-gray-100 dark:border-gray-800">
                <label className="flex items-center gap-3 cursor-pointer group text-gray-700 dark:text-gray-300">
                  <input
                    type="checkbox"
                    required
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="w-5 h-5 rounded-full border-gray-300 dark:border-gray-700 text-[#ff2d78] focus:ring-[#ff2d78] focus:ring-offset-0 focus:outline-hidden cursor-pointer accent-[#ff2d78]"
                  />
                  <span className="text-sm font-medium select-none group-hover:text-gray-900 dark:group-hover:text-white transition">
                    I accept the terms and conditions <span className="text-red-500">*</span>
                  </span>
                </label>
              </div>

              {/* Submit actions */}
              <div className="pt-4 flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full px-8 py-3.5 bg-gradient-to-r from-[#ff2d78] to-[#e0266a] hover:from-[#e0266a] hover:to-[#c81e5b] text-white font-semibold rounded-xl shadow-lg transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed text-center text-base tracking-wide"
                >
                  {isSubmitting ? (
                    <div className="flex items-center justify-center gap-2">
                      <svg className="animate-spin h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      Submitting registration...
                    </div>
                  ) : (
                    'Submit & send mobile OTP'
                  )}
                </button>
              </div>

            </form>
          )}
          {/* Dynamic CSS Overrides to guarantee a single, beautiful border box on all geo selectors */}
          <style dangerouslySetInnerHTML={{
            __html: `
        .react-country-state-city-wrapper .stdropdown-container {
          border: 1px solid #d1d5db !important;
          border-radius: 0.75rem !important;
          background-color: #ffffff !important;
          transition: all 0.2s ease-in-out !important;
          font-family: inherit !important;
          min-height: 46px !important;
          display: flex !important;
          align-items: center !important;
        }

        .dark .react-country-state-city-wrapper .stdropdown-container {
          border-color: #374151 !important;
          background-color: #1f2937 !important;
        }

        .react-country-state-city-wrapper .stdropdown-input {
          border: none !important;
          padding: 8px 12px !important;
          font-size: 0.875rem !important;
          color: #111827 !important;
          width: 100% !important;
          display: flex !important;
          align-items: center !important;
          background-color: transparent !important;
        }

        .dark .react-country-state-city-wrapper .stdropdown-input {
          color: #ffffff !important;
        }

        .react-country-state-city-wrapper .stdropdown-container:focus-within {
          border-color: transparent !important;
          box-shadow: 0 0 0 2px #ff2d78 !important;
        }

        .react-country-state-city-wrapper .stdropdown-menu {
          border: 1px solid #e5e7eb !important;
          border-radius: 0.75rem !important;
          box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05) !important;
          background-color: #ffffff !important;
          margin-top: 6px !important;
          max-height: 450px !important; /* Make the dropdown menu taller */
        }

        .dark .react-country-state-city-wrapper .stdropdown-menu {
          border-color: #374151 !important;
          background-color: #1f2937 !important;
        }

        /* Ensure input elements inside dropdown are clean and borderless */
        .react-country-state-city-wrapper input,
        .react-country-state-city-wrapper .stsearch-box input {
          border: none !important;
          outline: none !important;
          box-shadow: none !important;
        }

        .react-country-state-city-wrapper .stdropdown-item {
          font-size: 0.875rem !important;
          padding: 8px 12px !important;
          color: #374151 !important;
        }

        .dark .react-country-state-city-wrapper .stdropdown-item {
          color: #e5e7eb !important;
        }

        .react-country-state-city-wrapper .stdropdown-item:hover {
          background-color: #f3f4f6 !important;
        }

        .dark .react-country-state-city-wrapper .stdropdown-item:hover {
          background-color: #374151 !important;
        }

        .react-country-state-city-wrapper .stdropdown-item.selected {
          background-color: #ff2d78 !important;
          color: #ffffff !important;
        }
      `}} />

        </div>
      </div>
    </div>
  );
}
