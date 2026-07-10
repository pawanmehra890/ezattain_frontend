'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { Check, Star, Zap, Building2, ArrowRight, Calendar, Clock, History, Users, Printer } from 'lucide-react';
import Modal from '@/components/Modal';
import { useAuth } from '@/contexts/AuthContext';
import { routes } from '@/lib/routes';
import {
  getAvailablePlans,
  getCompanySubscription,
  getCompanySubscriptionHistory,
  subscribeToPlan,
  createCheckoutSession,
  type MemberPlanOption,
  type CompanySubscriptionHistoryItem,
} from '@/lib/api/memberPlans';
import { getShelters } from '@/lib/api/shelters';
import { validateCoupon } from '@/lib/api/coupons';
import { generateInvoicePDF } from '@/lib/utils/invoice';


const BILLING_LABELS: Record<string, string> = {
  monthly: 'month',
  yearly: 'year',
};

type BillingPeriod = 'monthly' | 'yearly';

function normalizeBillingPeriod(value: string | null | undefined): BillingPeriod | null {
  const normalized = value?.toLowerCase().trim();
  if (normalized === 'yearly' || normalized === 'year') return 'yearly';
  if (normalized === 'monthly' || normalized === 'month') return 'monthly';
  return null;
}


function resolveActiveSubscription(
  subscription: { planId?: string | null; billingInterval?: string | null; endDate?: string | null; status?: string | null } | null | undefined,
  history: CompanySubscriptionHistoryItem[],
) {
  if (subscription?.status === 'expired') {
    return { planId: null, billingInterval: null };
  }

  if (subscription?.endDate) {
    const end = new Date(subscription.endDate);
    const today = new Date();
    end.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    if (end < today) {
      return { planId: null, billingInterval: null };
    }
  }

  const fromApi = {
    planId: subscription?.planId ?? null,
    billingInterval: normalizeBillingPeriod(subscription?.billingInterval),
  };
  if (fromApi.planId && fromApi.billingInterval) return fromApi;

  const live = history.find((item) => item.status === 'active' || item.status === 'trial') ?? history[0];
  if (!live) return fromApi;

  return {
    planId: fromApi.planId ?? live.planId,
    billingInterval: fromApi.billingInterval ?? normalizeBillingPeriod(live.billingInterval),
  };
}

function getMonthlyUnitPrice(plan: MemberPlanOption) {
  return Number(plan.monthlyPrice ?? plan.price ?? 0);
}

function getUnitPrice(plan: MemberPlanOption, period: BillingPeriod) {
  if (period === 'yearly') {
    const yearly = Number(plan.yearlyPrice ?? 0);
    if (yearly > 0) return yearly;
  }
  return getMonthlyUnitPrice(plan);
}

function formatMoney(amount: number) {
  const hasCents = amount % 1 !== 0;
  return `$${amount.toLocaleString(undefined, {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  })}`;
}

function getYearlySavings(plan: MemberPlanOption) {
  const monthly = Number(plan.monthlyPrice ?? plan.price ?? 0);
  const yearly = Number(plan.yearlyPrice ?? 0);
  if (monthly <= 0 || yearly <= 0) return 0;
  return Math.max(0, Math.round((1 - yearly / monthly) * 100));
}

