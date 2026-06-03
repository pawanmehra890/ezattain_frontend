'use client';

import { useState, useEffect } from 'react';
import Modal from '@/components/Modal';
import OTPVerifyScreen from '@/components/OTPVerifyScreen';
import SearchablePhoneDropdown from '@/components/SearchablePhoneDropdown';
import { ShieldCheck, Mail, Phone, CheckCircle2, AlertCircle, MessageCircle } from 'lucide-react';
import {
  sendClientPhoneOtp,
  verifyClientSmsOtp,
  sendClientWhatsappOtp,
  verifyClientWhatsappOtp,
  sendClientEmailOtp,
  verifyClientEmailOtp,
  type ExtendedClient
} from '@/lib/api/clients';
import toast from 'react-hot-toast';

export interface VerificationWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  client: ExtendedClient | null;
  onVerificationComplete?: () => void;
}

type Step = 'sms' | 'whatsapp' | 'email' | 'success';

export default function VerificationWizardModal({
  isOpen,
  onClose,
  client,
  onVerificationComplete,
}: VerificationWizardModalProps) {
  const [currentStep, setCurrentStep] = useState<Step>('sms');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleStepSwitch = (step: Step) => {
    setCurrentStep(step);
    setError('');
    setSuccess('');
  };

  // Form states
  const [smsPhoneCode, setSmsPhoneCode] = useState('+1');
  const [smsPhone, setSmsPhone] = useState('');
  const [smsOtpSent, setSmsOtpSent] = useState(false);

  const [isWhatsappSameAsSms, setIsWhatsappSameAsSms] = useState<boolean>(true);
  const [whatsappPhoneCode, setWhatsappPhoneCode] = useState('+1');
  const [whatsappPhone, setWhatsappPhone] = useState('');
  const [whatsappOtpSent, setWhatsappOtpSent] = useState(false);

  const [email, setEmail] = useState('');
  const [emailOtpSent, setEmailOtpSent] = useState(false);

  // Initialize form fields when client changes
  useEffect(() => {
    if (client) {
      // Clean up previous state
      setCurrentStep('sms');
      setError('');
      setSuccess('');
      setSmsOtpSent(false);
      setWhatsappOtpSent(false);
      setEmailOtpSent(false);
      setIsWhatsappSameAsSms(true);

      // Parse phone number
      const fullPhone = client.phone || '';
      const phoneDigits = fullPhone.replace(/\D/g, '').slice(0, 10);
      setSmsPhone(phoneDigits);
      setWhatsappPhone(phoneDigits);
      setSmsPhoneCode(client.countryCode || '+1');
      setWhatsappPhoneCode(client.countryCode || '+1');

      // Set email
      setEmail(client.email || '');
    }
  }, [client, isOpen]);

  if (!client) return null;

  const clientId = client.enrollId || client.id || client._id;

  // ── Step 1: SMS Verification handlers ──────────────────────────────────────
  const handleSendSmsOtp = async () => {
    if (!smsPhone || smsPhone.length !== 10) {
      setError('Please enter a valid 10-digit phone number');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      // Simulate API call delay
      await new Promise((resolve) => setTimeout(resolve, 800));
      setSmsOtpSent(true);
      setSuccess('OTP sent successfully to your mobile number (Simulated - enter any 6 digits).');
      toast.success('SMS OTP Sent (Simulated)');
    } catch (err) {
      setError('Failed to send SMS OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySmsOtp = async (otpString: string) => {
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      // Simulate API call delay
      await new Promise((resolve) => setTimeout(resolve, 800));
      if (otpString.length !== 6) {
        setError('Please enter a 6-digit code');
        return;
      }
      toast.success('SMS Verified Successfully! (Simulated)');
      // If Whatsapp is set to be the same number, prefill it with SMS details
      if (isWhatsappSameAsSms) {
        setWhatsappPhone(smsPhone);
        setWhatsappPhoneCode(smsPhoneCode);
      }
      setCurrentStep('whatsapp');
      setSuccess('');
    } catch (err) {
      setError('Failed to verify SMS OTP');
    } finally {
      setLoading(false);
    }
  };

  // ── Step 2: WhatsApp Verification handlers ──────────────────────────────────
  const handleSendWhatsappOtp = async () => {
    const activePhone = isWhatsappSameAsSms ? smsPhone : whatsappPhone;

    if (!activePhone || activePhone.length !== 10) {
      setError('Please enter a valid 10-digit WhatsApp number');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');
    try {
      // Simulate API call delay
      await new Promise((resolve) => setTimeout(resolve, 800));
      setWhatsappOtpSent(true);
      setSuccess('WhatsApp OTP sent successfully (Simulated - enter any 6 digits).');
      toast.success('WhatsApp OTP Sent (Simulated)');
    } catch (err) {
      setError('Failed to send WhatsApp OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyWhatsappOtp = async (otpString: string) => {
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      // Simulate API call delay
      await new Promise((resolve) => setTimeout(resolve, 800));
      if (otpString.length !== 6) {
        setError('Please enter a 6-digit code');
        return;
      }
      toast.success('WhatsApp Verified Successfully! (Simulated)');
      setCurrentStep('email');
      setSuccess('');
    } catch (err) {
      setError('Failed to verify WhatsApp OTP');
    } finally {
      setLoading(false);
    }
  };

  // ── Step 3: Email Verification handlers ──────────────────────────────────
  const handleSendEmailOtp = async () => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');
    try {
      // Simulate API call delay
      await new Promise((resolve) => setTimeout(resolve, 800));
      setEmailOtpSent(true);
      setSuccess('Email verification OTP sent successfully (Simulated - enter any 6 digits).');
      toast.success('Email OTP Sent (Simulated)');
    } catch (err) {
      setError('Failed to send Email OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmailOtp = async (otpString: string) => {
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      // Simulate API call delay
      await new Promise((resolve) => setTimeout(resolve, 800));
      if (otpString.length !== 6) {
        setError('Please enter a 6-digit code');
        return;
      }
      toast.success('Email Verified Successfully! (Simulated)');
      setCurrentStep('success');
      if (onVerificationComplete) {
        onVerificationComplete();
      }
    } catch (err) {
      setError('Failed to verify Email OTP');
    } finally {
      setLoading(false);
    }
  };

  // Steps breadcrumb/navigation display helper
  const renderStepper = () => {
    const steps: { key: Step; label: string; icon: any }[] = [
      { key: 'sms', label: 'SMS', icon: Phone },
      { key: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
      { key: 'email', label: 'Email', icon: Mail },
    ];

    return (
      <div className="flex items-center justify-center w-full mb-8 mt-2 px-4">
        {steps.map((s, index) => {
          const StepIcon = s.icon;
          const isActive = currentStep === s.key;
          const isCompleted =
            (currentStep === 'whatsapp' && index < 1) ||
            (currentStep === 'email' && index < 2) ||
            currentStep === 'success';

          return (
            <div key={s.key} className="flex items-center">
              <button
                type="button"
                onClick={() => handleStepSwitch(s.key)}
                className="flex flex-col items-center relative focus:outline-none group cursor-pointer"
              >
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-300 border-2 group-hover:scale-105 active:scale-95 ${
                    isActive
                      ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-500/20 scale-110'
                      : isCompleted
                      ? 'bg-green-500 border-green-500 text-white'
                      : 'bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-700 text-gray-400 dark:text-gray-500 group-hover:border-gray-400 dark:group-hover:border-gray-600'
                  }`}
                >
                  <StepIcon className="w-5 h-5" />
                </div>
                <span
                  className={`absolute -bottom-6 text-xs font-semibold whitespace-nowrap transition-colors duration-300 group-hover:text-blue-500 ${
                    isActive
                      ? 'text-blue-600 dark:text-blue-400'
                      : isCompleted
                      ? 'text-green-500'
                      : 'text-gray-400 dark:text-gray-500'
                  }`}
                >
                  {s.label}
                </span>
              </button>
              {index < steps.length - 1 && (
                <div
                  className={`w-16 sm:w-24 h-0.5 mx-2 transition-colors duration-300 ${
                    isCompleted ? 'bg-green-500' : 'bg-gray-200 dark:bg-gray-700'
                  }`}
                />
              )}
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Verify Client: ${client.firstName || ''} ${client.lastName || ''}`}
      description={currentStep === 'success' ? '' : 'Complete the verification steps for SMS, WhatsApp, and Email.'}
      maxWidth="xl"
      accent={currentStep === 'success' ? 'green' : 'blue'}
    >
      {currentStep !== 'success' && renderStepper()}

      <div className="mt-8 min-h-[300px]">
        {/* Error / Success Alerts */}
        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 flex items-start gap-2 text-sm animate-pulse">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="mb-4 p-3 rounded-lg bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900/50 text-green-600 dark:text-green-400 flex items-start gap-2 text-sm">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* ── Step 1: SMS Verification UI ── */}
        {currentStep === 'sms' && (
          <div className="space-y-6">
            {!smsOtpSent ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                    <Phone className="w-5 h-5 text-blue-600" />
                    SMS Verification
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Enter the client's mobile number to send a verification code.
                  </p>
                </div>

                <div className="flex gap-2">
                  <SearchablePhoneDropdown
                    value={smsPhoneCode}
                    onChange={(code) => setSmsPhoneCode(code)}
                  />
                  <input
                    type="text"
                    value={smsPhone}
                    onChange={(e) => setSmsPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    placeholder="Enter phone number"
                    className="flex-1 px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                  />
                </div>

                <button
                  type="button"
                  onClick={handleSendSmsOtp}
                  disabled={loading || smsPhone.length !== 10}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading && (
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  )}
                  Send SMS OTP
                </button>
              </div>
            ) : (
              <div>
                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  Verification OTP sent to {smsPhoneCode} {smsPhone}
                </h4>
                <OTPVerifyScreen
                  email=""
                  destinationLabel={`${smsPhoneCode}${smsPhone}`}
                  onSubmit={handleVerifySmsOtp}
                  onResend={handleSendSmsOtp}
                  onBack={() => setSmsOtpSent(false)}
                  loading={loading}
                  error={error}
                  success={success}
                  submitLabel="Verify SMS & Continue"
                  inputIdPrefix="sms-verify-otp"
                />
              </div>
            )}
          </div>
        )}

        {/* ── Step 2: WhatsApp Verification UI ── */}
        {currentStep === 'whatsapp' && (
          <div className="space-y-6">
            {!whatsappOtpSent ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                    <MessageCircle className="w-5 h-5 text-green-500" />
                    WhatsApp Verification
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Send a verification code via WhatsApp.
                  </p>
                </div>

                <div className="space-y-3 bg-gray-50 dark:bg-gray-800/40 p-4 rounded-xl border border-gray-100 dark:border-gray-800">
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                    Is the WhatsApp number the same as the SMS number? ({smsPhoneCode} {smsPhone})
                  </p>
                  <div className="flex gap-4 mt-2">
                    <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-600 dark:text-gray-400">
                      <input
                        type="radio"
                        checked={isWhatsappSameAsSms}
                        onChange={() => setIsWhatsappSameAsSms(true)}
                        className="w-4 h-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                      />
                      Yes, same number
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-600 dark:text-gray-400">
                      <input
                        type="radio"
                        checked={!isWhatsappSameAsSms}
                        onChange={() => setIsWhatsappSameAsSms(false)}
                        className="w-4 h-4 text-blue-600 focus:ring-blue-500 border-gray-300"
                      />
                      No, different number
                    </label>
                  </div>
                </div>

                {!isWhatsappSameAsSms && (
                  <div className="flex gap-2 transition-all">
                    <SearchablePhoneDropdown
                      value={whatsappPhoneCode}
                      onChange={(code) => setWhatsappPhoneCode(code)}
                    />
                    <input
                      type="text"
                      value={whatsappPhone}
                      onChange={(e) => setWhatsappPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="Enter WhatsApp phone number"
                      className="flex-1 px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleSendWhatsappOtp}
                  disabled={loading || (!isWhatsappSameAsSms && whatsappPhone.length !== 10)}
                  className="w-full py-2.5 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading && (
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  )}
                  Send WhatsApp OTP
                </button>
              </div>
            ) : (
              <div>
                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  Verification OTP sent to WhatsApp: {isWhatsappSameAsSms ? smsPhoneCode : whatsappPhoneCode} {isWhatsappSameAsSms ? smsPhone : whatsappPhone}
                </h4>
                <OTPVerifyScreen
                  email=""
                  destinationLabel={`${isWhatsappSameAsSms ? smsPhoneCode : whatsappPhoneCode}${isWhatsappSameAsSms ? smsPhone : whatsappPhone}`}
                  onSubmit={handleVerifyWhatsappOtp}
                  onResend={handleSendWhatsappOtp}
                  onBack={() => setWhatsappOtpSent(false)}
                  loading={loading}
                  error={error}
                  success={success}
                  submitLabel="Verify WhatsApp & Continue"
                  inputIdPrefix="whatsapp-verify-otp"
                />
              </div>
            )}
          </div>
        )}

        {/* ── Step 3: Email Verification UI ── */}
        {currentStep === 'email' && (
          <div className="space-y-6">
            {!emailOtpSent ? (
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                    <Mail className="w-5 h-5 text-blue-600" />
                    Email Verification
                  </h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Enter the client's email address to send a verification code.
                  </p>
                </div>

                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="client@example.com"
                  className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                />

                <button
                  type="button"
                  onClick={handleSendEmailOtp}
                  disabled={loading || !email}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  {loading && (
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                  )}
                  Send Email OTP
                </button>
              </div>
            ) : (
              <div>
                <h4 className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-3">
                  Verification OTP sent to email: {email}
                </h4>
                <OTPVerifyScreen
                  email={email}
                  destinationLabel={email}
                  onSubmit={handleVerifyEmailOtp}
                  onResend={handleSendEmailOtp}
                  onBack={() => setEmailOtpSent(false)}
                  loading={loading}
                  error={error}
                  success={success}
                  submitLabel="Verify Email & Finish"
                  inputIdPrefix="email-verify-otp"
                />
              </div>
            )}
          </div>
        )}

        {/* ── Final Step: Success Screen UI ── */}
        {currentStep === 'success' && (
          <div className="flex flex-col items-center justify-center text-center py-6 space-y-4">
            <div className="w-16 h-16 bg-green-100 dark:bg-green-950/40 rounded-full flex items-center justify-center text-green-600 dark:text-green-400 animate-bounce">
              <ShieldCheck className="w-10 h-10" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">
              All Verifications Complete!
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 max-w-sm">
              The client's SMS mobile number, WhatsApp, and Email address have all been successfully verified.
            </p>

            <button
              type="button"
              onClick={onClose}
              className="mt-4 px-6 py-2 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg shadow-sm transition-colors"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
