'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import toast, { Toaster } from 'react-hot-toast';
import { validatePasswordStrength } from '@/lib/utils/password';
import { GetCountries, GetState, GetCity } from 'react-country-state-city';
import { routes } from '@/lib/routes';
import axios from 'axios';
import { getApiUrl } from '@/lib/config';
import SearchablePhoneDropdown from '@/components/SearchablePhoneDropdown';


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
  const [acceptTerms, setAcceptTerms] = useState(false);

  // Geo data states
  const [geoCountries, setGeoCountries] = useState<any[]>([]);
  const [geoStates, setGeoStates] = useState<any[]>([]);
  const [geoCities, setGeoCities] = useState<any[]>([]);
  const [isLoadingGeoStates, setIsLoadingGeoStates] = useState(false);
  const [isLoadingGeoCities, setIsLoadingGeoCities] = useState(false);

  useEffect(() => {
    GetCountries().then((res) => {
      setGeoCountries(res);
    });
  }, []);

  const handleCountryChange = (selectedName: string) => {
    setCountry(selectedName);
    setState('');
    setCity('');
    setGeoStates([]);
    setGeoCities([]);
    const matched = geoCountries.find((c) => c.name === selectedName);
    if (!matched) return;
    setIsLoadingGeoStates(true);
    GetState(matched.id).then((res) => {
      setGeoStates(res);
      setIsLoadingGeoStates(false);
    });
  };

  const handleStateChange = (selectedName: string) => {
    setState(selectedName);
    setCity('');
    setGeoCities([]);
    
    // Find the matched country and state to fetch cities
    const matchedCountry = geoCountries.find((c) => c.name === country);
    if (!matchedCountry) return;
    
    const matchedState = geoStates.find((s) => s.name === selectedName);
    if (!matchedState) return;
    
    setIsLoadingGeoCities(true);
    GetCity(matchedCountry.id, matchedState.id).then((res) => {
      setGeoCities(res);
      setIsLoadingGeoCities(false);
    });
  };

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

  // Inputs are fully editable; buggy autocomplete disabler hook has been removed.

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
        if (mappedData.country) {
          setCountry(mappedData.country);
          GetCountries().then((countriesList) => {
            if (countriesList) {
              const matched = countriesList.find(
                (c) => c.name.toLowerCase().trim() === mappedData.country.toLowerCase().trim() ||
                       c.iso2.toLowerCase().trim() === mappedData.country.toLowerCase().trim() ||
                       c.iso3.toLowerCase().trim() === mappedData.country.toLowerCase().trim()
              );
              if (matched) {
                // Normalize country name to what matches in geo API
                setCountry(matched.name);
                setIsLoadingGeoStates(true);
                GetState(matched.id).then((statesList) => {
                  if (statesList) {
                    setGeoStates(statesList);
                    
                    if (mappedData.state) {
                      const matchedState = statesList.find(
                        (s) => s.name.toLowerCase().trim() === mappedData.state.toLowerCase().trim() ||
                               s.state_code.toLowerCase().trim() === mappedData.state.toLowerCase().trim()
                      );
                      if (matchedState) {
                        // Normalize state name to what matches in geo API
                        setState(matchedState.name);
                        
                        // Load cities for this state
                        setIsLoadingGeoCities(true);
                        GetCity(matched.id, matchedState.id).then((citiesList) => {
                          if (citiesList) {
                            setGeoCities(citiesList);
                            
                            if (mappedData.city) {
                              const matchedCity = citiesList.find(
                                (ct) => ct.name.toLowerCase().trim() === mappedData.city.toLowerCase().trim()
                              );
                              if (matchedCity) {
                                setCity(matchedCity.name);
                              } else {
                                setCity(mappedData.city);
                              }
                            }
                          }
                          setIsLoadingGeoCities(false);
                        });
                      } else {
                        setState(mappedData.state);
                        if (mappedData.city) setCity(mappedData.city);
                      }
                    }
                  }
                  setIsLoadingGeoStates(false);
                });
              }
            }
          });
        } else {
          if (mappedData.state) setState(mappedData.state);
          if (mappedData.city) setCity(mappedData.city);
        }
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



  // Disable browser autofill on geo dropdown inputs (they are searchable text inputs internally)
  useEffect(() => {
    if (isLoading) return;
    const disableGeoAutofill = () => {
      document.querySelectorAll('.react-country-state-city-wrapper input').forEach((el) => {
        el.setAttribute('autocomplete', 'off');
        el.setAttribute('autocorrect', 'off');
        el.setAttribute('autocapitalize', 'off');
        el.setAttribute('spellcheck', 'false');
        el.setAttribute('data-lpignore', 'true');
        el.setAttribute('data-form-type', 'other');
      });
    };
    disableGeoAutofill();
    const t1 = setTimeout(disableGeoAutofill, 100);
    const t2 = setTimeout(disableGeoAutofill, 500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [isLoading, showOtpScreen]);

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
            <form onSubmit={handleSubmit} autoComplete="off" className="relative p-8 sm:p-10 space-y-8">
              {/* Hidden decoy fields — absorb browser address autofill away from geo dropdowns */}
              <div aria-hidden="true" className="absolute opacity-0 h-0 w-0 overflow-hidden pointer-events-none">
                <input type="text" name="fake-country" autoComplete="country" tabIndex={-1} />
                <input type="text" name="fake-state" autoComplete="address-level1" tabIndex={-1} />
                <input type="text" name="fake-city" autoComplete="address-level2" tabIndex={-1} />
              </div>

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

                <div className="space-y-4">
                  <div>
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
                      <SearchablePhoneDropdown
                        value={countryCode}
                        onChange={(code) => setCountryCode(code)}
                        className="w-40 sm:w-48 px-3 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition cursor-pointer text-left flex items-center justify-between"
                      />
                      <div className="flex-1">
                        <input
                          type="text"
                          required
                          placeholder="Enter mobile number"
                          autoComplete="off"
                          className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none"
                          value={mobile}
                          onChange={(e) => {
                            const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                            setMobile(digits);
                          }}
                        />
                        {mobile && mobile.length !== 10 && (
                          <p className="mt-1 text-xs text-red-500 font-medium font-sans">Phone number must be exactly 10 digits</p>
                        )}
                      </div>
                    </div>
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
                    <select
                      required
                      value={country}
                      onChange={(e) => handleCountryChange(e.target.value)}
                      className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition text-sm cursor-pointer"
                    >
                      <option value="">— Select Country —</option>
                      {geoCountries.map((c) => (
                        <option key={c.id} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      State / Province <span className="text-red-500">*</span>
                    </label>
                    {isLoadingGeoStates ? (
                      <div className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-500 flex items-center gap-2 text-sm">
                        <span className="w-3.5 h-3.5 border-2 border-[#ff2d78] border-t-transparent rounded-full animate-spin" />
                        Loading states...
                      </div>
                    ) : geoStates.length > 0 ? (
                      <select
                        required
                        value={state}
                        onChange={(e) => handleStateChange(e.target.value)}
                        className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition text-sm cursor-pointer"
                      >
                        <option value="">— Select State —</option>
                        {geoStates.map((s) => (
                          <option key={s.id} value={s.name}>{s.name}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        required
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        placeholder={country ? 'Enter state/province' : 'Select country first'}
                        disabled={!country}
                        className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition text-sm disabled:opacity-50"
                      />
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-1">
                      City <span className="text-red-500">*</span>
                    </label>
                    {isLoadingGeoCities ? (
                      <div className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-500 flex items-center gap-2 text-sm">
                        <span className="w-3.5 h-3.5 border-2 border-[#ff2d78] border-t-transparent rounded-full animate-spin" />
                        Loading cities...
                      </div>
                    ) : geoCities.length > 0 ? (
                      <select
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition text-sm cursor-pointer"
                      >
                        <option value="">— Select City —</option>
                        {geoCities.map((ct) => (
                          <option key={ct.id} value={ct.name}>{ct.name}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder={state ? 'Enter city' : 'Select state first'}
                        disabled={!state}
                        className="w-full px-4 py-2.5 border border-gray-300 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition text-sm disabled:opacity-50"
                      />
                    )}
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


        </div>
      </div>
    </div>
  );
}
