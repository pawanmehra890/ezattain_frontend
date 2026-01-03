'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getDashboard, type DashboardResponse, type AdminDashboardResponse, type ShelterDashboardResponse, type EmployeeDashboardResponse } from '@/lib/api/dashboard';
import toast from 'react-hot-toast';

interface MetricCardProps {
    title: string;
    value: string;
    subtitle: string;
    icon: string;
    iconColor: string;
    subtitleColor?: string;
}

function MetricCard({ title, value, subtitle, icon, iconColor, subtitleColor = 'text-gray-600 dark:text-gray-400' }: MetricCardProps) {
    return (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400">{title}</h3>
                <div className={`p-2 rounded-lg ${iconColor}`}>
                    {icon === 'bed' && (
                        <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
                        </svg>
                    )}
                    {icon === 'users-green' && (
                        <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                        </svg>
                    )}
                    {icon === 'stack' && (
                        <svg className="w-5 h-5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                        </svg>
                    )}
                    {icon === 'warning' && (
                        <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                    )}
                    {icon === 'users-purple' && (
                        <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                        </svg>
                    )}
                    {icon === 'users-blue' && (
                        <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                        </svg>
                    )}
                    {icon === 'wrench' && (
                        <svg className="w-5 h-5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                        </svg>
                    )}
                    {icon === 'device' && (
                        <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 3v2m6-2v2M9 19v2m6-2v2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2zM9 9h6v6H9V9z" />
                        </svg>
                    )}
                    {icon === 'calendar' && (
                        <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                    )}
                    {icon === 'check-in' && (
                        <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                    )}
                </div>
            </div>
            <div className="text-3xl font-bold text-gray-900 dark:text-white mb-1">{value}</div>
            <p className={`text-sm ${subtitleColor}`}>{subtitle}</p>
        </div>
    );
}

