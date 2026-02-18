"use client";

import { Download, Building2, BedDouble, Users, TrendingUp, AlertTriangle } from "lucide-react";
import { useState, useEffect } from "react";
import { getOccupancyReport, type OccupancyReportData, type FacilityBreakdown } from "@/lib/api/dashboard";
import toast from "react-hot-toast";

const OccupancyReport = () => {
    const [selectedFacility, setSelectedFacility] = useState("all");
    const [selectedPeriod, setSelectedPeriod] = useState("month");
    const [data, setData] = useState<OccupancyReportData | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        fetchOccupancyData();
    }, [selectedPeriod]);
    const fetchOccupancyData = async () => {
        setIsLoading(true);
        try {
            const response = await getOccupancyReport(selectedPeriod);
            if (response.error) {
                toast.error(response.error);
            } else if (response.data) {
                setData(response.data);
            }
        } catch (error) {
            console.error(error);
            toast.error("Failed to fetch occupancy report");
        } finally {
            setIsLoading(false);
        }
    };

    if (isLoading && !data) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    const overviewStats = data ? [
        { label: "Total Capacity", value: data.stats.totalCapacity.toString(), icon: BedDouble, color: "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400" },
        { label: "Currently Occupied", value: data.stats.currentlyOccupied.toString(), icon: Users, color: "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400" },
        { label: "Available Beds", value: data.stats.availableBeds.toString(), icon: BedDouble, color: "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400" },
        { label: "Vacant Beds", value: data.stats.vacantBeds.toString(), icon: BedDouble, color: "bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400" },
        { label: "Out of Order", value: data.stats.outOfOrderBeds.toString(), icon: AlertTriangle, color: "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400" },
        { label: "Occupancy Rate", value: `${data.stats.occupancyRate}%`, icon: TrendingUp, color: "bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400" },
    ] : [];

    // Filter facility breakdown based on selection if needed
    // The API returns all facilities. If we want client-side filtering:
    const filteredFacilities = data ? (selectedFacility === 'all'
        ? data.breakdown.byFacility
        : data.breakdown.byFacility.filter((s: FacilityBreakdown) => s._id === selectedFacility)
    ) : [];

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 dark:text-white">Occupancy Report</h1>
                    <p className="text-gray-500 dark:text-gray-400 mt-1">Facility occupancy analytics and trends</p>
                </div>
                {/* <div className="flex items-center gap-3">
                    <select
                        value={selectedFacility}
                        onChange={(e) => setSelectedFacility(e.target.value)}
                        className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2.5 w-40"
                    >
                        <option value="all">All Facilities</option>
                        {data?.breakdown.byFacility.map((facility: FacilityBreakdown) => (
                            <option key={facility._id} value={facility._id}>{facility.name}</option>
                        ))}
                    </select>

                    <select
                        value={selectedPeriod}
                        onChange={(e) => setSelectedPeriod(e.target.value)}
                        className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2.5 w-28"
                    >
                        <option value="week">Week</option>
                        <option value="month">Month</option>
                        <option value="quarter">Quarter</option>
                        <option value="year">Year</option>
                    </select>

                    <button className="flex items-center gap-2 px-4 py-2 border border-blue-600 text-blue-600 rounded-lg hover:bg-blue-50 dark:border-blue-500 dark:text-blue-500 dark:hover:bg-gray-800 transition-colors">
                        <Download className="w-4 h-4" />
                        Export
                    </button>
                </div> */}
            </div>

            {/* Overview Stats */}
            {data && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {overviewStats.map((stat) => (
                        <div key={stat.label} className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
                            <div className="flex items-center gap-4">
                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${stat.color}`}>
                                    <stat.icon className="w-6 h-6" />
                                </div>
                                <div>
                                    <p className="text-sm text-gray-500 dark:text-gray-400">{stat.label}</p>
                                    <p className="text-2xl font-bold text-gray-900 dark:text-white">{stat.value}</p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Facility Breakdown */}
                {data && (
                    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
                            <h3 className="flex items-center gap-2 text-lg font-semibold text-gray-900 dark:text-white">
                                <Building2 className="w-5 h-5" />
                                Facility Breakdown
                            </h3>
                        </div>
                        <div className="p-6">
                            <div className="space-y-4">
                                {filteredFacilities.map((facility) => (
                                    <div key={facility.name} className="space-y-2">
                                        <div className="flex items-center justify-between">
                                            <span className="font-medium text-gray-900 dark:text-white">{facility.name}</span>
                                            <span className="text-sm text-gray-500 dark:text-gray-400">
                                                {facility.occupied}/{facility.totalCapacity} beds ({facility.occupancyRate}%)
                                            </span>
                                        </div>
                                        <div className="h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                                            <div
                                                className={`h-full rounded-full transition-all ${facility.occupancyRate >= 90 ? "bg-red-500" : facility.occupancyRate >= 75 ? "bg-amber-500" : "bg-green-500"
                                                    }`}
                                                style={{ width: `${facility.occupancyRate}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* Monthly Trend */}
                {/* {data && (
                    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
                            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Occupancy Trend</h3>
                        </div>
                        <div className="p-6">
                            <div className="flex items-end justify-between h-48 gap-2">
                                {data.trend.map((item) => (
                                    <div key={item.month} className="flex flex-col items-center flex-1">
                                        <span className="text-sm font-medium mb-2 text-gray-900 dark:text-white">{item.occupancyRate}%</span>
                                        <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-t-lg relative" style={{ height: "100%" }}>
                                            <div
                                                className="absolute bottom-0 left-0 right-0 bg-blue-600 rounded-t-lg transition-all"
                                                style={{ height: `${item.occupancyRate}%` }}
                                            />
                                        </div>
                                        <span className="text-xs text-gray-500 dark:text-gray-400 mt-2">{item.month}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )} */}
            </div>
        </div>
    );
};

export default OccupancyReport;
