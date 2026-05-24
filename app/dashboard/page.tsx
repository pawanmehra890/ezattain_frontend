'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { getDashboard, type DashboardResponse, type AdminDashboardResponse, type ShelterDashboardResponse, type EmployeeDashboardResponse } from '@/lib/api/dashboard';
import toast from 'react-hot-toast';
import { StatCard } from '@/components/dashboard/StatCard';
import { OccupancyChart } from '@/components/dashboard/OccupancyChart';
import { WorkOrdersChart } from '@/components/dashboard/WorkOrdersChart';
import { getWorkOrders } from '@/lib/api/workOrders';
import { getShelterProfile, type ShelterProfile } from '@/lib/api/profile';
import Link from 'next/link';
import { routes } from '@/lib/routes';
import {
    BedDouble,
    Users,
    UserCheck,
    Building2,
    Clock,
    CloudSun,
    AlertTriangle,
    UserPlus,
    CalendarDays,
    LogIn,
    Smartphone,
    Wrench,
    ClipboardList,
    Megaphone,
    History,
    LogOut,
} from 'lucide-react';
import CompanyPortal from '@/components/dashboard/CompanyPortal';


export default function DashboardPage() {
    const { user } = useAuth();
    const timezone = useTimezone();
    const [lastUpdated, setLastUpdated] = useState('');
    const [dashboardData, setDashboardData] = useState<DashboardResponse | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [workOrdersData, setWorkOrdersData] = useState<{
        pending: number;
        inProgress: number;
        completed: number;
        cancelled: number;
    }>({
        pending: 0,
        inProgress: 0,
        completed: 0,
        cancelled: 0,
    });
    const [shelterProfile, setShelterProfile] = useState<ShelterProfile | null>(null);
    const [weatherData, setWeatherData] = useState<{ temp: number; condition: string; location: string } | null>(null);

    useEffect(() => {
        fetchDashboardData();
        fetchWorkOrdersData();
        if (user?.role === 'shelter') {
            getShelterProfile().then((profile) => {
                setShelterProfile(profile);
                if (profile?.city) {
                    fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(profile.city)}&count=1&language=en&format=json`)
                        .then(r => r.json())
                        .then(geo => {
                            if (!geo.results?.length) return;
                            const { latitude, longitude, name, admin1 } = geo.results[0];
                            return fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code&temperature_unit=fahrenheit`)
                                .then(r => r.json())
                                .then(w => {
                                    const code = w.current.weather_code;
                                    const conditions: Record<string, string> = { '0': 'Clear', '1': 'Mostly Clear', '2': 'Partly Cloudy', '3': 'Overcast' };
                                    const condition = code <= 3 ? (conditions[String(code)] || 'Clear') : code <= 67 ? 'Rainy' : code <= 77 ? 'Snowy' : code <= 82 ? 'Showers' : 'Stormy';
                                    setWeatherData({ temp: Math.round(w.current.temperature_2m), condition, location: [name, admin1].filter(Boolean).join(', ') });
                                });
                        })
                        .catch(() => { });
                }
            }).catch(() => { });
        }
    }, []);

    const fetchWorkOrdersData = async () => {
        try {
            const response = await getWorkOrders({ page: 1, limit: 1000 });
            if (response.data && response.data.data) {
                const orders = response.data.data;
                const breakdown = {
                    pending: orders.filter((o) => o.status === 'pending' || !o.status).length,
                    inProgress: orders.filter((o) => o.status === 'in_progress').length,
                    completed: orders.filter((o) => o.status === 'completed').length,
                    cancelled: orders.filter((o) => o.status === 'cancelled').length,
                };
                setWorkOrdersData(breakdown);
            }
        } catch (err) {
            console.error('Failed to fetch work orders:', err);
            setWorkOrdersData({ pending: 0, inProgress: 0, completed: 0, cancelled: 0 });
        }
    };

    // Re-fetch dashboard when company switches shelter
    useEffect(() => {
        if (user?.role === 'company') {
            fetchDashboardData();
            fetchWorkOrdersData();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.shelterId]);

    useEffect(() => {
        const updateTime = () => {
            const now = new Date();
            setLastUpdated(now.toLocaleTimeString('en-US', { timeZone: timezone, hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true }));
        };

        updateTime();
        const interval = setInterval(updateTime, 1000);

        return () => clearInterval(interval);
    }, []);

    const fetchDashboardData = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const response = await getDashboard();
            if (response.error) {
                setError(response.error);
                toast.error(response.error);
            } else if (response.data) {
                setDashboardData(response.data);
            }
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : 'Failed to fetch dashboard data';
            setError(errorMessage);
            toast.error(errorMessage);
        } finally {
            setIsLoading(false);
        }
    };




    const renderAdminDashboard = (data: AdminDashboardResponse) => {
        const { summary } = data;
        const wo = summary.workOrders;
        return (
            <>
                <StatCard
                    title="Total Rooms"
                    value={summary.rooms.total}
                    change={`${summary.rooms.totalBeds} Total Beds`}
                    changeType="positive"
                    icon={BedDouble}
                    gradient="bg-linear-to-br from-cyan-500 to-blue-500"
                />
                <StatCard
                    title="Total Employees"
                    value={summary.employees.total}
                    change={`${summary.employees.active} active`}
                    changeType="positive"
                    icon={Users}
                    gradient="bg-linear-to-br from-emerald-500 to-teal-600"
                />
                <StatCard
                    title="Total Beds"
                    value={summary.rooms.totalBeds}
                    change={`${summary.rooms.occupied ?? 0} Occupied`}
                    changeType="neutral"
                    icon={UserCheck}
                    gradient="bg-linear-to-br from-purple-500 to-pink-500"
                />
                <StatCard
                    title="Vacant Beds"
                    value={summary.rooms.available ?? 0}
                    change={`${summary.rooms.outOfOrder ?? 0} Out of Order`}
                    changeType="neutral"
                    icon={AlertTriangle}
                    gradient="bg-linear-to-br from-orange-500 to-red-500"
                />
                <StatCard
                    title="Total Devices"
                    value={summary.devices.total}
                    change="All devices"
                    icon={Smartphone}
                    gradient="bg-linear-to-br from-violet-500 to-fuchsia-500"
                />
                <StatCard
                    title="Total Clients"
                    value={summary.clients.total}
                    change={`${summary.clients.active} active`}
                    changeType="positive"
                    icon={UserPlus}
                    gradient="bg-linear-to-br from-blue-500 to-indigo-600"
                />
                <StatCard
                    title="Work Orders"
                    value={wo?.total ?? (workOrdersData.pending + workOrdersData.inProgress + workOrdersData.completed)}
                    change={`${wo?.pending ?? workOrdersData.pending} Pending · ${wo?.inProgress ?? workOrdersData.inProgress} In Progress · ${wo?.completed ?? workOrdersData.completed} completed`}
                    changeType="neutral"
                    icon={Wrench}
                    gradient="bg-linear-to-br from-amber-500 to-yellow-600"
                />
                <StatCard
                    title="Total Attendance"
                    value={summary.attendance.total.toLocaleString()}
                    change={`${summary.attendance.today} Today`}
                    changeType="positive"
                    icon={CalendarDays}
                    gradient="bg-linear-to-br from-rose-500 to-orange-400"
                />
            </>
        );
    };
    const renderShelterDashboard = (data: ShelterDashboardResponse) => {
        const { summary } = data;
        const wo = summary.workOrders;
        return (
            <>
                <StatCard
                    title="Total Rooms"
                    value={summary.rooms.total}
                    change={`${summary.rooms.totalBeds} Total Beds`}
                    changeType="positive"
                    icon={BedDouble}
                    gradient="bg-linear-to-br from-cyan-500 to-blue-500"
                />
                <StatCard
                    title="Total Employees"
                    value={summary.employees.total}
                    change={`${summary.employees.active} active`}
                    changeType="positive"
                    icon={Users}
                    gradient="bg-linear-to-br from-emerald-500 to-teal-600"
                />
                <StatCard
                    title="Total Beds"
                    value={summary.rooms.totalBeds}
                    change={`${summary.rooms.occupied ?? 0} Occupied`}
                    changeType="neutral"
                    icon={UserCheck}
                    gradient="bg-linear-to-br from-purple-500 to-pink-500"
                />
                <StatCard
                    title="Vacant Beds"
                    value={summary.rooms.available ?? 0}
                    change={`${summary.rooms.outOfOrder ?? 0} Out of Order`}
                    changeType="neutral"
                    icon={AlertTriangle}
                    gradient="bg-linear-to-br from-orange-500 to-red-500"
                />
                <StatCard
                    title="Total Devices"
                    value={summary.devices.total}
                    change="All devices"
                    icon={Smartphone}
                    gradient="bg-linear-to-br from-violet-500 to-fuchsia-500"
                />
                <StatCard
                    title="Total Clients"
                    value={summary.clients.total}
                    change={`${summary.clients.active} active`}
                    changeType="positive"
                    icon={UserPlus}
                    gradient="bg-linear-to-br from-blue-500 to-indigo-600"
                />
                <StatCard
                    title="Work Orders"
                    value={wo?.total ?? (workOrdersData.pending + workOrdersData.inProgress + workOrdersData.completed)}
                    change={`${wo?.pending ?? workOrdersData.pending} Pending · ${wo?.inProgress ?? workOrdersData.inProgress} In Progress · ${wo?.completed ?? workOrdersData.completed} Done`}
                    changeType="neutral"
                    icon={Wrench}
                    gradient="bg-linear-to-br from-amber-500 to-yellow-600"
                />
                <StatCard
                    title="Total Attendance"
                    value={summary.attendance.total.toLocaleString()}
                    change={`${summary.attendance.today} Today`}
                    changeType="positive"
                    icon={CalendarDays}
                    gradient="bg-linear-to-br from-rose-500 to-orange-400"
                />

            </>
        );
    };
    const renderEmployeeDashboard = (data: EmployeeDashboardResponse) => {
        const summary = data.summary;
        const wo = summary.workOrders;
        return (
            <>
                <StatCard
                    title="Total Rooms"
                    value={summary.rooms.total}
                    change={`${summary.rooms.totalBeds} Total Beds`}
                    changeType="positive"
                    icon={BedDouble}
                    gradient="bg-linear-to-br from-cyan-500 to-blue-500"
                />
                <StatCard
                    title="Total Employees"
                    value={summary.employees.total}
                    change={`${summary.employees.active} active`}
                    changeType="positive"
                    icon={Users}
                    gradient="bg-linear-to-br from-emerald-500 to-teal-600"
                />
                <StatCard
                    title="Total Beds"
                    value={summary.rooms.totalBeds}
                    change={`${summary.rooms.occupied ?? 0} Occupied`}
                    changeType="neutral"
                    icon={UserCheck}
                    gradient="bg-linear-to-br from-purple-500 to-pink-500"
                />
                <StatCard
                    title="Vacant Beds"
                    value={summary.rooms.available ?? 0}
                    change={`${summary.rooms.outOfOrder ?? 0} Out of Order`}
                    changeType="neutral"
                    icon={AlertTriangle}
                    gradient="bg-linear-to-br from-orange-500 to-red-500"
                />
                <StatCard
                    title="Total Devices"
                    value={summary.devices.total}
                    change="All devices"
                    icon={Smartphone}
                    gradient="bg-linear-to-br from-violet-500 to-fuchsia-500"
                />
                <StatCard
                    title="Total Clients"
                    value={summary.clients.total}
                    change={`${summary.clients.active} active`}
                    changeType="positive"
                    icon={UserPlus}
                    gradient="bg-linear-to-br from-blue-500 to-indigo-600"
                />
                <StatCard
                    title="Work Orders"
                    value={wo?.total ?? (workOrdersData.pending + workOrdersData.inProgress + workOrdersData.completed)}
                    change={`${wo?.pending ?? workOrdersData.pending} Pending · ${wo?.inProgress ?? workOrdersData.inProgress} In Progress · ${wo?.completed ?? workOrdersData.completed} Done`}
                    changeType="neutral"
                    icon={Wrench}
                    gradient="bg-linear-to-br from-amber-500 to-yellow-600"
                />
                <StatCard
                    title="Total Attendance"
                    value={summary.attendance.total.toLocaleString()}
                    change={`${summary.attendance.today} Today`}
                    changeType="positive"
                    icon={CalendarDays}
                    gradient="bg-linear-to-br from-rose-500 to-orange-400"
                />
            </>
        );
    };

    const renderDashboard = () => {
        if (!dashboardData) return null;

        if (dashboardData.role === 'admin') {
            return renderAdminDashboard(dashboardData as AdminDashboardResponse);
        } else if (dashboardData.role === 'shelter') {
            return renderShelterDashboard(dashboardData as ShelterDashboardResponse);
        } else if (dashboardData.role === 'employee') {
            return renderEmployeeDashboard(dashboardData as EmployeeDashboardResponse);
        }

        return null;
    };

    if (user?.role === 'company') {
        return <CompanyPortal />;
    }

    return (
        <div className="space-y-6">
            {/* Header with gradient background */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 -m-4 lg:-m-8 mb-2 bg-linear-to-r from-primary via-chart-4 to-primary rounded-b-3xl">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-bold text-white">Dashboard</h1>
                    <p className="text-white/80 mt-1">
                        {user?.role === 'admin' && 'Overall statistics across all facilities'}
                        {user?.role === 'team_member' && 'Overall statistics across all facilities'}
                        {user?.role === 'shelter' && 'Welcome back! Here\'s your facility overview.'}
                        {user?.role === 'staff' && 'Your personal dashboard'}
                    </p>
                </div>
                <div className="flex items-center gap-3 flex-wrap justify-end">
                    {weatherData && user?.role === 'shelter' && (
                        <div className="flex items-center gap-2 text-sm text-white/80 bg-white/10 px-4 py-2 rounded-full backdrop-blur-sm">
                            <CloudSun className="w-4 h-4" />
                            <span>{weatherData.temp}°F · {weatherData.condition}</span>
                            <span className="text-white/50 text-xs hidden sm:inline">📍 {weatherData.location}</span>
                        </div>
                    )}
                    <div className="flex items-center gap-2 text-sm text-white/80 bg-white/10 px-4 py-2 rounded-full backdrop-blur-sm">
                        <Clock className="w-4 h-4" />
                        <span>Last updated: {lastUpdated}</span>
                    </div>
                </div>
            </div>

            {error && (
                <div className="p-4 bg-destructive/10 border border-destructive/50 rounded-md animate-slide-in-bottom">
                    <p className="text-sm text-destructive">{error}</p>
                </div>
            )}

            {isLoading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto"></div>
                        <p className="mt-4 text-muted-foreground">Loading dashboard data...</p>
                    </div>
                </div>
            ) : (
                <>
                    {/* Stats Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 pt-4 mt-[50px]">
                        {renderDashboard()}
                    </div>

                    {/* Bed Occupancy Chart - Only show for shelter and admin roles */}
                    {dashboardData && 'rooms' in dashboardData.summary && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                            <div className="lg:col-span-1 bg-green-300 rounded-xl p-6 shadow-sm border border-border">
                                <OccupancyChart
                                    occupied={dashboardData.summary.rooms?.occupied || 0}
                                    available={dashboardData.summary.rooms?.available || 0}
                                    outOfOrder={dashboardData.summary.rooms?.outOfOrder || 0}
                                />
                            </div>
                            <div className='lg:col-span-1'>
                                {(
                                    <div className="">
                                        <div className="lg:col-span-1  rounded-xl p-6 shadow-sm border border-border bg-blue-300">
                                            <WorkOrdersChart
                                                pending={workOrdersData.pending}
                                                inProgress={workOrdersData.inProgress}
                                                completed={workOrdersData.completed}
                                                cancelled={workOrdersData.cancelled}
                                            />
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                    <div className="lg:col-span-1">
                        <div className="bg-linear-to-br from-card to-secondary rounded-xl p-6 shadow-sm border border-border">
                            <h3 className="text-lg font-semibold text-card-foreground mb-4 flex items-center gap-2">
                                <span className="w-1.5 h-5 bg-primary rounded-full inline-block"></span>
                                Quick Actions
                            </h3>
                            <div className="grid grid-cols-4 gap-3">
                                <Link
                                    href={routes.clientList}
                                    className="group flex flex-col items-center gap-2.5 p-4 rounded-xl bg-primary/5 hover:bg-primary/15 border border-primary/20 hover:border-primary/40 text-primary transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
                                >
                                    <span className="w-10 h-10 flex items-center justify-center rounded-full bg-primary/10 group-hover:bg-primary/20 transition-colors cursor-pointer">
                                        <LogIn className="w-5 h-5" />
                                    </span>
                                    <span className="text-xs font-semibold text-center leading-tight">Manual Punch In/Out</span>
                                </Link>
                                <Link
                                    href={routes.workOrders}
                                    className="group flex flex-col items-center gap-2.5 p-4 rounded-xl bg-amber-500/5 hover:bg-amber-500/15 border border-amber-500/20 hover:border-amber-500/40 text-amber-600 dark:text-amber-400 transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
                                >
                                    <span className="w-10 h-10 flex items-center justify-center rounded-full bg-amber-500/10 group-hover:bg-amber-500/20 transition-colors cursor-pointer">
                                        <Wrench className="w-5 h-5" />
                                    </span>
                                    <span className="text-xs font-semibold text-center leading-tight">Create Work Order</span>
                                </Link>
                                <Link
                                    href={`${routes.announcements}?create=true`}
                                    className="group flex flex-col items-center gap-2.5 p-4 rounded-xl bg-violet-500/5 hover:bg-violet-500/15 border border-violet-500/20 hover:border-violet-500/40 text-violet-600 dark:text-violet-400 transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
                                >
                                    <span className="w-10 h-10 flex items-center justify-center rounded-full bg-violet-500/10 group-hover:bg-violet-500/20 transition-colors cursor-pointer">
                                        <Megaphone className="w-5 h-5" />
                                    </span>
                                    <span className="text-xs font-semibold text-center leading-tight">Create Announcement</span>
                                </Link>
                                <Link
                                    href={routes.attendance}
                                    className="group flex flex-col items-center gap-2.5 p-4 rounded-xl bg-emerald-500/5 hover:bg-emerald-500/15 border border-emerald-500/20 hover:border-emerald-500/40 text-emerald-600 dark:text-emerald-400 transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
                                >
                                    <span className="w-10 h-10 flex items-center justify-center rounded-full bg-emerald-500/10 group-hover:bg-emerald-500/20 transition-colors cursor-pointer">
                                        <History className="w-5 h-5" />
                                    </span>
                                    <span className="text-xs font-semibold text-center leading-tight">Attendance History</span>
                                </Link>
                            </div>
                        </div>
                    </div>
                    {/* Work Orders Chart - Only show for shelter and admin roles */}

                </>
            )}
        </div>
    );
}
