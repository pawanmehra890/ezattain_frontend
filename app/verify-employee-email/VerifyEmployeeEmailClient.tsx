'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { verifyEmployeeEmail } from '@/lib/api/employees';
import { routes } from '@/lib/routes';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') || '';
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [employeeName, setEmployeeName] = useState('');

  useEffect(() => {
    if (!token) {
      setLoading(false);
      setError('Invalid verification link.');
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError('');
    setSuccess('');

    verifyEmployeeEmail(token)
      .then((res) => {
        if (cancelled) return;
        setSuccess(res.message || 'Email verified successfully.');
        if (res.name) setEmployeeName(res.name);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Verification failed.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gray-50 dark:bg-gray-900">
      <div className="w-full max-w-md rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-lg p-8 text-center">
        <img src="/logo.png" alt="Ezattain" className="h-12 mx-auto mb-6" />
        {loading || error ? (
          <h1 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Email Verification</h1>
        ) : null}
        {success && (
          <h1 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">Congratulations</h1>
        )}

        {loading && (
          <p className="text-gray-600 dark:text-gray-400">Verifying your email…</p>
        )}

        {!loading && error && (
          <div className="space-y-4">
            <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
            <Link href={routes.login} className="text-blue-600 hover:underline text-sm font-medium">
              Go to Home
            </Link>
          </div>
        )}

        {!loading && success && (
          <div className="space-y-4">
            <p className="text-green-600 dark:text-green-400 text-sm">{success}</p>
            {employeeName && (
              <p className="text-gray-600 dark:text-gray-400 text-sm">
                Thank you, <strong>{employeeName}</strong>. Your email has been verified successfully.
              </p>
            )}
            <Link href={routes.home} className="text-blue-600 hover:underline text-sm font-medium">
              Go to Home
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

export default function VerifyEmployeeEmailClient() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center text-gray-600">Loading…</div>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
