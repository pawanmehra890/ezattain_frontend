'use client';

import React, { useEffect, useRef } from 'react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  /** Sticky footer content — render action buttons here so they never scroll away */
  footer?: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '5xl' | '7xl';
  showCloseButton?: boolean;
  /** Optional colored left-border accent: 'blue' | 'green' | 'purple' | 'indigo' | 'yellow' */
  accent?: 'blue' | 'green' | 'purple' | 'indigo' | 'yellow';
  /** Allow dropdowns to overflow the modal panel boundaries without clipping */
  overflowVisible?: boolean;
}

const maxWidthClasses: Record<string, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
  '5xl': 'max-w-5xl',
  '7xl': 'max-w-7xl',
};

const accentClasses: Record<string, string> = {
  blue: 'border-l-blue-500',
  green: 'border-l-green-500',
  purple: 'border-l-purple-500',
  indigo: 'border-l-indigo-500',
  yellow: 'border-l-yellow-500',
};

export default function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  maxWidth = 'lg',
  showCloseButton = true,
  accent = 'blue',
  overflowVisible = false,
}: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);

  /* Close on Escape key */
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  /* Lock body scroll while open */
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      {/* ── Backdrop ───────────────────────────────────────────── */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fadeIn"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* ── Panel ──────────────────────────────────────────────── */}
      <div
        ref={panelRef}
        className={[
          'relative w-full flex flex-col',
          'bg-white dark:bg-gray-900',
          'rounded-xl shadow-2xl',
          'border border-gray-200 dark:border-gray-700',
          'border-l-4', accentClasses[accent],
          'animate-modalSlideIn',
          'max-h-[90vh] overflow-hidden',   // panel never exceeds viewport height
          maxWidthClasses[maxWidth],
        ].join(' ')}
      >
        {/* ── Header (fixed, never scrolls) ──────────────────── */}
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-gray-100 dark:border-gray-700/60 shrink-0">
          <div className="min-w-0">
            <h3
              id="modal-title"
              className="text-lg font-semibold text-gray-900 dark:text-white leading-snug truncate"
            >
              {title}
            </h3>
            {description && (
              <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
                {description}
              </p>
            )}
          </div>

          {showCloseButton && (
            <button
              onClick={onClose}
              aria-label="Close modal"
              className="shrink-0 mt-0.5 p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-blue-500 cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* ── Scrollable body ─────────────────────────────────── */}
        <div className={`overscroll-contain px-6 py-5 flex-1 min-h-0 ${overflowVisible ? 'overflow-visible' : 'overflow-y-auto'}`}>
          {children}
        </div>

        {/* ── Footer (fixed, never scrolls) ───────────────────── */}
        {footer && (
          <div className="shrink-0 px-6 py-4 border-t border-gray-100 dark:border-gray-700/60 bg-gray-50/80 dark:bg-gray-800/60 rounded-b-xl">
            {footer}
          </div>
        )}
      </div>

      {/* ── Keyframe animations ─────────────────────────────────── */}
      <style>{`
        @keyframes fadeIn    { from { opacity: 0; } to { opacity: 1; } }
        @keyframes modalIn   { from { opacity: 0; transform: translateY(-16px) scale(0.97); }
                               to   { opacity: 1; transform: translateY(0)      scale(1);    } }
        .animate-fadeIn       { animation: fadeIn  180ms ease forwards; }
        .animate-modalSlideIn { animation: modalIn 220ms cubic-bezier(0.16,1,0.3,1) forwards; }
      `}</style>
    </div>
  );
}
