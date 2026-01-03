'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

export default function CheckOutPage() {
  const router = useRouter();

  useEffect(() => {
    // Redirect to check-in page which has both check-in and check-out functionality
    router.replace('/check-in');
  }, [router]);

  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="text-center">
        <p className="text-gray-600 dark:text-gray-400">Redirecting to check-in page...</p>
      </div>
    </div>
  );
}