export default function DashboardPage() {
    const { user } = useAuth();
    const [lastUpdated, setLastUpdated] = useState('');
    const [dashboardData, setDashboardData] = useState<DashboardResponse | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        fetchDashboardData();
    }, []);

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
                <MetricCard
                    title="Total Shelters"
                    value={summary.shelters.total.toString()}
                    subtitle={`${summary.shelters.active} active`}
                    icon="users-blue"
                    iconColor="bg-blue-50 dark:bg-blue-900/20"
                />
                <MetricCard
                    title="Total Employees"
                    value={summary.employees.total.toString()}
                    subtitle={`${summary.employees.active} active`}
                    icon="users-blue"
                    iconColor="bg-blue-50 dark:bg-blue-900/20"
                />
                <MetricCard
                    title="Total Clients"
                    value={summary.clients.total.toString()}
                    subtitle={`${summary.clients.active} active`}
                    icon="users-purple"
                    iconColor="bg-purple-50 dark:bg-purple-900/20"
                />
                <MetricCard
                    title="Total Devices"
                    value={summary.devices.total.toString()}
                    subtitle="All machines"
                    icon="device"
                    iconColor="bg-indigo-50 dark:bg-indigo-900/20"
                />
                <MetricCard
                    title="Total Rooms"
                    value={summary.rooms.total.toString()}
                    subtitle={`${summary.rooms.totalBeds} total beds`}
                    icon="bed"
                    iconColor="bg-blue-50 dark:bg-blue-900/20"
                />
                <MetricCard
                    title="Total Attendance"
                    value={summary.attendance.total.toLocaleString()}
                    subtitle={`${summary.attendance.today} today, ${summary.attendance.last7Days} last 7 days`}
                    icon="calendar"
                    iconColor="bg-blue-50 dark:bg-blue-900/20"
                />
                <MetricCard
                    title="Total Check-Ins"
                    value={summary.checkIns.total.toString()}
                    subtitle={`${summary.checkIns.today || 0} today, ${summary.checkIns.last7Days || 0} last 7 days`}
                    icon="check-in"
                    iconColor="bg-green-50 dark:bg-green-900/20"
                    subtitleColor="text-green-600 dark:text-green-400"
                />
            </>
        );
    };

    const renderShelterDashboard = (data: ShelterDashboardResponse) => {
        const { summary } = data;
        return (
            <>
                <MetricCard
                    title="Total Employees"
                    value={summary.employees.total.toString()}
                    subtitle={`${summary.employees.active} active`}
                    icon="users-blue"
                    iconColor="bg-blue-50 dark:bg-blue-900/20"
                />
                <MetricCard
                    title="Total Clients"
                    value={summary.clients.total.toString()}
                    subtitle={`${summary.clients.active} active`}
                    icon="users-purple"
                    iconColor="bg-purple-50 dark:bg-purple-900/20"
                />
                <MetricCard
                    title="Total Devices"
                    value={summary.devices.total.toString()}
                    subtitle="All machines"
                    icon="device"
                    iconColor="bg-indigo-50 dark:bg-indigo-900/20"
                />
                <MetricCard
                    title="Total Rooms"
                    value={summary.rooms.total.toString()}
                    subtitle={`${summary.rooms.totalBeds} total beds`}
                    icon="bed"
                    iconColor="bg-blue-50 dark:bg-blue-900/20"
                />
                <MetricCard
                    title="Occupied Beds"
                    value={summary.rooms.occupied?.toString() || '0'}
                    subtitle={`${summary.rooms.available || 0} available`}
                    icon="users-green"
                    iconColor="bg-green-50 dark:bg-green-900/20"
                    subtitleColor="text-green-600 dark:text-green-400"
                />
                <MetricCard
                    title="Total Attendance"
                    value={summary.attendance.total.toLocaleString()}
                    subtitle={`${summary.attendance.today} today, ${summary.attendance.last7Days} last 7 days`}
                    icon="calendar"
                    iconColor="bg-blue-50 dark:bg-blue-900/20"
                />
                <MetricCard
                    title="Total Check-Ins"
                    value={summary.checkIns.total.toString()}
                    subtitle={`${summary.checkIns.today || 0} today, ${summary.checkIns.last7Days || 0} last 7 days`}
                    icon="check-in"
                    iconColor="bg-green-50 dark:bg-green-900/20"
                    subtitleColor="text-green-600 dark:text-green-400"
                />
            </>
        );
    };

    const renderEmployeeDashboard = (data: EmployeeDashboardResponse) => {
        const { summary } = data;
        return (
            <>
                <MetricCard
                    title="My Clients"
                    value={summary.myClients.total.toString()}
                    subtitle={`${summary.myClients.active} active, +${summary.myClients.addedLast7Days} added last 7 days`}
                    icon="users-purple"
                    iconColor="bg-purple-50 dark:bg-purple-900/20"
                    subtitleColor="text-green-600 dark:text-green-400"
                />
                <MetricCard
                    title="Total Attendance"
                    value={summary.attendance.total.toLocaleString()}
                    subtitle={`${summary.attendance.today} today, ${summary.attendance.last7Days} last 7 days`}
                    icon="calendar"
                    iconColor="bg-blue-50 dark:bg-blue-900/20"
                />
                <MetricCard
                    title="Total Check-Ins"
                    value={summary.checkIns.total.toString()}
                    subtitle="All time check-ins"
                    icon="check-in"
                    iconColor="bg-green-50 dark:bg-green-900/20"
                    subtitleColor="text-green-600 dark:text-green-400"
                />
            </>
        );
    };

    const renderDashboard = () => {
        if (!dashboardData) return null;

        if (dashboardData.role === 'admin') {
            return renderAdminDashboard(dashboardData);
        } else if (dashboardData.role === 'shelter') {
            return renderShelterDashboard(dashboardData);
        } else if (dashboardData.role === 'employee') {
            return renderEmployeeDashboard(dashboardData);
        }

        return null;
    };

    return (
        <div>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Dashboard</h1>
                    <p className="text-gray-600 dark:text-gray-400">
                        {user?.role === 'admin' && 'Overall statistics across all shelters'}
                        {user?.role === 'shelter' && 'Statistics for your shelter'}
                        {user?.role === 'staff' && 'Your personal statistics'}
                    </p>
                </div>
                <div className="mt-4 sm:mt-0 text-sm text-gray-500 dark:text-gray-400">
                    Last updated: {lastUpdated}
                </div>
            </div>

            {error && (
                <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
                    <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
                </div>
            )}

            {isLoading ? (
                <div className="flex items-center justify-center py-12">
                    <div className="text-center">
                        <svg className="animate-spin h-8 w-8 mx-auto mb-2 text-blue-600" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <p className="text-gray-600 dark:text-gray-400">Loading dashboard data...</p>
                    </div>
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
                    {renderDashboard()}
                </div>
            )}
        </div>
    );
}
