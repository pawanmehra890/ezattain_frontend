'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import {
    getDashboard,
    type CompanyDashboardResponse,
} from '@/lib/api/dashboard';
import { getWorkOrders } from '@/lib/api/workOrders';
import { StatCard } from '@/components/dashboard/StatCard';
import { OccupancyChart } from '@/components/dashboard/OccupancyChart';
import { WorkOrdersChart } from '@/components/dashboard/WorkOrdersChart';
import { routes } from '@/lib/routes';
import {
    Building2,
    Users,
    UserCheck,
    UserPlus,
    Smartphone,
    Wrench,
    CalendarDays,
    Clock,
    LogIn,
    Megaphone,
    History,
    AlertTriangle,
    BedDouble,
} from 'lucide-react';

export default function CompanyPortal() {
    const { user } = useAuth();
    const timezone = useTimezone();
    const [lastUpdated, setLastUpdated] = useState('');
    const [dashboardData, setDashboardData] = useState<CompanyDashboardResponse | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [workOrdersData, setWorkOrdersData] = useState({
        pending: 0,
        inProgress: 0,
        completed: 0,
        cancelled: 0,
    });

    const fetchWorkOrdersData = async () => {
        try {
            const response = await getWorkOrders({ page: 1, limit: 1000 });
            if (response.data?.data) {
                const orders = response.data.data;
                setWorkOrdersData({
                    pending: orders.filter((o) => o.status === 'pending' || !o.status).length,
                    inProgress: orders.filter((o) => o.status === 'in_progress').length,
                    completed: orders.filter((o) => o.status === 'completed').length,
                    cancelled: orders.filter((o) => o.status === 'cancelled').length,
                });
            }
        } catch {
            setWorkOrdersData({ pending: 0, inProgress: 0, completed: 0, cancelled: 0 });
        }
    };

    const fetchDashboardData = async () => {
        setIsLoading(true);
        setError(null);
        try {
            const response = await getDashboard();
            if (response.error) {
                setError(response.error);
                toast.error(response.error);
            } else if (response.data?.role === 'company') {
                setDashboardData(response.data as CompanyDashboardResponse);
            }
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : 'Failed to fetch dashboard data';
            setError(errorMessage);
            toast.error(errorMessage);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboardData();
        fetchWorkOrdersData();
    }, []);

    useEffect(() => {
        fetchDashboardData();
        fetchWorkOrdersData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.shelterId]);

    useEffect(() => {
        const updateTime = () => {
            const now = new Date();
            setLastUpdated(
                now.toLocaleTimeString('en-US', {
                    timeZone: timezone,
                    hour: 'numeric',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: true,
                }),
            );
        };
        updateTime();
        const interval = setInterval(updateTime, 1000);
        return () => clearInterval(interval);
    }, [timezone]);

    const summary = dashboardData?.summary;
    const facilities = dashboardData?.breakdown?.byShelter ?? [];
    const wo = summary?.workOrders;
    const selectedFacility = user?.shelterName;

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 -m-4 lg:-m-8 mb-2 bg-linear-to-r from-primary via-chart-4 to-primary rounded-b-3xl">
                <div>
                    <p className="text-xs font-semibold tracking-widest uppercase text-white/70">Company Portal</p>
                    <h1 className="text-2xl lg:text-3xl font-bold text-white mt-1">Dashboard</h1>
                    <p className="text-white/80 mt-1">
                        {selectedFacility
                            ? `Overview for ${selectedFacility} and all facilities`
                            : 'Overview across all your facilities'}
                    </p>
                </div>
                <div className="flex items-center gap-2 text-sm text-white/80 bg-white/10 px-4 py-2 rounded-full backdrop-blur-sm">
                    <Clock className="w-4 h-4" />
                    <span>Last updated: {lastUpdated}</span>
                </div>
            </div>

            {error && (
                <div className="p-4 bg-destructive/10 border border-destructive/50 rounded-md">
                    <p className="text-sm text-destructive">{error}</p>
                </div>
            )}

            {isLoading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="text-center">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto" />
                        <p className="mt-4 text-muted-foreground">Loading dashboard data...</p>
                    </div>
                </div>
            ) : summary ? (
                <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 pt-4 mt-[50px]">
                        <StatCard
                            title="Facilities"
                            value={summary.shelters.total}
                            change={`${summary.shelters.active} active · ${summary.shelters.inactive} inactive`}
                            changeType="positive"
                            icon={Building2}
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
                            change={`${summary.rooms.occupied ?? 0} occupied`}
                            changeType="neutral"
                            icon={UserCheck}
                            gradient="bg-linear-to-br from-purple-500 to-pink-500"
                        />
                        <StatCard
                            title="Vacant Beds"
                            value={summary.rooms.available ?? 0}
                            change={`${summary.rooms.outOfOrder ?? 0} out of order`}
                            changeType="neutral"
                            icon={AlertTriangle}
                            gradient="bg-linear-to-br from-orange-500 to-red-500"
                        />
                        <StatCard
                            title="Total Devices"
                            value={summary.devices.total}
                            change="Across all facilities"
                            icon={Smartphone}
                            gradient="bg-linear-to-br from-violet-500 to-fuchsia-500"
                        />
                        <StatCard
                            title="Total Clients"
                            value={summary.clients.total}
                            change="Registered clients"
                            changeType="positive"
                            icon={UserPlus}
                            gradient="bg-linear-to-br from-blue-500 to-indigo-600"
                        />
                        <StatCard
                            title="Work Orders"
                            value={wo?.total ?? workOrdersData.pending + workOrdersData.inProgress + workOrdersData.completed}
                            change={`${workOrdersData.pending} pending · ${workOrdersData.inProgress} in progress`}
                            changeType="neutral"
                            icon={Wrench}
                            gradient="bg-linear-to-br from-amber-500 to-yellow-600"
                        />
                        <StatCard
                            title="Total Attendance"
                            value={summary.attendance.total.toLocaleString()}
                            change={`${summary.attendance.today} today`}
                            changeType="positive"
                            icon={CalendarDays}
                            gradient="bg-linear-to-br from-rose-500 to-orange-400"
                        />
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        <div className="bg-green-300 rounded-xl p-6 shadow-sm border border-border">
                            <OccupancyChart
                                occupied={summary.rooms.occupied ?? 0}
                                available={summary.rooms.available ?? 0}
                                outOfOrder={summary.rooms.outOfOrder ?? 0}
                            />
                        </div>
                        <div className="rounded-xl p-6 shadow-sm border border-border bg-blue-300">
                            <WorkOrdersChart
                                pending={workOrdersData.pending}
                                inProgress={workOrdersData.inProgress}
                                completed={workOrdersData.completed}
                                cancelled={workOrdersData.cancelled}
                            />
                        </div>
                    </div>

                    {facilities.length > 0 && (
                        <div className="bg-card rounded-xl p-6 shadow-sm border border-border">
                            <h3 className="text-lg font-semibold text-card-foreground mb-4 flex items-center gap-2">
                                <span className="w-1.5 h-5 bg-primary rounded-full inline-block" />
                                Facility Breakdown
                            </h3>
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="border-b border-border text-left text-muted-foreground">
                                            <th className="pb-3 pr-4 font-medium">Facility</th>
                                            <th className="pb-3 pr-4 font-medium">Code</th>
                                            <th className="pb-3 pr-4 font-medium">Status</th>
                                            <th className="pb-3 pr-4 font-medium">Employees</th>
                                            <th className="pb-3 pr-4 font-medium">Clients</th>
                                            <th className="pb-3 pr-4 font-medium">Rooms</th>
                                            <th className="pb-3 font-medium">Attendance</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {facilities.map((facility) => (
                                            <tr key={facility.shelterId} className="border-b border-border/60 last:border-0">
                                                <td className="py-3 pr-4 font-medium text-card-foreground">{facility.name}</td>
                                                <td className="py-3 pr-4 text-muted-foreground">{facility.code}</td>
                                                <td className="py-3 pr-4">
                                                    <span
                                                        className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${
                                                            facility.isActive
                                                                ? 'bg-emerald-500/10 text-emerald-600'
                                                                : 'bg-muted text-muted-foreground'
                                                        }`}
                                                    >
                                                        {facility.isActive ? 'Active' : 'Inactive'}
                                                    </span>
                                                </td>
                                                <td className="py-3 pr-4">{facility.employees}</td>
                                                <td className="py-3 pr-4">{facility.clients}</td>
                                                <td className="py-3 pr-4">{facility.rooms}</td>
                                                <td className="py-3">{facility.attendance.toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    <div className="bg-linear-to-br from-card to-secondary rounded-xl p-6 shadow-sm border border-border">
                        <h3 className="text-lg font-semibold text-card-foreground mb-4 flex items-center gap-2">
                            <span className="w-1.5 h-5 bg-primary rounded-full inline-block" />
                            Quick Actions
                        </h3>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <Link
                                href={routes.clientList}
                                className="group flex flex-col items-center gap-2.5 p-4 rounded-xl bg-primary/5 hover:bg-primary/15 border border-primary/20 hover:border-primary/40 text-primary transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
                            >
                                <span className="w-10 h-10 flex items-center justify-center rounded-full bg-primary/10 group-hover:bg-primary/20 transition-colors">
                                    <LogIn className="w-5 h-5" />
                                </span>
                                <span className="text-xs font-semibold text-center leading-tight">Manual Punch In/Out</span>
                            </Link>
                            <Link
                                href={routes.workOrders}
                                className="group flex flex-col items-center gap-2.5 p-4 rounded-xl bg-amber-500/5 hover:bg-amber-500/15 border border-amber-500/20 hover:border-amber-500/40 text-amber-600 dark:text-amber-400 transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
                            >
                                <span className="w-10 h-10 flex items-center justify-center rounded-full bg-amber-500/10 group-hover:bg-amber-500/20 transition-colors">
                                    <Wrench className="w-5 h-5" />
                                </span>
                                <span className="text-xs font-semibold text-center leading-tight">Create Work Order</span>
                            </Link>
                            <Link
                                href={routes.companyShelters}
                                className="group flex flex-col items-center gap-2.5 p-4 rounded-xl bg-cyan-500/5 hover:bg-cyan-500/15 border border-cyan-500/20 hover:border-cyan-500/40 text-cyan-600 dark:text-cyan-400 transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
                            >
                                <span className="w-10 h-10 flex items-center justify-center rounded-full bg-cyan-500/10 group-hover:bg-cyan-500/20 transition-colors">
                                    <BedDouble className="w-5 h-5" />
                                </span>
                                <span className="text-xs font-semibold text-center leading-tight">Manage Facilities</span>
                            </Link>
                            <Link
                                href={routes.attendance}
                                className="group flex flex-col items-center gap-2.5 p-4 rounded-xl bg-emerald-500/5 hover:bg-emerald-500/15 border border-emerald-500/20 hover:border-emerald-500/40 text-emerald-600 dark:text-emerald-400 transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
                            >
                                <span className="w-10 h-10 flex items-center justify-center rounded-full bg-emerald-500/10 group-hover:bg-emerald-500/20 transition-colors">
                                    <History className="w-5 h-5" />
                                </span>
                                <span className="text-xs font-semibold text-center leading-tight">Attendance History</span>
                            </Link>
                            <Link
                                href={`${routes.announcements}?create=true`}
                                className="group flex flex-col items-center gap-2.5 p-4 rounded-xl bg-violet-500/5 hover:bg-violet-500/15 border border-violet-500/20 hover:border-violet-500/40 text-violet-600 dark:text-violet-400 transition-all duration-200 hover:shadow-md hover:-translate-y-0.5"
                            >
                                <span className="w-10 h-10 flex items-center justify-center rounded-full bg-violet-500/10 group-hover:bg-violet-500/20 transition-colors">
                                    <Megaphone className="w-5 h-5" />
                                </span>
                                <span className="text-xs font-semibold text-center leading-tight">Create Announcement</span>
                            </Link>
                        </div>
                    </div>
                </>
            ) : null}
        </div>
    );
}
