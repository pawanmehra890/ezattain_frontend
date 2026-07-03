'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
  canAddPlanResource,
  getCompanyPlanLimits,
  type CompanyPlanLimits,
  type PlanResourceKey,
} from '@/lib/api/memberPlans';

export function useCompanyPlanLimits(enabled = true) {
  const { user } = useAuth();
  const [limits, setLimits] = useState<CompanyPlanLimits | undefined>();
  const [loading, setLoading] = useState(false);

  const reload = async () => {
    if (!enabled || user?.role !== 'company') {
      setLimits(undefined);
      return;
    }

    setLoading(true);
    const res = await getCompanyPlanLimits();
    if (res.data) setLimits(res.data);
    setLoading(false);
  };

  useEffect(() => {
    reload();
  }, [enabled, user?.role]);

  const canAdd = (resource: PlanResourceKey) => canAddPlanResource(limits, resource);

  return { limits, loading, canAdd, reload };
}
