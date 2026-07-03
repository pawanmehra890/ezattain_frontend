'use client';

import { useState, useEffect, useMemo } from 'react';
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
  type ExtendedClient,
} from '@/lib/api/clients';
import {
  sendEmployeePhoneOtp,
  verifyEmployeeSmsOtp,
  sendEmployeeWhatsappOtp,
  verifyEmployeeWhatsappOtp,
  sendEmployeeEmailVerification,
} from '@/lib/api/employees';
import toast from 'react-hot-toast';

export type VerificationTargetType = 'client' | 'employee';

export interface VerificationSubject {
  id: string | number;
  displayName?: string;
  phone?: string;
  countryCode?: string;
  email?: string;
}

export interface VerificationWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** @deprecated Use subject + targetType instead */
  client?: ExtendedClient | null;
  subject?: VerificationSubject | null;
  targetType?: VerificationTargetType;
  onVerificationComplete?: () => void;
}

type Step = 'sms' | 'whatsapp' | 'email' | 'success';

export default function VerificationWizardModal({
  isOpen,
  onClose,
  client,
  subject: subjectProp,
  targetType: targetTypeProp,
  onVerificationComplete,
}: VerificationWizardModalProps) {
  const targetType: VerificationTargetType =
    targetTypeProp ?? (client ? 'client' : 'employee');
  const subject: VerificationSubject | null = useMemo(() => {
    return (
      subjectProp ??
      (client
        ? {
            id: client.enrollId || client.id || client._id || '',
            displayName: `${client.firstName || ''} ${client.lastName || ''}`.trim(),
            phone: client.phone,
            countryCode: client.countryCode,
            email: client.email,
          }
        : null)
    );
  }, [subjectProp, client]);
  const entityLabel = targetType === 'employee' ? 'Employee' : 'Client';
  const personLabel = targetType === 'employee' ? 'employee' : 'client';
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

  // Initialize form fields when subject changes
  useEffect(() => {
    if (subject) {
      setCurrentStep('sms');
      setError('');
      setSuccess('');
      setSmsOtpSent(false);
      setWhatsappOtpSent(false);
      setEmailOtpSent(false);
      setIsWhatsappSameAsSms(true);

      const fullPhone = subject.phone || '';
      const phoneDigits = fullPhone.replace(/\D/g, '').slice(0, 10);
      setSmsPhone(phoneDigits);
      setWhatsappPhone(phoneDigits);
      setSmsPhoneCode(subject.countryCode || '+1');
      setWhatsappPhoneCode(subject.countryCode || '+1');
      setEmail(subject.email || '');
    }
  }, [subject, isOpen]);

  if (!subject) return null;

  const subjectId = String(subject.id);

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
      const res =
        targetType === 'employee'
          ? await sendEmployeePhoneOtp(smsPhone, smsPhoneCode)
          : await sendClientPhoneOtp(smsPhone, smsPhoneCode);
      if (res.error) {
        setError(res.error);
        return;
      }
      setSmsOtpSent(true);
      setSuccess(res.message || 'OTP sent successfully to the mobile number.');
      toast.success('SMS OTP Sent');
    } catch (err) {
      setError('Failed to send SMS OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySmsOtp = async (otpString: string) => {
    if (otpString.length !== 6) {
      setError('Please enter a 6-digit code');
      return;
    }
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const res =
        targetType === 'employee'
          ? await verifyEmployeeSmsOtp(subjectId, smsPhone, otpString, smsPhoneCode)
          : await verifyClientSmsOtp(subjectId, smsPhone, otpString, smsPhoneCode);
      if (res.error) {
        setError(res.error);
        return;
      }
      toast.success('SMS Verified Successfully!');
      // Refresh the parent table so the verified phone/status shows up immediately
      onVerificationComplete?.();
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
    const activeCode = isWhatsappSameAsSms ? smsPhoneCode : whatsappPhoneCode;

    if (!activePhone || activePhone.length !== 10) {
      setError('Please enter a valid 10-digit WhatsApp number');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const res =
        targetType === 'employee'
          ? await sendEmployeeWhatsappOtp(activePhone, activeCode)
          : await sendClientWhatsappOtp(activePhone, activeCode);
      if (res.error) {
        setError(res.error);
        return;
      }
      setWhatsappOtpSent(true);
      setSuccess(res.message || 'WhatsApp OTP sent successfully.');
      toast.success('WhatsApp OTP Sent');
    } catch (err) {
      setError('Failed to send WhatsApp OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyWhatsappOtp = async (otpString: string) => {
    if (otpString.length !== 6) {
      setError('Please enter a 6-digit code');
      return;
    }
    const activePhone = isWhatsappSameAsSms ? smsPhone : whatsappPhone;
    const activeCode = isWhatsappSameAsSms ? smsPhoneCode : whatsappPhoneCode;
    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const res =
        targetType === 'employee'
          ? await verifyEmployeeWhatsappOtp(subjectId, activePhone, otpString, activeCode)
          : await verifyClientWhatsappOtp(subjectId, activePhone, otpString, activeCode);
      if (res.error) {
        setError(res.error);
        return;
      }
      toast.success('WhatsApp Verified Successfully!');
      // Refresh the parent table so the verified WhatsApp number/status shows up immediately
      onVerificationComplete?.();
      setCurrentStep('email');
      setSuccess('');
    } catch (err) {
      setError('Failed to verify WhatsApp OTP');
    } finally {
      setLoading(false);
    }
  };

  // ── Step 3: Email Verification handler (link-based) ───────────────────────
  // The client receives a verification link by email; verification completes when
  // they click that link, so the wizard only needs to trigger the send.
  const handleSendEmailVerification = async () => {
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter a valid email address');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');
    try {
      const res =
        targetType === 'employee'
          ? await sendEmployeeEmailVerification(subjectId, email)
          : await sendClientEmailOtp(subjectId, email);
      if (res.error) {
        setError(res.error);
        return;
      }
      setEmailOtpSent(true);
      toast.success('Verification email sent');
      setCurrentStep('success');
      if (onVerificationComplete) {
        onVerificationComplete();
      }
    } catch (err) {
      setError('Failed to send verification email');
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
      title={`Verify ${entityLabel}: ${subject.displayName || ''}`}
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
                    Enter the {personLabel}&apos;s mobile number to send a verification code.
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

        {/* ── Step 3: Email Verification UI (link-based) ── */}
        {currentStep === 'email' && (
          <div className="space-y-6">
            <div className="space-y-4">
              <div>
                <h3 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
                  <Mail className="w-5 h-5 text-blue-600" />
                  Email Verification
                </h3>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                  Enter the {personLabel}&apos;s email address. A verification link will be sent — the {personLabel} verifies by clicking the link in their inbox.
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
                onClick={handleSendEmailVerification}
                disabled={loading || !email}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading && (
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                )}
                Send Verification Email & Finish
              </button>
            </div>
          </div>
        )}

        {/* ── Final Step: Success Screen UI ── */}
        {currentStep === 'success' && (
          <div className="flex flex-col items-center justify-center text-center py-6 space-y-4">
            <div className="w-16 h-16 bg-green-100 dark:bg-green-950/40 rounded-full flex items-center justify-center text-green-600 dark:text-green-400 animate-bounce">
              <ShieldCheck className="w-10 h-10" />
            </div>
            <h3 className="text-xl font-bold text-gray-900 dark:text-white">
              Verification Complete!
            </h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 max-w-sm">
              The {personLabel}&apos;s SMS and WhatsApp numbers have been successfully verified. A verification email has also been sent and will be confirmed once the {personLabel} clicks the verification link in their inbox.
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
