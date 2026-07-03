'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { routes, companyNeedsPlanSelection } from '@/lib/routes';
import { checkLocalStorageAuth, getStoredUser } from '@/lib/auth/session';

export default function CompanyPlanGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const isAuth = isAuthenticated || checkLocalStorageAuth();
  const activeUser = user ?? getStoredUser();
  const needsPlan = isAuth && companyNeedsPlanSelection(activeUser);
  const onPlanPage = pathname === routes.companySelectPlan;

  useEffect(() => {
    if (isLoading || !needsPlan || onPlanPage) return;
    router.replace(routes.companySelectPlan);
  }, [isLoading, needsPlan, onPlanPage, router]);

  if (isLoading) {
    return <>{children}</>;
  }

  if (needsPlan && !onPlanPage) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto" />
          <p className="mt-4 text-gray-600 dark:text-gray-400">Loading...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
