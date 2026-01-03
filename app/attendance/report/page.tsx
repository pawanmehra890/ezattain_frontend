'use client';

import { useState, useEffect } from 'react';
import {
  getDailyReport,
  getMonthlyReport,
  syncDayReports,
  syncMonthReports,
  type DailyReportRecord,
  type MonthlyReportRecord,
  type GetDailyReportParams,
  type GetMonthlyReportParams,
} from '@/lib/api/reports';
import { getDepartments } from '@/lib/api/departments';
import Link from 'next/link';
import Pagination from '@/components/Pagination';
import toast from 'react-hot-toast';

type TabType = 'daily' | 'monthly';

export default function AttendanceReportPage() {
  const [activeTab, setActiveTab] = useState<TabType>('daily');

  // Daily Report States
  const [dailyRecords, setDailyRecords] = useState<DailyReportRecord[]>([]);
  const [dailyLoading, setDailyLoading] = useState(false);
  const [dailyError, setDailyError] = useState<string | null>(null);
  const [dailyTotal, setDailyTotal] = useState(0);
  const [dailyCurrentPage, setDailyCurrentPage] = useState(1);
  const [dailyPageSize, setDailyPageSize] = useState(15);
  const [dailySyncing, setDailySyncing] = useState(false);
  const [dailyFilters, setDailyFilters] = useState<GetDailyReportParams>({
    startdate: new Date(new Date().setDate(new Date().getDate() - 7)).toISOString().split('T')[0],
    enddate: new Date().toISOString().split('T')[0],
    search: '',
    pageNum: 1,
    limit: 15,
    departmentIds: [],
    late: undefined,
    lv: undefined,
    absent: undefined,
    overtime: undefined,
    leave: undefined,
  });

  // Monthly Report States
  const [monthlyRecords, setMonthlyRecords] = useState<MonthlyReportRecord[]>([]);
  const [monthlyLoading, setMonthlyLoading] = useState(false);
  const [monthlyError, setMonthlyError] = useState<string | null>(null);
  const [monthlyTotal, setMonthlyTotal] = useState(0);
  const [monthlyCurrentPage, setMonthlyCurrentPage] = useState(1);
  const [monthlyPageSize, setMonthlyPageSize] = useState(15);
  const [monthlySyncing, setMonthlySyncing] = useState(false);
  const [monthlyFilters, setMonthlyFilters] = useState<GetMonthlyReportParams>({
    month: new Date().toISOString().slice(0, 7), // YYYY-MM format
    search: '',
    pageNum: 1,
    limit: 15,
    departmentIds: [],
  });

  // Departments for filter
  const [departments, setDepartments] = useState<Array<{ id: number; name: string }>>([]);

  // Fetch departments once on mount
  useEffect(() => {
    fetchDepartments();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fetch reports when tab changes
  useEffect(() => {
    if (activeTab === 'daily') {
      fetchDailyReport();
    } else {
      fetchMonthlyReport();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  // Fetch daily report when pagination changes
  useEffect(() => {
    if (activeTab === 'daily') {
      fetchDailyReport();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dailyCurrentPage, dailyPageSize]);

  // Fetch monthly report when pagination changes
  useEffect(() => {
    if (activeTab === 'monthly') {
      fetchMonthlyReport();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [monthlyCurrentPage, monthlyPageSize]);

  const fetchDepartments = async () => {
    try {
      const response = await getDepartments({});
      if (response.data && Array.isArray(response.data)) {
        const flattenDepartments = (depts: any[]): any[] => {
          const result: any[] = [];
          depts.forEach((dept) => {
            result.push({ id: dept.id, name: dept.name });
            if (dept.children && dept.children.length > 0) {
              result.push(...flattenDepartments(dept.children));
            }
          });
          return result;
        };
        setDepartments(flattenDepartments(response.data));
      }
    } catch (err) {
      console.error('Failed to fetch departments:', err);
    }
  };

  const fetchDailyReport = async () => {
    setDailyLoading(true);
    setDailyError(null);

    try {
      const params: GetDailyReportParams = {
        ...dailyFilters,
        pageNum: dailyCurrentPage,
        limit: dailyPageSize,
      };

      const response = await getDailyReport(params);

      if (response.error) {
        setDailyError(response.error);
        setDailyRecords([]);
        setDailyTotal(0);
      } else if (response.data) {
        setDailyRecords(response.data.data?.rows || []);
        setDailyTotal(response.data.data?.total || 0);
      }
    } catch (err) {
      setDailyError(err instanceof Error ? err.message : 'Failed to fetch daily report');
      setDailyRecords([]);
      setDailyTotal(0);
    } finally {
      setDailyLoading(false);
    }
  };

  const fetchMonthlyReport = async () => {
    setMonthlyLoading(true);
    setMonthlyError(null);

    try {
      const params: GetMonthlyReportParams = {
        ...monthlyFilters,
        pageNum: monthlyCurrentPage,
        limit: monthlyPageSize,
      };

      const response = await getMonthlyReport(params);

      if (response.error) {
        setMonthlyError(response.error);
        setMonthlyRecords([]);
        setMonthlyTotal(0);
      } else if (response.data) {
        setMonthlyRecords(response.data.data?.rows || []);
        setMonthlyTotal(response.data.data?.total || 0);
      }
    } catch (err) {
      setMonthlyError(err instanceof Error ? err.message : 'Failed to fetch monthly report');
      setMonthlyRecords([]);
      setMonthlyTotal(0);
    } finally {
      setMonthlyLoading(false);
    }
  };

  const handleDailyFilterChange = (key: keyof GetDailyReportParams, value: any) => {
    setDailyFilters((prev) => ({
      ...prev,
      [key]: value === '' ? undefined : value,
    }));
    setDailyCurrentPage(1);
  };

  const handleMonthlyFilterChange = (key: keyof GetMonthlyReportParams, value: any) => {
    setMonthlyFilters((prev) => ({
      ...prev,
      [key]: value === '' ? undefined : value,
    }));
    setMonthlyCurrentPage(1);
  };

  const handleApplyDailyFilters = () => {
    setDailyCurrentPage(1);
    fetchDailyReport();
  };

  const handleApplyMonthlyFilters = () => {
    setMonthlyCurrentPage(1);
    fetchMonthlyReport();
  };

  const handleResetDailyFilters = () => {
    setDailyFilters({
      startdate: new Date(new Date().setDate(new Date().getDate() - 7)).toISOString().split('T')[0],
      enddate: new Date().toISOString().split('T')[0],
      search: '',
      pageNum: 1,
      limit: 15,
      departmentIds: [],
      late: undefined,
      lv: undefined,
      absent: undefined,
      overtime: undefined,
      leave: undefined,
    });
    setDailyCurrentPage(1);
  };

  const handleResetMonthlyFilters = () => {
    setMonthlyFilters({
      month: new Date().toISOString().slice(0, 7),
      search: '',
      pageNum: 1,
      limit: 15,
      departmentIds: [],
    });
    setMonthlyCurrentPage(1);
  };

  const handleDepartmentToggle = (deptId: number, isDaily: boolean) => {
    if (isDaily) {
      const currentIds = dailyFilters.departmentIds || [];
      const newIds = currentIds.includes(deptId)
        ? currentIds.filter((id) => id !== deptId)
        : [...currentIds, deptId];
      handleDailyFilterChange('departmentIds', newIds);
    } else {
      const currentIds = monthlyFilters.departmentIds || [];
      const newIds = currentIds.includes(deptId)
        ? currentIds.filter((id) => id !== deptId)
        : [...currentIds, deptId];
      handleMonthlyFilterChange('departmentIds', newIds);
    }
  };

  const handleSyncDayReports = async () => {
    setDailySyncing(true);
    setDailyError(null);

    try {
      const syncResponse = await syncDayReports();
      if (syncResponse.error) {
        toast.error(syncResponse.error);
        setDailyError(syncResponse.error);
      } else {
        toast.success('Day reports synced successfully!');
        // Refresh data after sync
        await fetchDailyReport();
      }
    } catch (err: any) {
      const errorMsg = err?.message || 'Failed to sync day reports';
      toast.error(errorMsg);
      setDailyError(errorMsg);
    } finally {
      setDailySyncing(false);
    }
  };

  const handleSyncMonthReports = async () => {
    setMonthlySyncing(true);
    setMonthlyError(null);

    try {
      const syncResponse = await syncMonthReports();
      if (syncResponse.error) {
        toast.error(syncResponse.error);
        setMonthlyError(syncResponse.error);
      } else {
        toast.success('Month reports synced successfully!');
        // Refresh data after sync
        await fetchMonthlyReport();
      }
    } catch (err: any) {
      setMonthlyError(err?.message || 'Failed to sync month reports');
    } finally {
      setMonthlySyncing(false);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Attendance Reports</h1>
            <p className="text-gray-600 dark:text-gray-400">Daily and monthly attendance analytics</p>
          </div>
          <Link
            href="/attendance"
            className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to Attendance
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="mb-6 border-b border-gray-200 dark:border-gray-700">
        <nav className="flex space-x-8">
          <button
            onClick={() => setActiveTab('daily')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${activeTab === 'daily'
              ? 'border-blue-500 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
              }`}
          >
            Daily Report
          </button>
          <button
            onClick={() => setActiveTab('monthly')}
            className={`py-4 px-1 border-b-2 font-medium text-sm ${activeTab === 'monthly'
              ? 'border-blue-500 text-blue-600 dark:text-blue-400'
              : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300 dark:text-gray-400 dark:hover:text-gray-300'
              }`}
          >
            Monthly Report
          </button>
        </nav>
      </div>

      {/* Daily Report Tab */}
      {activeTab === 'daily' && (
        <>
          {dailyError && (
            <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
              <p className="text-sm text-red-800 dark:text-red-200">{dailyError}</p>
            </div>
          )}

          {/* Daily Filters */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 mb-6">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Daily Report Filters</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Start Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={dailyFilters.startdate}
                    onChange={(e) => handleDailyFilterChange('startdate', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    End Date <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={dailyFilters.enddate}
                    onChange={(e) => handleDailyFilterChange('enddate', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Search (Client Number, Name, Mobile)
                  </label>
                  <input
                    type="text"
                    value={dailyFilters.search || ''}
                    onChange={(e) => handleDailyFilterChange('search', e.target.value)}
                    placeholder="Search..."
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Page Size
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="2000"
                    value={dailyPageSize}
                    onChange={(e) => {
                      const val = parseInt(e.target.value) || 15;
                      setDailyPageSize(Math.min(2000, Math.max(1, val)));
                      setDailyCurrentPage(1);
                    }}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Departments
                </label>
                <div className="max-h-32 overflow-y-auto border border-gray-300 dark:border-gray-600 rounded-md p-2 bg-white dark:bg-gray-700">
                  {departments.map((dept) => (
                    <label key={dept.id} className="flex items-center gap-2 py-1">
                      <input
                        type="checkbox"
                        checked={(dailyFilters.departmentIds || []).includes(dept.id)}
                        onChange={() => handleDepartmentToggle(dept.id, true)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        {dept.name} (ID: {dept.id})
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 mt-4">
                <button
                  onClick={handleApplyDailyFilters}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
                >
                  Apply Filters
                </button>
                <button
                  onClick={handleResetDailyFilters}
                  className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>

          {/* Daily Report Table */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Daily Report</h2>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Total: {dailyTotal} records</p>
              </div>
              <button
                onClick={handleSyncDayReports}
                disabled={dailySyncing || dailyLoading}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed text-white font-medium rounded-md transition-colors"
              >
                {dailySyncing ? (
                  <>
                    <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Syncing...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Sync Day Reports
                  </>
                )}
              </button>
            </div>

            <div className="overflow-x-auto">
              {dailyLoading ? (
                <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                  <svg className="animate-spin h-8 w-8 mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Loading daily report...
                </div>
              ) : dailyRecords.length === 0 ? (
                <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                  No daily report records found. Try adjusting your filters.
                </div>
              ) : (
                <>
                  <table className="w-full min-w-full">
                    <thead className="bg-gray-50 dark:bg-gray-900">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">S.No.</th>
                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Date</th>
                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Shift</th>
                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Client Name</th>
                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Client Number</th>
                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Department</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                      {dailyRecords.map((record, index) => (
                        <tr key={record._id || index} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">{(dailyCurrentPage - 1) * dailyPageSize + index + 1}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">{record.dateStr || record.date || record.day || '-'}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">{record.shiftName || '-'}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">{record.staffName || '-'}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">{record.staffNumber || '-'}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">{record.departmentName || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="p-4 border-t border-gray-200 dark:border-gray-700">
                    <Pagination
                      currentPage={dailyCurrentPage}
                      totalPages={Math.ceil(dailyTotal / dailyPageSize)}
                      onPageChange={setDailyCurrentPage}
                      pageSize={dailyPageSize}
                      total={dailyTotal}
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}

      {/* Monthly Report Tab */}
      {activeTab === 'monthly' && (
        <>
          {monthlyError && (
            <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
              <p className="text-sm text-red-800 dark:text-red-200">{monthlyError}</p>
            </div>
          )}

          {/* Monthly Filters */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 mb-6">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Monthly Report Filters</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Month <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="month"
                    required
                    value={monthlyFilters.month}
                    onChange={(e) => handleMonthlyFilterChange('month', e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Search (Client Number, Name, Mobile)
                  </label>
                  <input
                    type="text"
                    value={monthlyFilters.search || ''}
                    onChange={(e) => handleMonthlyFilterChange('search', e.target.value)}
                    placeholder="Search..."
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Page Size
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="2000"
                    value={monthlyPageSize}
                    onChange={(e) => {
                      const val = parseInt(e.target.value) || 15;
                      setMonthlyPageSize(Math.min(2000, Math.max(1, val)));
                      setMonthlyCurrentPage(1);
                    }}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Departments
                </label>
                <div className="max-h-32 overflow-y-auto border border-gray-300 dark:border-gray-600 rounded-md p-2 bg-white dark:bg-gray-700">
                  {departments.map((dept) => (
                    <label key={dept.id} className="flex items-center gap-2 py-1">
                      <input
                        type="checkbox"
                        checked={(monthlyFilters.departmentIds || []).includes(dept.id)}
                        onChange={() => handleDepartmentToggle(dept.id, false)}
                        className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span className="text-sm text-gray-700 dark:text-gray-300">
                        {dept.name} (ID: {dept.id})
                      </span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 mt-4">
                <button
                  onClick={handleApplyMonthlyFilters}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
                >
                  Apply Filters
                </button>
                <button
                  onClick={handleResetMonthlyFilters}
                  className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>

          {/* Monthly Report Table */}
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
            <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Monthly Report</h2>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Total: {monthlyTotal} records</p>
              </div>
              <button
                onClick={handleSyncMonthReports}
                disabled={monthlySyncing || monthlyLoading}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 disabled:cursor-not-allowed text-white font-medium rounded-md transition-colors"
              >
                {monthlySyncing ? (
                  <>
                    <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    Syncing...
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    Sync Month Reports
                  </>
                )}
              </button>
            </div>

            <div className="overflow-x-auto">
              {monthlyLoading ? (
                <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                  <svg className="animate-spin h-8 w-8 mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Loading monthly report...
                </div>
              ) : monthlyRecords.length === 0 ? (
                <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                  No monthly report records found. Try adjusting your filters.
                </div>
              ) : (
                <>
                  <table className="w-full min-w-full">
                    <thead className="bg-gray-50 dark:bg-gray-900">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">S.No.</th>
                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Client Number</th>
                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Client Name</th>
                        <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Department</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                      {monthlyRecords.map((record, index) => (
                        <tr key={record._id || index} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">{(monthlyCurrentPage - 1) * monthlyPageSize + index + 1}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">{record.staffNumber || '-'}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">{record.staffName || '-'}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">{record.departmentName || '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="p-4 border-t border-gray-200 dark:border-gray-700">
                    <Pagination
                      currentPage={monthlyCurrentPage}
                      totalPages={Math.ceil(monthlyTotal / monthlyPageSize)}
                      onPageChange={setMonthlyCurrentPage}
                      pageSize={monthlyPageSize}
                      total={monthlyTotal}
                    />
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
