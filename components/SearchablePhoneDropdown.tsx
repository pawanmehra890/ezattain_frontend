'use client';

import { useState, useEffect, useRef } from 'react';
import { COUNTRY_CODES } from '@/lib/constants/countryCodes';

interface SearchablePhoneDropdownProps {
  value: string;
  onChange: (code: string) => void;
  className?: string;
  disabled?: boolean;
}

export default function SearchablePhoneDropdown({
  value,
  onChange,
  className = 'w-40 sm:w-48 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition cursor-pointer text-left flex items-center justify-between',
  disabled = false,
}: SearchablePhoneDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Maintain selected country object as state to resolve selection ambiguity
  // when multiple countries share the same dial code (e.g. US and Canada (+1))
  const [selectedCountry, setSelectedCountry] = useState(() => {
    return COUNTRY_CODES.find((c) => c.code === value) || COUNTRY_CODES[0];
  });

  // Sync state if value changes from outside
  useEffect(() => {
    if (value !== selectedCountry.code) {
      const found = COUNTRY_CODES.find((c) => c.code === value);
      if (found) {
        setSelectedCountry(found);
      }
    }
  }, [value, selectedCountry.code]);

  // Filter country codes by search query (name, code, flag)
  const filteredCountries = COUNTRY_CODES.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.code.includes(searchQuery) ||
      c.flag.includes(searchQuery)
  );

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Autofocus the search input when dropdown opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
    } else {
      setSearchQuery('');
    }
  }, [isOpen]);

  const handleToggle = () => {
    if (!disabled) setIsOpen(!isOpen);
  };

  const handleSelect = (country: typeof COUNTRY_CODES[0]) => {
    setSelectedCountry(country);
    onChange(country.code);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative inline-block w-40 sm:w-48">
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        className={`${className} ${disabled ? 'opacity-50 cursor-not-allowed bg-gray-50 dark:bg-gray-700' : ''}`}
      >
        <span className="truncate flex items-center gap-2">
          <span className="text-base">{selectedCountry.flag}</span>
          <span className="font-medium text-sm">{selectedCountry.code}</span>
          <span className="text-xs text-gray-400 dark:text-gray-500 truncate hidden sm:inline">
            ({selectedCountry.name})
          </span>
        </span>
        <svg
          className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute z-50 mt-1 w-64 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-750 shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150">
          {/* Search Input Box */}
          <div className="p-2 border-b border-gray-150 dark:border-gray-700 bg-gray-50 dark:bg-gray-850">
            <div className="relative flex items-center">
              <svg
                className="absolute left-2.5 w-4 h-4 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search country or code..."
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                data-lpignore="true"
                data-form-type="other"
                className="w-full pl-8 pr-3 py-1.5 text-sm rounded-md border border-gray-250 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition"
              />
            </div>
          </div>

          {/* Options List */}
          <ul className="max-h-56 overflow-y-auto py-1 text-sm">
            {filteredCountries.length === 0 ? (
              <li className="px-3 py-2 text-center text-xs text-gray-500 dark:text-gray-400">
                No country found
              </li>
            ) : (
              filteredCountries.map((c) => {
                const isSelected = c.name === selectedCountry.name && c.code === selectedCountry.code;
                return (
                  <li key={`${c.flag}-${c.code}-${c.name}`}>
                    <button
                      type="button"
                      onClick={() => handleSelect(c)}
                      className={`w-full px-3 py-2 flex items-center justify-between text-left transition-colors hover:bg-blue-50 dark:hover:bg-blue-900/30 ${
                        isSelected
                          ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 font-semibold'
                          : 'text-gray-700 dark:text-gray-300'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span className="text-base flex-shrink-0">{c.flag}</span>
                        <span className="font-medium">{c.code}</span>
                        <span className="text-xs text-gray-500 dark:text-gray-400 truncate">
                          {c.name}
                        </span>
                      </span>
                      {isSelected && (
                        <svg className="w-4 h-4 text-blue-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