function BillingToggle({
  value,
  onChange,
  maxSavings,
}: {
  value: BillingPeriod;
  onChange: (v: BillingPeriod) => void;
  maxSavings: number;
}) {
  return (
    <div className="flex flex-col items-center gap-3 mb-12">
      <p className="text-sm font-medium text-muted-foreground">Choose your billing cycle</p>
      <div className="inline-flex rounded-2xl border border-border bg-card/80 backdrop-blur-sm p-1.5 shadow-lg shadow-primary/5">
        <button
          type="button"
          onClick={() => onChange('monthly')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all ${value === 'monthly'
            ? 'bg-gradient-to-r from-[hsl(var(--coral))] to-[hsl(var(--magenta))] text-white shadow-md'
            : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
            }`}
        >
          <Calendar className="w-4 h-4" />
          Monthly
        </button>
        <button
          type="button"
          onClick={() => onChange('yearly')}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all ${value === 'yearly'
            ? 'bg-gradient-to-r from-[hsl(var(--coral))] to-[hsl(var(--magenta))] text-white shadow-md'
            : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
            }`}
        >
          <Clock className="w-4 h-4" />
          Yearly
          {maxSavings > 0 && value !== 'yearly' && (
            <span className="text-[10px] font-bold bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full">
              -{maxSavings}%
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

function PlanPriceDisplay({
  unitPrice,
  billingLabel,
  custom,
  billingPeriod,
  yearlySavings = 0,
}: {
  unitPrice: number;
  billingLabel: string;
  custom: boolean;
  billingPeriod: BillingPeriod;
  yearlySavings?: number;
}) {
  if (custom) {
    return <div className="text-3xl md:text-4xl font-bold text-foreground">Custom</div>;
  }

  const exampleClients = 10;
  const exampleTotal = billingPeriod === 'yearly'
    ? unitPrice * exampleClients * 12
    : unitPrice * exampleClients;
  const exampleSuffix = billingPeriod === 'yearly' ? '/year' : '';
  const showSavingsRibbon = billingPeriod === 'yearly' && yearlySavings > 0;

  return (
    <div className="mt-5 mx-auto w-full max-w-[260px]">
      <div className="relative rounded-2xl border border-border/80 bg-gradient-to-b from-muted/30 to-transparent overflow-hidden">
        {showSavingsRibbon && <CornerSavingsRibbon savings={yearlySavings} />}
        <div className={`px-5 text-center ${showSavingsRibbon ? 'pt-5 pb-4 pr-9' : 'py-4'}`}>
          <p className="text-4xl md:text-5xl font-bold text-foreground tabular-nums leading-none">
            {formatMoney(unitPrice)}
          </p>
          <p className="text-sm text-muted-foreground mt-2.5">
            per client / {billingPeriod === 'yearly' ? 'month' : billingLabel}
          </p>
        </div>
        <div className="border-t border-border/50 px-4 py-3 bg-muted/20">
          <p className="text-xs text-muted-foreground text-center leading-snug">
            e.g. {exampleClients} clients = <span className="font-semibold text-foreground">{formatMoney(exampleTotal)}{exampleSuffix}</span>
          </p>
        </div>
      </div>
    </div>
  );
}

function CornerSavingsRibbon({ savings }: { savings: number }) {
  return (
    <div className="absolute top-0 right-0 z-10 pointer-events-none size-[64px] overflow-hidden">
      <div
        className="absolute inset-0 bg-emerald-500/20"
        style={{ clipPath: 'polygon(100% 0, 0 0, 100% 100%)' }}
        aria-hidden
      />
      <div
        className="absolute flex w-[88px] items-center justify-center"
        style={{
          left: '66%',
          top: '33%',
          transform: 'translate(-50%, -50%) rotate(45deg)',
        }}
      >
        <span className="text-[10px] font-bold uppercase tracking-wide whitespace-nowrap text-emerald-700 dark:text-emerald-300">
          Save {savings}%
        </span>
      </div>
    </div>
  );
}

function calcTotal(unitPrice: number, clients: number, period: BillingPeriod, years = 1, months = 1) {
  const count = Math.max(1, clients);
  if (period === 'yearly') return unitPrice * count * 12 * Math.max(1, years);
  return unitPrice * count * Math.max(1, months);
}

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

function isCustomPlan(plan: MemberPlanOption, period: BillingPeriod) {
  const normalized = plan.name.toLowerCase();
  return normalized.includes('enterprise') || getUnitPrice(plan, period) <= 0;
}

function getPlanFeatures(plan: MemberPlanOption): string[] {
  if (plan.features?.length) {
    return plan.features.filter((f) => f.included).map((f) => (f.value ? `${f.label}: ${f.value}` : f.label));
  }
  return [];
}

export default function CompanySelectPlanPage() {
  const { user, isLoading, updateUser, selectCompanyShelter, refreshPlanFeatures } = useAuth();
  const router = useRouter();
  const [plans, setPlans] = useState<MemberPlanOption[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [activeBillingInterval, setActiveBillingInterval] = useState<BillingPeriod | null>(null);
  const [subscriptionHistory, setSubscriptionHistory] = useState<CompanySubscriptionHistoryItem[]>([]);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [subscribingId, setSubscribingId] = useState<string | null>(null);
  const [billingPeriod, setBillingPeriod] = useState<BillingPeriod>('monthly');
  const [subscribeModalPlan, setSubscribeModalPlan] = useState<MemberPlanOption | null>(null);
  const [clientCount, setClientCount] = useState(1);
  const [yearCount, setYearCount] = useState(1);
  const [monthCount, setMonthCount] = useState(1);
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscountAmount, setCouponDiscountAmount] = useState(0);
  const [couponError, setCouponError] = useState('');
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [isRedirectingToStripe, setIsRedirectingToStripe] = useState(false);
  const initialBillingTabSet = useRef(false);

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
      setActiveBillingInterval(null);
    }

    if (historyRes.error) {
      toast.error(historyRes.error);
      setSubscriptionHistory([]);
    } else {
      setSubscriptionHistory(historyRes.data ?? []);
    }

    const history = historyRes.error ? [] : (historyRes.data ?? []);
    const active = subscriptionRes.error
      ? resolveActiveSubscription(null, history)
      : resolveActiveSubscription(subscriptionRes.data, history);

    setSelectedPlanId(active.planId);
    setActiveBillingInterval(active.billingInterval);

    if (!initialBillingTabSet.current && active.billingInterval) {
      setBillingPeriod(active.billingInterval);
      initialBillingTabSet.current = true;
    }

    setLoadingPlans(false);
  };

  useEffect(() => {
    if (isLoading || !user || user.role !== 'company') return;
    void loadPlanData(user.shelterId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, user?.email, user?.shelterId]);

  // Handle return from Stripe Hosted Checkout (session_id in URL)
  useEffect(() => {
    if (isLoading || !user || user.role !== 'company') return;

    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('session_id');
    const cancelled = params.get('payment_cancelled');

    // Clean URL immediately
    if (sessionId || cancelled) {
      window.history.replaceState({}, '', window.location.pathname);
    }

    if (cancelled) {
      toast.error('Payment was cancelled. Your plan was not activated.');
      return;
    }

    if (!sessionId) return;

    const verifySession = async () => {
      const toastId = toast.loading('Completing your subscription...');
      try {
        const res = await subscribeToPlan(undefined, {
          sessionId,
          billingInterval: 'monthly', // placeholder; backend reads from session metadata
          clientCount: 1,
        });
        if (res.error) {
          toast.error(res.error, { id: toastId });
          return;
        }
        toast.success(res.data?.message || 'Plan activated successfully!', { id: toastId });
        if (res.data?.planId) setSelectedPlanId(res.data.planId);
        updateUser({ hasPlan: true });
        await refreshPlanFeatures();
        await loadPlanData(user.shelterId);
        await completeCompanyLogin();
      } catch (err: any) {
        toast.error(err.message || 'Payment verification failed.', { id: toastId });
      }
    };

    void verifySession();
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  const openSubscribeModal = (plan: MemberPlanOption) => {
    if (selectedPlanId === plan.id && activeBillingInterval === billingPeriod) return;
    if (isCustomPlan(plan, billingPeriod)) {
      window.location.href = '/home#contact';
      return;
    }
    setClientCount(1);
    setYearCount(1);
    setMonthCount(1);
    setCouponCode('');
    setCouponDiscountAmount(0);
    setCouponError('');
    setIsRedirectingToStripe(false);
    setSubscribeModalPlan(plan);
  };

  const handleValidateCoupon = async () => {
    if (!couponCode.trim() || !subscribeModalPlan) return;
    setIsValidatingCoupon(true);
    setCouponError('');
    setCouponDiscountAmount(0);

    try {
      const clients = Math.max(1, Number(clientCount) || 1);
      const subtotal = calcTotal(getUnitPrice(subscribeModalPlan, billingPeriod), clients, billingPeriod, yearCount, monthCount);
      const res = await validateCoupon({ code: couponCode, orderAmount: subtotal });
      if (res.error) {
        setCouponError(res.error);
        setCouponCode('');
      } else if (res.data) {
        setCouponDiscountAmount(res.data.discountAmount);
        toast.success(`Coupon applied! Saved ${formatMoney(res.data.discountAmount)}`);
      }
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const handleConfirmSubscribe = async () => {
    if (!subscribeModalPlan) return;
    const clients = Math.max(1, Number(clientCount) || 1);
    const plan = subscribeModalPlan;

    // Check if Stripe payment is needed
    const subtotal = calcTotal(getUnitPrice(plan, billingPeriod), clients, billingPeriod, yearCount, monthCount);
    const payableAmount = Math.max(0, subtotal - couponDiscountAmount);

    if (payableAmount > 0) {
      // Paid plan: redirect to Stripe Hosted Checkout
      setIsRedirectingToStripe(true);
      try {
        const res = await createCheckoutSession(plan.id, {
          billingInterval: billingPeriod,
          clientCount: clients,
          yearCount: billingPeriod === 'yearly' ? yearCount : undefined,
          monthCount: billingPeriod === 'monthly' ? monthCount : undefined,
          couponCode: couponDiscountAmount > 0 ? couponCode : undefined,
        });

        if (res.error) {
          toast.error(res.error);
          return;
        }

        if (res.data?.checkoutUrl) {
          // Redirect to Stripe's hosted checkout page
          window.location.href = res.data.checkoutUrl;
          return;
        }
      } finally {
        setIsRedirectingToStripe(false);
      }
    }

    // Free plan: activate directly
    setSubscribingId(plan.id);
    try {
      const res = await subscribeToPlan(plan.id, {
        billingInterval: billingPeriod,
        clientCount: clients,
        yearCount: billingPeriod === 'yearly' ? yearCount : undefined,
        monthCount: billingPeriod === 'monthly' ? monthCount : undefined,
        couponCode: couponDiscountAmount > 0 ? couponCode : undefined,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }

      const subscribedPlanId = res.data?.planId ?? plan.id;
      setSelectedPlanId(subscribedPlanId);
      setActiveBillingInterval(
        normalizeBillingPeriod(res.data?.billingInterval) ?? billingPeriod,
      );
      updateUser({ hasPlan: true });
      // Refresh plan features in context so sidebar updates immediately
      await refreshPlanFeatures();
      setSubscribeModalPlan(null);

      if (res.data?.message === 'Plan already selected') {
        toast.success(`You are on the ${res.data?.planName || plan.name} plan`);
        return;
      }

      const total = res.data?.totalAmount ?? calcTotal(getUnitPrice(plan, billingPeriod), clients, billingPeriod, yearCount, monthCount);
      toast.success(res.data?.message || `Subscribed to ${plan.name} — ${formatMoney(total)}`);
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
  const modalUnitPrice = subscribeModalPlan ? getUnitPrice(subscribeModalPlan, billingPeriod) : 0;
  const modalTotal = calcTotal(modalUnitPrice, clientCount, billingPeriod, yearCount, monthCount);
  const modalBillingLabel = BILLING_LABELS[billingPeriod] ?? billingPeriod;
  const maxYearlySavings = plans.reduce((max, p) => Math.max(max, getYearlySavings(p)), 0);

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
            <BillingToggle
              value={billingPeriod}
              onChange={setBillingPeriod}
              maxSavings={maxYearlySavings}
            />

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {plans.map((plan) => {
                const Icon = getPlanIcon(plan.name);
                const popular = !!plan.isPopular;
                const selected = selectedPlanId === plan.id && activeBillingInterval === billingPeriod;
                const custom = isCustomPlan(plan, billingPeriod);
                const features = getPlanFeatures(plan);
                const unitPrice = getUnitPrice(plan, billingPeriod);
                const billingLabel = BILLING_LABELS[billingPeriod] ?? billingPeriod;
                const yearlySavings = getYearlySavings(plan);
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
                        <PlanPriceDisplay
                          unitPrice={unitPrice}
                          billingLabel={billingLabel}
                          custom={custom}
                          billingPeriod={billingPeriod}
                          yearlySavings={yearlySavings}
                        />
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
                          onClick={() => openSubscribeModal(plan)}
                          disabled={isDisabled}
                          className={`w-full py-3 rounded-xl font-semibold transition-all inline-flex items-center justify-center gap-2 disabled:cursor-not-allowed ${selected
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
                                : 'Get Started'}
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
                      {['Company Name', 'Plan', 'Status', 'Start Date', 'End Date', 'Total Amount Paid', 'Billing Cycle', 'Paid For', 'Subscribed On', 'Action'].map((heading) => (
                        <th key={heading} className="text-left text-xs font-semibold uppercase tracking-wider text-muted-foreground px-6 py-3 whitespace-nowrap">
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {subscriptionHistory.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="px-6 py-10 text-center text-muted-foreground">
                          No subscription history yet.
                        </td>
                      </tr>
                    ) : (
                      subscriptionHistory.map((item) => {
                        const isYearly = item.billingInterval === 'yearly';
                        const billingCycleLabel = isYearly ? 'Yearly' : 'Monthly';
                        const count = isYearly ? (item.yearCount ?? null) : (item.monthCount ?? null);
                        const unit = isYearly ? 'year' : 'month';
                        const paidForLabel = count != null && count > 0
                          ? `${count} ${unit}${count !== 1 ? 's' : ''}`
                          : '—';
                        const amount = item.totalAmount ?? item.price;
                        return (
                          <tr key={item.id} className="border-b border-border/60 last:border-b-0 hover:bg-muted/20 transition-colors">
                            <td className="px-6 py-4 font-medium text-foreground whitespace-nowrap">
                              {item.companyName || '—'}
                            </td>
                            <td className="px-6 py-4">
                              <div className="font-medium text-foreground">{item.planName || '—'}</div>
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
                              {amount != null ? (
                                <div>
                                  <div>{formatMoney(Number(amount))}</div>
                                  {item.clientCount != null && item.clientCount > 0 && item.unitPrice != null && (
                                    <div className="text-xs text-muted-foreground mt-0.5">
                                      {item.clientCount} client{item.clientCount !== 1 ? 's' : ''}
                                      {count != null && count > 0 && ` × ${count} ${unit}${count !== 1 ? 's' : ''}`}
                                      {` × ${formatMoney(Number(item.unitPrice))}`}
                                    </div>
                                  )}
                                </div>
                              ) : '—'}
                            </td>
                            <td className="px-6 py-4 text-muted-foreground whitespace-nowrap">
                              {billingCycleLabel}
                            </td>
                            <td className="px-6 py-4 text-muted-foreground whitespace-nowrap">
                              {paidForLabel}
                            </td>
                            <td className="px-6 py-4 text-muted-foreground">{formatDate(item.createdAt)}</td>
                            <td className="px-6 py-4">
                              <button
                                onClick={() => generateInvoicePDF({
                                  id: item.id,
                                  planName: item.planName || 'Plan',
                                  companyName: item.companyName || item.shelterName || 'Company',
                                  status: item.status,
                                  billingInterval: item.billingInterval || 'monthly',
                                  clientCount: item.clientCount || 1,
                                  unitPrice: item.unitPrice || 0,
                                  totalAmount: amount || 0,
                                  yearCount: item.yearCount,
                                  monthCount: item.monthCount,
                                  startDate: item.startDate,
                                  endDate: item.endDate,
                                  createdAt: item.createdAt,
                                })}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-500/10 hover:bg-blue-100 dark:hover:bg-blue-500/20 rounded-md transition-colors whitespace-nowrap"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                Print Invoice
                              </button>
                            </td>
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

      {subscribeModalPlan && (() => {
        const subtotal = calcTotal(getUnitPrice(subscribeModalPlan, billingPeriod), clientCount, billingPeriod, yearCount, monthCount);
        const payableAmount = Math.max(0, subtotal - couponDiscountAmount);
        return (
          <Modal
            isOpen={true}
            onClose={() => !subscribingId && setSubscribeModalPlan(null)}
            title={`Subscribe to ${subscribeModalPlan.name}`}
            description="Set your client count and review your total before confirming"
            maxWidth="md"
            accent="blue"
            footer={(
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSubscribeModalPlan(null)}
                  disabled={!!subscribingId || isRedirectingToStripe}
                  className="px-4 py-2 text-sm font-medium border border-border rounded-lg text-foreground bg-background hover:bg-muted transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmSubscribe()}
                  disabled={!!subscribingId || isRedirectingToStripe || clientCount < 1}
                  className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-gradient-to-r from-[hsl(var(--coral))] to-[hsl(var(--magenta))] hover:opacity-90 text-white rounded-lg transition-all disabled:opacity-50 shadow-md"
                >
                  {isRedirectingToStripe ? (
                    <>
                      <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      Redirecting to Stripe…
                    </>
                  ) : subscribingId ? 'Processing…' : (
                    <>
                      Confirm &amp; Pay
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            )}
          >
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/20 px-4 py-3">
                  <div className="flex items-center gap-2">
                    {billingPeriod === 'monthly' ? (
                      <Calendar className="w-4 h-4 text-primary" />
                    ) : (
                      <Clock className="w-4 h-4 text-primary" />
                    )}
                    {/* <span className="text-sm font-medium text-foreground capitalize">{billingPeriod} billing</span> */}
                    <span className="text-sm font-medium text-foreground capitalize">Monthly billing</span>
                  </div>
                  <span className="text-sm font-bold text-foreground tabular-nums">
                    {formatMoney(modalUnitPrice)}<span className="text-muted-foreground font-medium"> /client/month</span>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-2">
                      Number of clients
                    </label>
                    <div className="flex items-center gap-2 max-w-[150px]">
                      <button
                        type="button"
                        onClick={() => {
                          setClientCount((c) => Math.max(1, c - 1));
                          setCouponDiscountAmount(0);
                        }}
                        disabled={clientCount <= 1 || !!subscribingId}
                        className="w-8 h-8 rounded-lg border border-border bg-background text-foreground font-bold hover:bg-muted transition-colors disabled:opacity-40 flex items-center justify-center"
                      >
                        −
                      </button>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={clientCount}
                        onChange={(e) => {
                          setClientCount(Math.max(1, parseInt(e.target.value, 10) || 1));
                          setCouponDiscountAmount(0);
                        }}
                        className="w-14 py-1 border border-border rounded-lg bg-background text-foreground text-center text-base font-semibold tabular-nums focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setClientCount((c) => c + 1);
                          setCouponDiscountAmount(0);
                        }}
                        disabled={!!subscribingId}
                        className="w-8 h-8 rounded-lg border border-border bg-background text-foreground font-bold hover:bg-muted transition-colors disabled:opacity-40 flex items-center justify-center"
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {billingPeriod === 'yearly' && (
                    <div>
                      <label className="block text-sm font-medium text-foreground mb-2">
                        Number of years
                      </label>
                      <div className="flex items-center gap-2 max-w-[150px]">
                        <button
                          type="button"
                          onClick={() => {
                            setYearCount((y) => Math.max(1, y - 1));
                            setCouponDiscountAmount(0);
                          }}
                          disabled={yearCount <= 1 || !!subscribingId}
                          className="w-8 h-8 rounded-lg border border-border bg-background text-foreground font-bold hover:bg-muted transition-colors disabled:opacity-40 flex items-center justify-center"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={1}
                          step={1}
                          value={yearCount}
                          onChange={(e) => {
                            setYearCount(Math.max(1, parseInt(e.target.value, 10) || 1));
                            setCouponDiscountAmount(0);
                          }}
                          className="w-14 py-1 border border-border rounded-lg bg-background text-foreground text-center text-base font-semibold tabular-nums focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setYearCount((y) => y + 1);
                            setCouponDiscountAmount(0);
                          }}
                          disabled={!!subscribingId}
                          className="w-8 h-8 rounded-lg border border-border bg-background text-foreground font-bold hover:bg-muted transition-colors disabled:opacity-40 flex items-center justify-center"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}

                  {billingPeriod === 'monthly' && (
                    <div>
                      <label className="block text-sm font-medium text-foreground mb-2">
                        Number of months (max 6)
                      </label>
                      <div className="flex items-center gap-2 max-w-[150px]">
                        <button
                          type="button"
                          onClick={() => {
                            setMonthCount((m) => Math.max(1, m - 1));
                            setCouponDiscountAmount(0);
                          }}
                          disabled={monthCount <= 1 || !!subscribingId}
                          className="w-8 h-8 rounded-lg border border-border bg-background text-foreground font-bold hover:bg-muted transition-colors disabled:opacity-40 flex items-center justify-center"
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={6}
                          step={1}
                          value={monthCount}
                          onChange={(e) => {
                            setMonthCount(Math.min(6, Math.max(1, parseInt(e.target.value, 10) || 1)));
                            setCouponDiscountAmount(0);
                          }}
                          className="w-14 py-1 border border-border rounded-lg bg-background text-foreground text-center text-base font-semibold tabular-nums focus:ring-2 focus:ring-primary focus:border-transparent outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setMonthCount((m) => Math.min(6, m + 1));
                            setCouponDiscountAmount(0);
                          }}
                          disabled={monthCount >= 6 || !!subscribingId}
                          className="w-8 h-8 rounded-lg border border-border bg-background text-foreground font-bold hover:bg-muted transition-colors disabled:opacity-40 flex items-center justify-center"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4">
                  <label className="block text-sm font-medium text-foreground mb-2">
                    Coupon Code
                  </label>
                  {couponDiscountAmount > 0 ? (
                    <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-green-500/40 bg-green-500/10">
                      <svg className="w-4 h-4 text-green-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                      </svg>
                      <span className="flex-1 text-sm font-semibold text-green-600 tracking-wide uppercase">{couponCode}</span>
                      <span className="text-xs text-green-600 mr-2">-{formatMoney(couponDiscountAmount)} off</span>
                      <button
                        type="button"
                        onClick={() => {
                          setCouponDiscountAmount(0);
                          setCouponCode('');
                          setCouponError('');
                        }}
                        className="text-xs font-medium text-red-500 hover:text-red-600 underline transition-colors"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={couponCode}
                          onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                          placeholder="Enter code"
                          className="flex-1 px-3 py-2 border border-border rounded-xl bg-background text-foreground focus:ring-2 focus:ring-primary focus:border-transparent outline-none uppercase"
                        />
                        <button
                          type="button"
                          onClick={handleValidateCoupon}
                          disabled={isValidatingCoupon || !couponCode.trim()}
                          className="px-4 py-2 bg-secondary text-secondary-foreground rounded-xl font-medium hover:bg-secondary/80 disabled:opacity-50 transition-colors"
                        >
                          {isValidatingCoupon ? '...' : 'Apply'}
                        </button>
                      </div>
                      {couponError && <p className="text-red-500 text-xs mt-1">{couponError}</p>}
                    </>
                  )}
                </div>

                <div className="rounded-2xl border border-primary/25 bg-gradient-to-br from-primary/10 via-primary/5 to-transparent p-5">
                  <p className="text-sm text-muted-foreground">Your total</p>
                  {couponDiscountAmount > 0 ? (
                    <div className="space-y-1 mt-1">
                      <p className="text-xl font-medium text-muted-foreground line-through tabular-nums">{formatMoney(modalTotal)}</p>
                      <p className="text-4xl font-bold text-green-600 tabular-nums">{formatMoney(Math.max(0, modalTotal - couponDiscountAmount))}</p>
                      <p className="text-sm text-green-600 font-medium">Discount applied: -{formatMoney(couponDiscountAmount)}</p>
                    </div>
                  ) : (
                    <p className="text-4xl font-bold text-foreground mt-1 tabular-nums">{formatMoney(modalTotal)}</p>
                  )}
                  <div className="mt-3 pt-3 border-t border-primary/15 text-sm text-muted-foreground">
                    {billingPeriod === 'yearly' ? (
                      <span>
                        {formatMoney(modalUnitPrice)} × {Math.max(1, clientCount)} client{clientCount !== 1 ? 's' : ''} × {12 * yearCount} months ({yearCount} year{yearCount !== 1 ? 's' : ''})
                      </span>
                    ) : (
                      <div className="flex items-center justify-between">
                        <span>
                          {formatMoney(modalUnitPrice)} × {Math.max(1, clientCount)} client{clientCount !== 1 ? 's' : ''} × {monthCount} month{monthCount !== 1 ? 's' : ''}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
          </Modal>
        );
      })()}
    </div>
  );
}
