"use client";

import { Download, Users, UserCheck, UserX, Clock, TrendingUp } from "lucide-react";
import { useState } from "react";

const ClientsReport = () => {
  const [selectedPeriod, setSelectedPeriod] = useState("month");
  const [selectedShelter, setSelectedShelter] = useState("all");

  const stats = [
    { label: "Total Clients", value: "156", icon: Users, color: "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400", change: "+12" },
    { label: "Currently Checked In", value: "89", icon: UserCheck, color: "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400", change: "+5" },
    { label: "Checked Out This Month", value: "34", icon: UserX, color: "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400", change: "+8" },
    { label: "Avg. Stay Duration", value: "14 days", icon: Clock, color: "bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400", change: "+2" },
  ];

  const clientsByStatus = [
    { status: "Checked In", count: 89, percentage: 57 },
    { status: "Checked Out", count: 34, percentage: 22 },
    { status: "Pending", count: 33, percentage: 21 },
  ];

  const recentActivity = [
    { name: "John Doe", action: "Checked In", date: "Jan 25, 2024", shelter: "Downtown Shelter" },
    { name: "Jane Smith", action: "Checked Out", date: "Jan 24, 2024", shelter: "Eastside Haven" },
    { name: "Robert Johnson", action: "Checked In", date: "Jan 24, 2024", shelter: "Downtown Shelter" },
    { name: "Emily Davis", action: "Checked In", date: "Jan 23, 2024", shelter: "Community Care" },
    { name: "Michael Brown", action: "Checked Out", date: "Jan 22, 2024", shelter: "Eastside Haven" },
  ];

  const stayDurationData = [
    { range: "1-7 days", count: 25 },
    { range: "8-14 days", count: 32 },
    { range: "15-30 days", count: 18 },
    { range: "30+ days", count: 14 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 dark:text-white">Clients Report</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Client analytics and activity overview</p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={selectedShelter}
            onChange={(e) => setSelectedShelter(e.target.value)}
            className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2.5 w-40"
          >
            <option value="all">All Shelters</option>
            <option value="downtown">Downtown Shelter</option>
            <option value="eastside">Eastside Haven</option>
            <option value="community">Community Care</option>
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
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div key={stat.label} className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">{stat.label}</p>
                <p className="text-2xl font-bold mt-1 text-gray-900 dark:text-white">{stat.value}</p>
                <p className="text-sm text-green-600 mt-1 flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" />
                  {stat.change} this month
                </p>
              </div>
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${stat.color}`}>
                <stat.icon className="w-6 h-6" />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Client Status Distribution */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
          <div className="p-6 border-b border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Client Status Distribution</h3>
          </div>
          <div className="p-6">
            <div className="space-y-4">
              {clientsByStatus.map((item) => (
                <div key={item.status} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-gray-900 dark:text-white">{item.status}</span>
                    <span className="text-gray-500 dark:text-gray-400">{item.count} clients ({item.percentage}%)</span>
                  </div>
                  <div className="h-3 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full transition-all"
                      style={{ width: `${item.percentage}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Stay Duration */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
          <div className="p-6 border-b border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Stay Duration Distribution</h3>
          </div>
          <div className="p-6">
            <div className="flex items-end justify-between h-40 gap-4">
              {stayDurationData.map((item) => (
                <div key={item.range} className="flex flex-col items-center flex-1">
                  <span className="text-sm font-medium mb-2 text-gray-900 dark:text-white">{item.count}</span>
                  <div className="w-full bg-gray-100 dark:bg-gray-700 rounded-t-lg relative" style={{ height: "100%" }}>
                    <div
                      className="absolute bottom-0 left-0 right-0 bg-blue-600 rounded-t-lg transition-all"
                      style={{ height: `${(item.count / 35) * 100}%` }}
                    />
                  </div>
                  <span className="text-xs text-gray-500 dark:text-gray-400 mt-2 text-center">{item.range}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="p-6 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Recent Client Activity</h3>
        </div>
        <div className="p-6">
          <div className="space-y-3">
            {recentActivity.map((activity, index) => (
              <div key={index} className="flex items-center justify-between p-3 rounded-lg bg-gray-50 dark:bg-gray-700/50">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                    <span className="text-sm font-semibold text-blue-600 dark:text-blue-400">
                      {activity.name.split(" ").map((n) => n[0]).join("")}
                    </span>
                  </div>
                  <div>
                    <p className="font-medium text-gray-900 dark:text-white">{activity.name}</p>
                    <p className="text-sm text-gray-500 dark:text-gray-400">{activity.shelter}</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${activity.action === "Checked In"
                    ? "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400"
                    : "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300"
                    }`}>
                    {activity.action}
                  </span>
                  <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{activity.date}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ClientsReport;
