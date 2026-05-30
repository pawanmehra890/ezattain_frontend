'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Check, Star, Zap, Building2, ArrowRight, Calendar, Clock, History } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { routes } from '@/lib/routes';
import {
  getAvailablePlans,
  getCompanySubscription,
  getCompanySubscriptionHistory,
  subscribeToPlan,
  type MemberPlanOption,
  type CompanySubscriptionHistoryItem,
} from '@/lib/api/memberPlans';
import { getShelters } from '@/lib/api/shelters';

const INTERVAL_LABELS: Record<string, string> = {
  weekly: 'week',
  monthly: 'month',
  quarterly: 'quarter',
  semi_annual: '6 months',
  yearly: 'year',
};

const STATUS_STYLES: Record<string, string> = {
  active: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30',
  trial: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/30',
  past_due: 'bg-orange-500/10 text-orange-700 dark:text-orange-400 border border-orange-500/30',
  expired: 'bg-muted text-muted-foreground border border-border',
  cancelled: 'bg-destructive/10 text-destructive border border-destructive/30',
};

function formatDate(value: string | null | undefined) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

function SubscriptionStatusBadge({ status }: { status: string }) {
  const label = status.replace(/_/g, ' ');
  return (
    <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium capitalize ${STATUS_STYLES[status] ?? STATUS_STYLES.expired}`}>
      {label}
    </span>
  );
}

function getPlanIcon(name: string) {
  const normalized = name.toLowerCase();
  if (normalized.includes('enterprise')) return Building2;
  if (normalized.includes('professional') || normalized.includes('pro')) return Star;
  if (normalized.includes('starter')) return Zap;
  return Star;
}

function isCustomPlan(plan: MemberPlanOption) {
  const normalized = plan.name.toLowerCase();
  return normalized.includes('enterprise') || plan.price <= 0;
}

function getPlanFeatures(plan: MemberPlanOption): string[] {
  if (plan.features?.length) {
    return plan.features.filter((f) => f.included).map((f) => (f.value ? `${f.label}: ${f.value}` : f.label));
  }
  return [];
}

export default function CompanySelectPlanPage() {
  const { user, isLoading, updateUser, selectCompanyShelter } = useAuth();
  const router = useRouter();
  const [plans, setPlans] = useState<MemberPlanOption[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [subscriptionHistory, setSubscriptionHistory] = useState<CompanySubscriptionHistoryItem[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [subscribingId, setSubscribingId] = useState<string | null>(null);

  const loadPlanData = async (shelterId?: string) => {
    setLoadingPlans(true);
    const [plansRes, subscriptionRes, historyRes] = await Promise.all([
      getAvailablePlans(),
      getCompanySubscription(shelterId),
      getCompanySubscriptionHistory(shelterId),
    ]);

    if (plansRes.error) {
      toast.error(plansRes.error);
      setPlans([]);
    } else {
      setPlans(plansRes.data ?? []);
    }

    if (subscriptionRes.error) {
      toast.error(subscriptionRes.error);
      setSelectedPlanId(null);
    } else {
      setSelectedPlanId(subscriptionRes.data?.planId ?? null);
    }

    if (historyRes.error) {
      toast.error(historyRes.error);
      setSubscriptionHistory([]);
    } else {
      setSubscriptionHistory(historyRes.data ?? []);
    }

    setLoadingPlans(false);
  };

  useEffect(() => {
    if (isLoading || !user || user.role !== 'company') return;
    void loadPlanData(user.shelterId);
  }, [isLoading, user]);

  useEffect(() => {
    if (isLoading) return;
    if (!user || user.role !== 'company') {
      router.replace(routes.login);
    }
  }, [user, isLoading, router]);

  const completeCompanyLogin = async () => {
    try {
      const res = await getShelters({ noPagination: true, requireCredentials: true });
      const raw = res.data?.data as any;
      const list = Array.isArray(raw) ? raw : raw?.data ?? [];
      const active = list.filter((s: any) => s.isActive !== false);

      if (active.length === 0) {
        router.replace(routes.companyShelters);
        return;
      }

      const shelter = active[0];
      selectCompanyShelter({ id: shelter._id, name: shelter.name, code: shelter.code ?? undefined });
      router.replace(routes.dashboard);
    } catch {
      router.replace(routes.dashboard);
    }
  };

  const handleSelectPlan = async (plan: MemberPlanOption) => {
    if (selectedPlanId === plan.id) return;

    if (isCustomPlan(plan)) {
      window.location.href = '/home#contact';
      return;
    }

    setSubscribingId(plan.id);
    try {
      const res = await subscribeToPlan(plan.id, user?.shelterId);
      if (res.error) {
        toast.error(res.error);
        return;
      }

      const subscribedPlanId = res.data?.planId ?? plan.id;
      setSelectedPlanId(subscribedPlanId);
      updateUser({ hasPlan: true });

      if (res.data?.message === 'Plan already selected') {
        toast.success(`You are on the ${res.data?.planName || plan.name} plan`);
        return;
      }

      toast.success(res.data?.message || `Subscribed to ${plan.name}`);
      await loadPlanData(user?.shelterId);
      await completeCompanyLogin();
    } finally {
      setSubscribingId(null);
    }
  };

  if (isLoading || !user || user.role !== 'company') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#ff2d78]" />
      </div>
    );
  }

  const showSidebar = user.hasPlan === true;

  return (
    <div
      className={
        showSidebar
          ? 'relative overflow-hidden -m-4 lg:-m-6 py-8 px-4'
          : 'min-h-screen bg-background relative overflow-hidden py-16 px-4'
      }
    >
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-20 left-10 w-72 h-72 bg-gradient-to-br from-[hsl(var(--coral))]/20 to-transparent rounded-full blur-3xl" />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-gradient-to-br from-[hsl(var(--purple))]/20 to-transparent rounded-full blur-3xl" />
      </div>

      <div className="max-w-6xl mx-auto relative z-10">
        <div className="text-center mb-16">
          <span className="inline-block px-5 py-2 bg-primary/10 text-primary rounded-full text-sm font-semibold mb-4 border border-primary/20">
            Pricing
          </span>
          <h1 className="text-3xl md:text-4xl lg:text-5xl font-bold text-foreground mb-4">
            Simple, Transparent{' '}
            <span className="bg-gradient-to-r from-primary to-[hsl(var(--purple))] bg-clip-text text-transparent">
              Pricing
            </span>
          </h1>
          <p className="text-muted-foreground max-w-2xl mx-auto text-lg">
            Choose the plan that fits your organization&apos;s needs. All plans include a 14-day free trial.
          </p>
        </div>

        {loadingPlans ? (
          <div className="flex justify-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#ff2d78]" />
          </div>
        ) : plans.length === 0 ? (
          <div className="max-w-lg mx-auto text-center bg-card border border-border rounded-2xl p-10">
            <Building2 className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-lg font-semibold text-foreground mb-2">No plans available yet</h2>
            <p className="text-sm text-muted-foreground">
              Please contact your administrator to configure subscription plans.
            </p>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {plans.map((plan) => {
                const Icon = getPlanIcon(plan.name);
                const popular = !!plan.isPopular;
                const selected = selectedPlanId === plan.id;
                const custom = isCustomPlan(plan);
                const features = getPlanFeatures(plan);
                const interval = INTERVAL_LABELS[plan.billingInterval] || plan.billingInterval || 'month';
                const isSubmitting = subscribingId === plan.id;
                const isDisabled = selected || isSubmitting;

                return (
                  <div key={plan.id} className="relative">
                    {selected && (
                      <div className="absolute -top-4 left-1/2 -translate-x-1/2 z-10">
                        <span className="bg-emerald-500 text-white px-4 py-1 rounded-full text-sm font-semibold shadow-lg">
                          Current Plan
                        </span>
                      </div>
                    )}
                    {!selected && popular && (
                      <div className="absolute -top-4 left-1/2 -translate-x-1/2 z-10">
                        <span className="bg-gradient-to-r from-[hsl(var(--coral))] to-[hsl(var(--magenta))] text-white px-4 py-1 rounded-full text-sm font-semibold shadow-lg">
                          Most Popular
                        </span>
                      </div>
                    )}

                    <div
                      className={`h-full flex flex-col rounded-2xl border transition-all duration-300 ${selected
                          ? 'border-2 border-emerald-500 shadow-2xl shadow-emerald-500/20 bg-gradient-to-b from-card to-emerald-500/5'
                          : popular
                            ? 'border-2 border-primary shadow-2xl shadow-primary/20 bg-gradient-to-b from-card to-primary/5'
                            : 'border border-border hover:border-primary/30 hover:shadow-xl bg-card'
                        }`}
                    >
                      <div className="p-6 text-center border-b border-border">
                        <div
                          className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center mb-4 ${popular
                              ? 'bg-gradient-to-br from-[hsl(var(--coral))] to-[hsl(var(--magenta))]'
                              : 'bg-gradient-to-br from-muted to-muted/50'
                            }`}
                        >
                          <Icon className={`w-7 h-7 ${popular ? 'text-white' : 'text-foreground'}`} />
                        </div>
                        <h3 className="text-2xl font-bold mb-1">{plan.name}</h3>
                        <p className="text-muted-foreground text-sm">
                          {plan.description || 'Flexible plan for your team'}
                        </p>
                        <div className="mt-4">
                          {custom ? (
                            <div className="text-3xl md:text-4xl font-bold text-foreground">Custom</div>
                          ) : (
                            <div className="flex items-baseline justify-center gap-1">
                              <span className="text-4xl md:text-5xl font-bold text-foreground">
                                ${Number(plan.price).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                              </span>
                              <span className="text-muted-foreground">/{interval}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="p-6 flex-1">
                        {features.length > 0 ? (
                          <ul className="space-y-3">
                            {features.map((feature) => (
                              <li key={feature} className="flex items-center gap-3">
                                <div
                                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${popular
                                      ? 'bg-gradient-to-br from-[hsl(var(--coral))] to-[hsl(var(--magenta))]'
                                      : 'bg-primary/20'
                                    }`}
                                >
                                  <Check className={`w-3 h-3 ${popular ? 'text-white' : 'text-primary'}`} />
                                </div>
                                <span className="text-muted-foreground text-sm">{feature}</span>
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-muted-foreground text-center py-4">
                            Contact us for full feature details.
                          </p>
                        )}
                      </div>

                      <div className="p-6 pt-0">
                        <button
                          type="button"
                          onClick={() => handleSelectPlan(plan)}
                          disabled={isDisabled}
                          className={`w-full py-3 rounded-xl font-semibold transition-all inline-flex items-center justify-center gap-2 disabled:cursor-not-allowed ${
                            selected
                              ? 'border-2 border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 opacity-100'
                              : popular
                                ? 'bg-gradient-to-r from-[hsl(var(--coral))] to-[hsl(var(--magenta))] text-white shadow-lg hover:opacity-90 disabled:opacity-60'
                                : 'border-2 border-border hover:border-primary bg-transparent hover:bg-primary/5 text-foreground disabled:opacity-60'
                          }`}
                        >
                          {isSubmitting
                            ? 'Processing…'
                            : selected
                              ? 'Current Plan'
                              : custom
                                ? 'Request Demo'
                                : 'Start Free Trial'}
                          {!isSubmitting && !selected && <ArrowRight className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="text-center text-muted-foreground mt-12">
              All plans include SSL security, automatic backups, and 99.9% uptime guarantee.
            </p>

            <div className="mt-16 bg-card border border-border rounded-2xl overflow-hidden">
              <div className="px-6 py-5 border-b border-border flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                  <History className="w-5 h-5 text-primary" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-foreground">Subscription History</h2>
                  <p className="text-sm text-muted-foreground">Your past and current plan subscriptions</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-muted/40">
                      {['Plan', 'Status', 'Start Date', 'End Date', 'Amount', 'Subscribed On'].map((heading) => (
                        <th key={heading} className="text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground px-6 py-3">
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {subscriptionHistory.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-6 py-10 text-center text-muted-foreground">
                          No subscription history yet.
                        </td>
                      </tr>
                    ) : (
                      subscriptionHistory.map((item) => {
                        const interval = INTERVAL_LABELS[item.billingInterval ?? ''] || item.billingInterval || 'month';
                        return (
                          <tr key={item.id} className="border-b border-border/60 last:border-b-0 hover:bg-muted/20 transition-colors">
                            <td className="px-6 py-4">
                              <div className="font-medium text-foreground">{item.planName || '—'}</div>
                              {item.shelterName && (
                                <div className="text-xs text-muted-foreground mt-0.5">{item.shelterName}</div>
                              )}
                            </td>
                            <td className="px-6 py-4">
                              <SubscriptionStatusBadge status={item.status} />
                            </td>
                            <td className="px-6 py-4 text-muted-foreground">
                              <span className="inline-flex items-center gap-1.5">
                                <Calendar className="w-4 h-4 shrink-0" />
                                {formatDate(item.startDate)}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-muted-foreground">
                              {item.endDate ? (
                                <span className="inline-flex items-center gap-1.5">
                                  <Clock className="w-4 h-4 shrink-0" />
                                  {formatDate(item.endDate)}
                                </span>
                              ) : (
                                <span className="text-xs">No expiry</span>
                              )}
                            </td>
                            <td className="px-6 py-4 font-medium text-foreground">
                              {item.price != null
                                ? `$${Number(item.price).toLocaleString(undefined, { maximumFractionDigits: 0 })}/${interval}`
                                : '—'}
                            </td>
                            <td className="px-6 py-4 text-muted-foreground">{formatDate(item.createdAt)}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
