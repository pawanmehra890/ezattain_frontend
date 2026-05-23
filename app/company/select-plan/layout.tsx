'use client';

import DashboardLayout from '@/components/DashboardLayout';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useAuth } from '@/contexts/AuthContext';

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const showSidebar = !isLoading && user?.role === 'company' && user?.hasPlan === true;

  return (
    <ProtectedRoute skipCompanyPlanCheck>
      {showSidebar ? <DashboardLayout>{children}</DashboardLayout> : children}
    </ProtectedRoute>
  );
}
