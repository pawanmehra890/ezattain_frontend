'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getDashboard, type DashboardResponse, type AdminDashboardResponse, type FacilityDashboardResponse, type EmployeeDashboardResponse } from '@/lib/api/dashboard';
import toast from 'react-hot-toast';
import { StatCard } from '@/components/dashboard/StatCard';
import { OccupancyChart } from '@/components/dashboard/OccupancyChart';
import { WorkOrdersChart } from '@/components/dashboard/WorkOrdersChart';
import { getWorkOrders } from '@/lib/api/workOrders';
import Link from 'next/link';
import { routes } from '@/lib/routes';
import {
    BedDouble,
    Users,
    UserCheck,
    Building2,
    Clock,
    AlertTriangle,
    UserPlus,
    CalendarDays,
    LogIn,
    Smartphone,
    Wrench,
} from 'lucide-react';


export default function DashboardPage() {
    const { user } = useAuth();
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

    useEffect(() => {
        fetchDashboardData();
        fetchWorkOrdersData();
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
            // Set default values on error
            setWorkOrdersData({
                pending: 0,
                inProgress: 0,
                completed: 0,
                cancelled: 0,
            });
        }
    };

    useEffect(() => {
        const updateTime = () => {
            const now = new Date();
            setLastUpdated(now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true }));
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
        return (
            <>
                <StatCard
                    title="Total Facilities"
                    value={summary.facilities.total}
                    change={`${summary.facilities.active} active`}
                    changeType="positive"
                    icon={Building2}
                    gradient="bg-linear-to-br from-blue-500 to-indigo-600"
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
                    title="Total Clients"
                    value={summary.clients.total}
                    change={`${summary.clients.active} active`}
                    changeType="positive"
                    icon={UserPlus}
                    gradient="bg-linear-to-br from-orange-500 to-red-500"
                />
                <StatCard
                    title="Total Devices"
                    value={summary.devices.total}
                    change="All devices"
                    icon={Smartphone}
                    gradient="bg-linear-to-br from-purple-500 to-pink-500"
                />
                <StatCard
                    title="Total Rooms"
                    value={summary.rooms.total}
                    change={`${summary.rooms.totalBeds} total beds`}
                    icon={BedDouble}
                    gradient="bg-linear-to-br from-cyan-500 to-blue-500"
                />
                <StatCard
                    title="Total Attendance"
                    value={summary.attendance.total.toLocaleString()}
                    change={`${summary.attendance.today} today, ${summary.attendance.last7Days} last 7 days`}
                    icon={CalendarDays}
                    gradient="bg-linear-to-br from-rose-500 to-orange-400"
                />
                <StatCard
                    title="Total Check-Ins"
                    value={summary.checkIns.total}
                    change={`${summary.checkIns.today || 0} today`}
                    changeType="positive"
                    icon={LogIn}
                    gradient="bg-linear-to-br from-violet-500 to-fuchsia-500"
                />
                {summary.workOrders && (
                    <StatCard
                        title="Work Orders"
                        value={summary.workOrders.total}
                        change="Total work orders"
                        changeType="positive"
                        icon={Wrench}
                        gradient="bg-linear-to-br from-amber-500 to-yellow-600"
                    />
                )}
            </>
        );
    };

    const renderFacilityDashboard = (data: FacilityDashboardResponse) => {
        const { summary } = data;
        return (
            <>
                <StatCard
                    title="Total Employees"
                    value={summary.employees.total}
                    change={`${summary.employees.active} active`}
                    changeType="positive"
                    icon={Users}
                    gradient="bg-linear-to-br from-blue-500 to-indigo-600"
                />
                <StatCard
                    title="Total Clients"
                    value={summary.clients.total}
                    change={`${summary.clients.active} active`}
                    changeType="positive"
                    icon={UserPlus}
                    gradient="bg-linear-to-br from-emerald-500 to-teal-600"
                />
                <StatCard
                    title="Total Devices"
                    value={summary.devices.total}
                    change="All devices"
                    icon={Smartphone}
                    gradient="bg-linear-to-br from-orange-500 to-red-500"
                />
                <StatCard
                    title="Total Rooms"
                    value={summary.rooms.total}
                    change={`${summary.rooms.totalBeds} total beds`}
                    icon={BedDouble}
                    gradient="bg-linear-to-br from-purple-500 to-pink-500"
                />
                <StatCard
                    title="Occupied Beds"
                    value={summary.rooms.occupied || 0}
                    change={`${summary.rooms.available || 0} vacant`}
                    changeType="positive"
                    icon={UserCheck}
                    gradient="bg-linear-to-br from-cyan-500 to-blue-500"
                />
                <StatCard
                    title="Total Attendance"
                    value={summary.attendance.total.toLocaleString()}
                    change={`${summary.attendance.today} today`}
                    icon={CalendarDays}
                    gradient="bg-linear-to-br from-rose-500 to-orange-400"
                />
                <StatCard
                    title="Total Check-Ins"
                    value={summary.checkIns.total}
                    change={`${summary.checkIns.today || 0} today`}
                    changeType="positive"
                    icon={LogIn}
                    gradient="bg-linear-to-br from-violet-500 to-fuchsia-500"
                />
                {summary?.workOrders && (
                    <StatCard
                        title="Work Orders"
                        value={summary.workOrders.total || 0}
                        change="Total work orders"
                        changeType="positive"
                        icon={Wrench}
                        gradient="bg-linear-to-br from-amber-500 to-yellow-600"
                    />
                )}
            </>
        );
    };

    const renderEmployeeDashboard = (data: EmployeeDashboardResponse | FacilityDashboardResponse) => {
        // Employee dashboard uses the same structure as facility dashboard
        const summary = (data as FacilityDashboardResponse).summary;
        return (
            <>
                <StatCard
                    title="Total Clients"
                    value={summary.clients.total}
                    change={`${summary.clients.active} active`}
                    changeType="positive"
                    icon={UserPlus}
                    gradient="bg-linear-to-br from-emerald-500 to-teal-600"
                />
                <StatCard
                    title="Total Devices"
                    value={summary.devices.total}
                    change="All devices"
                    icon={Smartphone}
                    gradient="bg-linear-to-br from-orange-500 to-red-500"
                />
                <StatCard
                    title="Total Rooms"
                    value={summary.rooms.total}
                    change={`${summary.rooms.totalBeds} total beds`}
                    icon={BedDouble}
                    gradient="bg-linear-to-br from-purple-500 to-pink-500"
                />
                <StatCard
                    title="Occupied Beds"
                    value={summary.rooms.occupied || 0}
                    change={`${summary.rooms.available || 0} vacant`}
                    changeType="positive"
                    icon={UserCheck}
                    gradient="bg-linear-to-br from-cyan-500 to-blue-500"
                />
                <StatCard
                    title="Total Attendance"
                    value={summary.attendance.total.toLocaleString()}
                    change={`${summary.attendance.today} today`}
                    icon={CalendarDays}
                    gradient="bg-linear-to-br from-rose-500 to-orange-400"
                />
                <StatCard
                    title="Total Check-Ins"
                    value={summary.checkIns.total}
                    change={`${summary.checkIns.today || 0} today`}
                    changeType="positive"
                    icon={LogIn}
                    gradient="bg-linear-to-br from-violet-500 to-fuchsia-500"
                />
                <StatCard
                    title="Work Orders"
                    value={(workOrdersData.pending + workOrdersData.inProgress + workOrdersData.completed + workOrdersData.cancelled) || summary?.workOrders?.total || 0}
                    change="Total work orders"
                    changeType="positive"
                    icon={Wrench}
                    gradient="bg-linear-to-br from-amber-500 to-yellow-600"
                />
            </>
        );
    };


    const renderDashboard = () => {
        if (!dashboardData) return null;

        if (dashboardData.role === 'admin') {
            return renderAdminDashboard(dashboardData as AdminDashboardResponse);
        } else if (dashboardData.role === 'facility') {
            return renderFacilityDashboard(dashboardData as FacilityDashboardResponse);
        } else if (dashboardData.role === 'employee') {
            return renderEmployeeDashboard(dashboardData as EmployeeDashboardResponse);
        }

        return null;
    };

    return (
        <div className="space-y-6">
            {/* Header with gradient background */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 -m-4 lg:-m-8 mb-2 bg-linear-to-r from-primary via-chart-4 to-primary rounded-b-3xl">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-bold text-white">Dashboard</h1>
                    <p className="text-white/80 mt-1">
                        {user?.role === 'admin' && 'Overall statistics across all facilities'}
                        {user?.role === 'facility' && 'Welcome back! Here\'s your facility overview.'}
                        {user?.role === 'staff' && 'Your personal dashboard'}
                    </p>
                </div>
                <div className="flex items-center gap-2 text-sm text-white/80 bg-white/10 px-4 py-2 rounded-full backdrop-blur-sm">
                    <Clock className="w-4 h-4" />
                    <span>Last updated: {lastUpdated}</span>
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

                    {/* Bed Occupancy Chart - Only show for facility and admin roles */}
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
                            <h3 className="text-lg font-semibold text-card-foreground mb-4">Quick Buttons</h3>
                            <div className="grid grid-cols-2 gap-3">
                                <Link
                                    href={routes.checkIn}
                                    className="p-4 rounded-lg bg-linear-to-br from-primary/20 to-primary/10 hover:from-primary/30 hover:to-primary/20 text-primary text-sm font-medium transition-all text-center border border-primary/20"
                                >
                                    Manual Punch In
                                </Link>
                                <Link
                                    href={routes.checkOut}
                                    className="p-4 rounded-lg bg-linear-to-br from-success/20 to-success/10 hover:from-success/30 hover:to-success/20 text-success text-sm font-medium transition-all text-center border border-success/20"
                                >
                                    Manual Punch Out

                                </Link>
                                <Link
                                    href={routes.workOrders}
                                    className="p-4 rounded-lg bg-linear-to-br from-warning/20 to-warning/10 hover:from-warning/30 hover:to-warning/20 text-warning text-sm font-medium transition-all text-center border border-warning/20"
                                >
                                    Work Order
                                </Link>
                                <Link
                                    href={routes.clients}
                                    className="p-4 rounded-lg bg-linear-to-br from-chart-4/20 to-chart-4/10 hover:from-chart-4/30 hover:to-chart-4/20 text-chart-4 text-sm font-medium transition-all text-center border border-chart-4/20"
                                >
                                    Clients
                                </Link>
                            </div>
                        </div>
                    </div>
                    {/* Work Orders Chart - Only show for facility and admin roles */}

                </>
            )}
        </div>
    );
}
