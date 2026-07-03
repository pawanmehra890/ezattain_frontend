'use client';

import { useState, useEffect, useRef } from 'react';
import { TIMEZONES } from '@/app/facilities/timezones';

interface SearchableTimezoneDropdownProps {
  value: string;
  onChange: (tz: string) => void;
  className?: string;
  disabled?: boolean;
}

export default function SearchableTimezoneDropdown({
  value,
  onChange,
  className = 'w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition cursor-pointer text-left flex items-center justify-between text-sm',
  disabled = false,
}: SearchableTimezoneDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Filter timezones by search query
  const filteredTimezones = TIMEZONES.filter((tz) =>
    tz.toLowerCase().includes(searchQuery.toLowerCase())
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

  const handleSelect = (tz: string) => {
    onChange(tz);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Trigger Button */}
      <button
        type="button"
        disabled={disabled}
        onClick={handleToggle}
        className={`${className} ${disabled ? 'opacity-50 cursor-not-allowed bg-gray-50 dark:bg-gray-700' : ''}`}
      >
        <span className="truncate pr-2 font-medium">
          {value || <span className="text-gray-400 dark:text-gray-500 font-normal">— Select Timezone —</span>}
        </span>
        <svg
          className={`w-4 h-4 text-gray-400 flex-shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute z-50 mt-1 w-full rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-750 shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150">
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
                placeholder="Search timezone (e.g. New York, Tokyo...)"
                className="w-full pl-8 pr-3 py-1.5 text-sm rounded-md border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-1 focus:ring-blue-500 focus:border-blue-500 outline-none transition"
              />
            </div>
          </div>

          {/* Options List */}
          <ul className="max-h-60 overflow-y-auto py-1 text-sm">
            {filteredTimezones.length === 0 ? (
              <li className="px-3 py-2 text-center text-xs text-gray-500 dark:text-gray-400">
                No timezone found
              </li>
            ) : (
              filteredTimezones.map((tz) => {
                const isSelected = tz === value;
                return (
                  <li key={tz}>
                    <button
                      type="button"
                      onClick={() => handleSelect(tz)}
                      className={`w-full px-3 py-2 flex items-center justify-between text-left transition-colors hover:bg-blue-50 dark:hover:bg-blue-900/30 ${
                        isSelected
                          ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-600 dark:text-blue-400 font-semibold'
                          : 'text-gray-700 dark:text-gray-300'
                      }`}
                    >
                      <span className="truncate pr-2 font-medium">{tz}</span>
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
