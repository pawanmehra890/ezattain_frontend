"use client";

import React from 'react';
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { format } from "date-fns";
import {
    Building2,
    Users,
    BedDouble,
    Wrench,
    Crown,
    CreditCard,
    CalendarDays,
    Clock,
    DoorOpen,
    UserCheck,
    AlertTriangle,
    Smartphone,
    ClipboardList,
    CheckCircle2,
    Loader2,
    CalendarCheck,
} from "lucide-react";
import { ShelterWeatherCard } from "@/components/dashboard/ShelterWeatherCard";
import { getDashboard, type CompanyDashboardResponse } from '@/lib/api/dashboard';
import { useEffect, useState } from 'react';
import { getCompanySubscription } from '@/lib/api/memberPlans';
// Local lightweight Badge and Button to keep this file self-contained
const Badge = ({ children, className = '' }: { children: React.ReactNode; className?: string }) => (
    <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${className}`}>{children}</span>
);
const Button = ({ children, className = '', ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...props} className={`inline-flex items-center justify-center rounded-md px-4 py-2 text-sm ${className}`}>
        {children}
    </button>
);
const CompanyPortal: React.FC = () => {
    const { user } = useAuth();
    const router = useRouter();
    const [companyDashboardData, setCompanyDashboardData] = useState<CompanyDashboardResponse | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [dashboardError, setDashboardError] = useState<string | null>(null);


    const [subscription, setSubscription] = useState<null | {
        hasPlan: boolean;
        planId: string | null;
        planName?: string | null;
        status?: string | null;
        startDate?: string | null;
    }>(null);

    useEffect(() => {
        const load = async () => {
            const resp = await getCompanySubscription(user?.shelterId);
            if (resp.data) setSubscription(resp.data);
            else console.error('Failed to load subscription', resp.error);
        };
        load();
    }, [user?.shelterId]);

    const plan = {
        name: subscription?.planName ?? (subscription?.hasPlan ? 'Active Plan' : 'None'),
        interval: subscription?.status ?? 'month',
        startDate: subscription?.startDate ?? null,
    } as any;



    const activeSubscription = subscription?.hasPlan ? {} : null;

    useEffect(() => {
        const loadDashboard = async () => {
            setIsLoading(true);
            setDashboardError(null);
            try {
                const response = await getDashboard(user?.shelterId);
                if (response.data && response.data.role === 'company') {
                    setCompanyDashboardData(response.data);
                } else if (response.error) {
                    setDashboardError(response.error);
                }
            } catch (error) {
                setDashboardError(error instanceof Error ? error.message : 'Failed to load company dashboard');
            } finally {
                setIsLoading(false);
            }
        };

        loadDashboard();
    }, [user?.shelterId]);
    const getNumber = (value?: number | null) => (value != null ? value : '—');
    const summary = companyDashboardData?.summary;

    return (
        <div className="space-y-6">
            {/* Welcome Banner */}
            <div className="p-6 sm:p-8 rounded-2xl bg-linear-to-r from-primary via-chart-4 to-primary">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div>
                        <h2 className="text-2xl lg:text-3xl font-bold text-white">
                            Welcome, {user?.email?.split("@")[0] || "User"}!
                        </h2>
                        <p className="text-white/80 mt-1">Manage your organization's shelter operations</p>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-white/80 bg-white/10 px-4 py-2 rounded-full backdrop-blur-sm">
                        <Clock className="w-4 h-4" />
                        <span>{new Date().toLocaleDateString()}</span>
                    </div>
                </div>
            </div>

            {/* Active Subscription Banner */}
            {activeSubscription ? (
                <Card className="border-primary/20 bg-primary/5">
                    <CardContent className="p-5">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                            <div className="flex items-center gap-4">
                                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                                    <Crown className="w-6 h-6 text-primary" />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <h3 className="text-lg font-bold text-foreground">{plan?.name || "Active Plan"}</h3>
                                        <Badge className="bg-primary text-primary-foreground">Active</Badge>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-3 mt-1 text-sm text-muted-foreground">
                                        <span className="flex items-center gap-1">
                                            <CreditCard className="w-3.5 h-3.5" />
                                            — / {plan?.interval || "month"}
                                        </span>
                                        {plan?.startDate && (
                                            <span className="flex items-center gap-1 text-muted-foreground">
                                                <CalendarDays className="w-3.5 h-3.5" />
                                                Started {format(new Date(plan.startDate), 'MMM dd, yyyy')}
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                            <Button className="border border-border bg-transparent" onClick={() => router.push('/company/select-plan')}>Manage Plan</Button>
                        </div>
                    </CardContent>
                </Card>
            ) : (
                <Card className="border-dashed border-2 border-muted-foreground/20">
                    <CardContent className="p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-3">
                            <Crown className="w-6 h-6 text-muted-foreground" />
                            <p className="text-muted-foreground">No active subscription. Subscribe to a plan to unlock features.</p>
                        </div>
                        <Button onClick={() => router.push('/company/subscription')}>Browse Plans</Button>
                    </CardContent>
                </Card>
            )}

            {/* Top Row: Rooms / Employees / Devices / Clients + Weather */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
                <div className="lg:col-span-3 grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {/* Total Rooms with Total Beds breakdown */}
                    <Card className="border border-border">
                        <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-primary/10">
                                    <DoorOpen className="w-5 h-5 text-primary" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold text-foreground">{getNumber(summary?.rooms?.total)}</p>
                                    <p className="text-xs text-muted-foreground">Total Rooms</p>
                                </div>
                            </div>
                            <div className="mt-3 pt-3 border-t border-border flex items-center justify-between text-xs">
                                <span className="text-muted-foreground flex items-center gap-1">
                                    <BedDouble className="w-3.5 h-3.5" /> Total Beds
                                </span>
                                <span className="font-semibold text-foreground">{getNumber(summary?.rooms?.totalBeds)}</span>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Total Employees */}
                    <Card className="border border-border">
                        <CardContent className="p-4 flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-emerald-500/10">
                                <Users className="w-5 h-5 text-emerald-500" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-foreground">{getNumber(summary?.employees?.total)}</p>
                                <p className="text-xs text-muted-foreground">Total Employees</p>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Total Devices */}
                    <Card className="border border-border">
                        <CardContent className="p-4 flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-cyan-500/10">
                                <Smartphone className="w-5 h-5 text-cyan-500" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-foreground">{getNumber(summary?.devices?.total)}</p>
                                <p className="text-xs text-muted-foreground">Total Devices</p>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Total Clients */}
                    <Card className="border border-border">
                        <CardContent className="p-4 flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-chart-4/10">
                                <Users className="w-5 h-5 text-chart-4" />
                            </div>
                            <div>
                                <p className="text-2xl font-bold text-foreground">{getNumber(summary?.clients?.total)}</p>
                                <p className="text-xs text-muted-foreground">Total Clients</p>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Total Beds with breakdowns */}
                    <Card className="border border-border sm:col-span-2 lg:col-span-2">
                        <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-primary/10">
                                    <BedDouble className="w-5 h-5 text-primary" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold text-foreground">{getNumber(summary?.rooms?.totalBeds)}</p>
                                    <p className="text-xs text-muted-foreground">Total Beds</p>
                                </div>
                            </div>
                            <div className="mt-3 pt-3 border-t border-border grid grid-cols-3 gap-2 text-center">
                                <div>
                                    <div className="flex items-center justify-center gap-1 text-success">
                                        <UserCheck className="w-3.5 h-3.5" />
                                        <span className="text-base font-bold">{getNumber(summary?.rooms?.occupied)}</span>
                                    </div>
                                    <p className="text-[10px] text-muted-foreground mt-0.5">Occupied</p>
                                </div>
                                <div>
                                    <div className="flex items-center justify-center gap-1 text-primary">
                                        <BedDouble className="w-3.5 h-3.5" />
                                        <span className="text-base font-bold">{getNumber(summary?.rooms?.available)}</span>
                                    </div>
                                    <p className="text-[10px] text-muted-foreground mt-0.5">Vacant</p>
                                </div>
                                <div>
                                    <div className="flex items-center justify-center gap-1 text-destructive">
                                        <AlertTriangle className="w-3.5 h-3.5" />
                                        <span className="text-base font-bold">{getNumber(summary?.rooms?.outOfOrder)}</span>
                                    </div>
                                    <p className="text-[10px] text-muted-foreground mt-0.5">Out of Order</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Work Orders with breakdowns */}
                    <Card className="border border-border sm:col-span-2 lg:col-span-2">
                        <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-warning/10">
                                    <Wrench className="w-5 h-5 text-warning" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold text-foreground">{getNumber(summary?.workOrders?.total)}</p>
                                    <p className="text-xs text-muted-foreground">Total Work Orders</p>
                                </div>
                            </div>
                            <div className="mt-3 pt-3 border-t border-border grid grid-cols-3 gap-2 text-center">
                                <div>
                                    <div className="flex items-center justify-center gap-1 text-warning">
                                        <ClipboardList className="w-3.5 h-3.5" />
                                        <span className="text-base font-bold">{getNumber(summary?.workOrders?.pending)}</span>
                                    </div>
                                    <p className="text-[10px] text-muted-foreground mt-0.5">Pending</p>
                                </div>
                                <div>
                                    <div className="flex items-center justify-center gap-1 text-primary">
                                        <Loader2 className="w-3.5 h-3.5" />
                                        <span className="text-base font-bold">{getNumber(summary?.workOrders?.inProgress)}</span>
                                    </div>
                                    <p className="text-[10px] text-muted-foreground mt-0.5">In Progress</p>
                                </div>
                                <div>
                                    <div className="flex items-center justify-center gap-1 text-success">
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span className="text-base font-bold">{getNumber(summary?.workOrders?.completed)}</span>
                                    </div>
                                    <p className="text-[10px] text-muted-foreground mt-0.5">Completed</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Total Attendance with Today */}
                    <Card className="border border-border sm:col-span-2 lg:col-span-2">
                        <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-chart-4/10">
                                    <CalendarCheck className="w-5 h-5 text-chart-4" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold text-foreground">{getNumber(summary?.attendance?.total)}</p>
                                    <p className="text-xs text-muted-foreground">Total Attendance</p>
                                </div>
                            </div>
                            <div className="mt-3 pt-3 border-t border-border flex items-center justify-between text-xs">
                                <span className="text-muted-foreground flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5" /> Today's Attendance
                                </span>
                                <span className="font-semibold text-foreground">{getNumber(summary?.attendance?.today)}</span>
                            </div>
                        </CardContent>
                    </Card>

                    {/* Current Plan */}
                    {/* <Card className="border border-border sm:col-span-2 lg:col-span-2">
                        <CardContent className="p-4 flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-primary/10">
                                <Crown className="w-5 h-5 text-primary" />
                            </div>
                            <div>
                                <p className="text-lg font-bold text-foreground">{plan?.name || "None"}</p>
                                <p className="text-xs text-muted-foreground">Current Plan</p>
                            </div>
                        </CardContent>
                    </Card> */}
                </div>

                {/* Weather Widget */}
                <div className="lg:col-span-1">
                    <ShelterWeatherCard city="New York" shelterName="Primary Shelter" />
                </div>
            </div>

            {/* Quick Actions Grid */}
            <div>
                <h3 className="text-lg font-semibold text-foreground mb-4">Quick Actions</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {[
                        { title: "My Shelters", description: "Manage shelter facilities", icon: Building2, color: "from-primary to-blue-600", route: "/company/shelters" },
                        { title: "Rooms & Beds", description: "Room & bed availability", icon: BedDouble, color: "from-amber-500 to-orange-500", route: "/rooms-beds" },
                        { title: "Clients", description: "Manage client records", icon: Users, color: "from-emerald-500 to-green-600", route: "/clients" },
                        { title: "Work Orders", description: "Maintenance requests", icon: Wrench, color: "from-cyan-500 to-blue-500", route: "/work-orders" },
                    ].map((action) => (
                        <Card
                            key={action.title}
                            role="button"
                            tabIndex={0}
                            className="border border-border hover:shadow-md transition-all cursor-pointer group"
                            onClick={() => router.push(action.route)}
                            onKeyDown={(event) => {
                                if (event.key === 'Enter' || event.key === ' ') {
                                    event.preventDefault();
                                    router.push(action.route);
                                }
                            }}
                        >
                            <CardHeader className="pb-2">
                                <div className={`w-12 h-12 rounded-xl bg-linear-to-br ${action.color} flex items-center justify-center mb-2 group-hover:scale-110 transition-transform`}>
                                    <action.icon className="w-6 h-6 text-white" />
                                </div>
                                <CardTitle className="text-lg">{action.title}</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <p className="text-sm text-muted-foreground">{action.description}</p>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </div>

            {/* Subscription History */}
        </div>
    );
};

export default CompanyPortal;
