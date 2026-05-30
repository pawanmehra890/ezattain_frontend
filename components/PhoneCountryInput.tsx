'use client';

import { formatPhoneNumber } from '@/lib/utils/phone';
import SearchablePhoneDropdown from './SearchablePhoneDropdown';

interface PhoneCountryInputProps {
  countryCode: string;
  phone: string;
  onCountryCodeChange: (code: string) => void;
  onPhoneChange: (phone: string) => void;
  placeholder?: string;
  required?: boolean;
  selectClassName?: string;
  inputClassName?: string;
}

export default function PhoneCountryInput({
  countryCode,
  phone,
  onCountryCodeChange,
  onPhoneChange,
  placeholder = 'Enter phone number',
  required = false,
  selectClassName = 'w-28 px-2 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent',
  inputClassName = 'flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent',
}: PhoneCountryInputProps) {
  return (
    <div className="flex gap-2">
      <SearchablePhoneDropdown
        value={countryCode}
        onChange={onCountryCodeChange}
        className="w-40 sm:w-48 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition cursor-pointer text-left flex items-center justify-between"
      />
      <input
        type="text"
        value={phone}
        onChange={(e) => onPhoneChange(formatPhoneNumber(e.target.value.replace(/\D/g, '')))}
        placeholder={placeholder}
        required={required}
        className={inputClassName}
      />
    </div>
  );
}
