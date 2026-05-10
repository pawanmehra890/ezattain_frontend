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
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { formatFullDateTimeInTimezone, formatFilenameTimestamp } from '@/lib/utils/timezone';
import { getPermissions } from '@/lib/permissions';
import { setupPDFHeader, addPDFFooter } from '@/lib/utils/pdfHelpers';
import { getShelterLogo } from '@/lib/api/logos';
import Link from 'next/link';
import Pagination from '@/components/Pagination';
import toast from 'react-hot-toast';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { FileText, RefreshCw, Filter, X, ChevronDown, ChevronUp } from 'lucide-react';

type TabType = 'daily' | 'monthly';

export default function AttendanceReportPage() {
  const { user } = useAuth();
  const timezone = useTimezone();
  const permissions = getPermissions(user);
  const [activeTab, setActiveTab] = useState<TabType>('daily');
  const [showFilters, setShowFilters] = useState(false);

  // ── Daily States ────────────────────────────────────────────────────────────
  const [dailyRecords, setDailyRecords] = useState<DailyReportRecord[]>([]);
  const [dailyLoading, setDailyLoading] = useState(false);
  const [dailyError, setDailyError] = useState<string | null>(null);
  const [dailyTotal, setDailyTotal] = useState(0);
  const [dailyCurrentPage, setDailyCurrentPage] = useState(1);
  const [dailyPageSize] = useState(15);
  const [dailySyncing, setDailySyncing] = useState(false);
  const [isGeneratingDaily, setIsGeneratingDaily] = useState(false);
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

  // ── Monthly States ──────────────────────────────────────────────────────────
  const [monthlyRecords, setMonthlyRecords] = useState<MonthlyReportRecord[]>([]);
  const [monthlyLoading, setMonthlyLoading] = useState(false);
  const [monthlyError, setMonthlyError] = useState<string | null>(null);
  const [monthlyTotal, setMonthlyTotal] = useState(0);
  const [monthlyCurrentPage, setMonthlyCurrentPage] = useState(1);
  const [monthlyPageSize] = useState(15);
  const [monthlySyncing, setMonthlySyncing] = useState(false);
  const [isGeneratingMonthly, setIsGeneratingMonthly] = useState(false);
  const [monthlyFilters, setMonthlyFilters] = useState<GetMonthlyReportParams>({
    month: new Date().toISOString().slice(0, 7),
    search: '',
    pageNum: 1,
    limit: 15,
    departmentIds: [],
  });

  // ── Departments ─────────────────────────────────────────────────────────────
  const [departments, setDepartments] = useState<Array<{ id: number; name: string }>>([]);

  useEffect(() => { fetchDepartments(user?.shelterId || undefined); }, []);
  useEffect(() => { activeTab === 'daily' ? fetchDailyReport() : fetchMonthlyReport(); }, [activeTab]);
  useEffect(() => { if (activeTab === 'daily') fetchDailyReport(); }, [dailyCurrentPage]);
  useEffect(() => { if (activeTab === 'monthly') fetchMonthlyReport(); }, [monthlyCurrentPage]);

  const fetchDepartments = async (shelterId?: string) => {
    try {
      const response = await getDepartments(shelterId ? { shelterId } : {});
      if (response.data && Array.isArray(response.data)) {
        const flatten = (depts: any[]): any[] => {
          const result: any[] = [];
          depts.forEach((d) => {
            result.push({ id: d.id, name: d.name });
            if (d.children?.length) result.push(...flatten(d.children));
          });
          return result;
        };
        setDepartments(flatten(response.data));
      }
    } catch (err) { console.error('Failed to fetch departments:', err); }
  };

  const fetchDailyReport = async () => {
    setDailyLoading(true); setDailyError(null);
    try {
      const response = await getDailyReport({ ...dailyFilters, pageNum: dailyCurrentPage, limit: dailyPageSize });
      if (response.error) { setDailyError(response.error); setDailyRecords([]); setDailyTotal(0); }
      else if (response.data) { setDailyRecords(response.data.data?.rows || []); setDailyTotal(response.data.data?.total || 0); }
    } catch (err) {
      setDailyError(err instanceof Error ? err.message : 'Failed to fetch daily report');
      setDailyRecords([]); setDailyTotal(0);
    } finally { setDailyLoading(false); }
  };

  const fetchMonthlyReport = async () => {
    setMonthlyLoading(true); setMonthlyError(null);
    try {
      const response = await getMonthlyReport({ ...monthlyFilters, pageNum: monthlyCurrentPage, limit: monthlyPageSize });
      if (response.error) { setMonthlyError(response.error); setMonthlyRecords([]); setMonthlyTotal(0); }
      else if (response.data) { setMonthlyRecords(response.data.data?.rows || []); setMonthlyTotal(response.data.data?.total || 0); }
    } catch (err) {
      setMonthlyError(err instanceof Error ? err.message : 'Failed to fetch monthly report');
      setMonthlyRecords([]); setMonthlyTotal(0);
    } finally { setMonthlyLoading(false); }
  };

  const handleDailyFilterChange = (key: keyof GetDailyReportParams, value: any) => {
    setDailyFilters(prev => ({ ...prev, [key]: value === '' ? undefined : value }));
  };
  const handleMonthlyFilterChange = (key: keyof GetMonthlyReportParams, value: any) => {
    setMonthlyFilters(prev => ({ ...prev, [key]: value === '' ? undefined : value }));
  };

  const handleApplyDailyFilters = () => { setDailyCurrentPage(1); fetchDailyReport(); };
  const handleApplyMonthlyFilters = () => { setMonthlyCurrentPage(1); fetchMonthlyReport(); };

  const handleResetDailyFilters = () => {
    setDailyFilters({
      startdate: new Date(new Date().setDate(new Date().getDate() - 7)).toISOString().split('T')[0],
      enddate: new Date().toISOString().split('T')[0],
      search: '', pageNum: 1, limit: 15, departmentIds: [],
      late: undefined, lv: undefined, absent: undefined, overtime: undefined, leave: undefined,
    });
    setDailyCurrentPage(1);
  };
  const handleResetMonthlyFilters = () => {
    setMonthlyFilters({ month: new Date().toISOString().slice(0, 7), search: '', pageNum: 1, limit: 15, departmentIds: [] });
    setMonthlyCurrentPage(1);
  };

  const handleDeptToggle = (deptId: number, isDaily: boolean) => {
    if (isDaily) {
      const ids = dailyFilters.departmentIds || [];
      handleDailyFilterChange('departmentIds', ids.includes(deptId) ? ids.filter(i => i !== deptId) : [...ids, deptId]);
    } else {
      const ids = monthlyFilters.departmentIds || [];
      handleMonthlyFilterChange('departmentIds', ids.includes(deptId) ? ids.filter(i => i !== deptId) : [...ids, deptId]);
    }
  };

  const handleFlagToggle = (key: 'late' | 'lv' | 'absent' | 'overtime' | 'leave', current: 0 | 1 | undefined) => {
    handleDailyFilterChange(key, current === 1 ? undefined : 1);
  };

  const handleSyncDayReports = async () => {
    setDailySyncing(true); setDailyError(null);
    try {
      const r = await syncDayReports();
      if (r.error) { toast.error(r.error); setDailyError(r.error); }
      else { toast.success('Day reports synced!'); await fetchDailyReport(); }
    } catch (err: any) { toast.error(err?.message || 'Failed to sync'); setDailyError(err?.message); }
    finally { setDailySyncing(false); }
  };

  const handleSyncMonthReports = async () => {
    setMonthlySyncing(true); setMonthlyError(null);
    try {
      const r = await syncMonthReports();
      if (r.error) { toast.error(r.error); setMonthlyError(r.error); }
      else { toast.success('Month reports synced!'); await fetchMonthlyReport(); }
    } catch (err: any) { setMonthlyError(err?.message || 'Failed to sync'); }
    finally { setMonthlySyncing(false); }
  };

  // ── PDF helpers ─────────────────────────────────────────────────────────────
  const getPDFHeader = async (doc: jsPDF, title: string) => {
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    let customLeftLogo: string | null = null;
    if (user?.role === 'shelter') {
      try {
        const r = await getShelterLogo(user?.shelterId);
        customLeftLogo = r.data?.organisationLogo || null;
      } catch { /* non-fatal */ }
    }
    const { yPos, currentShelter } = await setupPDFHeader({
      doc, user, reportTitle: title, pageWidth, pageHeight, headerY: 18, customLeftLogo,
    });
    const orgName = user?.role === 'admin' ? 'Ezattain' : (currentShelter?.name || 'Ezattain');
    return { yPos, pageWidth, orgName };
  };

  const handleGenerateDaily = async () => {
    if (!dailyRecords.length) { toast.error('No records to export'); return; }
    setIsGeneratingDaily(true);
    toast.loading('Generating PDF…', { id: 'daily-report-pdf' });
    try {
      // Fetch all records (no pagination) for PDF
      const allRes = await getDailyReport({ ...dailyFilters, pageNum: 1, limit: 2000 });
      const allRows: DailyReportRecord[] = allRes.data?.data?.rows || dailyRecords;

      const doc = new jsPDF('landscape', 'mm', 'a4');
      const { yPos: headerY, pageWidth, orgName } = await getPDFHeader(doc, 'Daily Attendance Report');
      let yPos = headerY;

      const genText = `Generated: ${formatFullDateTimeInTimezone(new Date(), timezone)}`;
      doc.setFontSize(9); doc.setFont('helvetica', 'normal');
      doc.text(genText, pageWidth - 20, yPos, { align: 'right' });
      yPos += 5;
      doc.text(`Generated by: ${user?.name || 'Admin'}`, pageWidth - 20, yPos, { align: 'right' });
      doc.text(`Period: ${dailyFilters.startdate} to ${dailyFilters.enddate}`, 14, yPos);
      yPos += 8;

      autoTable(doc, {
        startY: yPos,
        head: [['#', 'Date', 'Client Name', 'Client No.', 'Department', 'Shift', 'Work Hrs', 'On Time', 'Late (min)', 'Absent', 'OT Hrs', 'Leave', 'LV (min)']],
        body: allRows.map((r, i) => [
          i + 1,
          r.dateStr || r.date || r.day || '-',
          r.staffName || '-',
          r.staffNumber || '-',
          r.departmentName || '-',
          r.shiftName || '-',
          r.totalWorkHour != null ? r.totalWorkHour.toFixed(1) : '-',
          r.totalOnTime != null ? r.totalOnTime : '-',
          r.totalLateMinute != null ? r.totalLateMinute : '0',
          r.totalAbsent != null ? r.totalAbsent : '0',
          r.totalOvertimeHour != null ? r.totalOvertimeHour.toFixed(1) : '0',
          r.totalLeave != null ? r.totalLeave : '0',
          r.totalLvMinute != null ? r.totalLvMinute : '0',
        ]),
        theme: 'grid',
        margin: { left: 14, right: 14 },
        headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255], fontSize: 7, fontStyle: 'bold', cellPadding: 2 },
        bodyStyles: { fontSize: 7, textColor: [55, 65, 81], cellPadding: 2 },
        alternateRowStyles: { fillColor: [249, 250, 251] },
        styles: { lineColor: [229, 231, 235], lineWidth: 0.3, overflow: 'linebreak' },
        columnStyles: { 0: { cellWidth: 8, halign: 'center' } },
      });

      addPDFFooter(doc, { organizationName: orgName, reportType: 'Daily Attendance Report' });
      doc.save(`daily-attendance-report-${formatFilenameTimestamp(new Date(), timezone)}.pdf`);
      toast.success('PDF exported!', { id: 'daily-report-pdf' });
    } catch (err) {
      console.error(err);
      toast.error('Failed to generate PDF', { id: 'daily-report-pdf' });
    } finally { setIsGeneratingDaily(false); }
  };

  const handleGenerateMonthly = async () => {
    if (!monthlyRecords.length) { toast.error('No records to export'); return; }
    setIsGeneratingMonthly(true);
    toast.loading('Generating PDF…', { id: 'monthly-report-pdf' });
    try {
      const allRes = await getMonthlyReport({ ...monthlyFilters, pageNum: 1, limit: 2000 });
      const allRows: MonthlyReportRecord[] = allRes.data?.data?.rows || monthlyRecords;

      const doc = new jsPDF('landscape', 'mm', 'a4');
      const { yPos: headerY, pageWidth, orgName } = await getPDFHeader(doc, 'Monthly Attendance Report');
      let yPos = headerY;

      const genText = `Generated: ${formatFullDateTimeInTimezone(new Date(), timezone)}`;
      doc.setFontSize(9); doc.setFont('helvetica', 'normal');
      doc.text(genText, pageWidth - 20, yPos, { align: 'right' });
      yPos += 5;
      doc.text(`Generated by: ${user?.name || 'Admin'}`, pageWidth - 20, yPos, { align: 'right' });
      doc.text(`Month: ${monthlyFilters.month}`, 14, yPos);
      yPos += 8;

      autoTable(doc, {
        startY: yPos,
        head: [['#', 'Client Name', 'Client No.', 'Department', 'Work Hrs', 'On Time', 'Late (min)', 'Absent', 'OT Hrs', 'Leave Hrs', 'Holiday', 'Vacation']],
        body: allRows.map((r, i) => [
          i + 1,
          r.staffName || '-',
          r.staffNumber || '-',
          r.departmentName || '-',
          r.totalWorkHour != null ? r.totalWorkHour.toFixed(1) : '-',
          r.totalOnTime != null ? r.totalOnTime : '-',
          r.totalLateMinute != null ? r.totalLateMinute : '0',
          r.totalAbsent != null ? r.totalAbsent : '0',
          r.totalOvertimeHour != null ? r.totalOvertimeHour.toFixed(1) : '0',
          r.totalLeaveHour != null ? r.totalLeaveHour.toFixed(1) : '0',
          r.totalHoliday != null ? r.totalHoliday : '0',
          r.totalVacation != null ? r.totalVacation : '0',
        ]),
        theme: 'grid',
        margin: { left: 14, right: 14 },
        headStyles: { fillColor: [79, 70, 229], textColor: [255, 255, 255], fontSize: 7, fontStyle: 'bold', cellPadding: 2 },
        bodyStyles: { fontSize: 7, textColor: [55, 65, 81], cellPadding: 2 },
        alternateRowStyles: { fillColor: [249, 250, 251] },
        styles: { lineColor: [229, 231, 235], lineWidth: 0.3, overflow: 'linebreak' },
        columnStyles: { 0: { cellWidth: 8, halign: 'center' } },
      });

      addPDFFooter(doc, { organizationName: orgName, reportType: 'Monthly Attendance Report' });
      doc.save(`monthly-attendance-report-${formatFilenameTimestamp(new Date(), timezone)}.pdf`);
      toast.success('PDF exported!', { id: 'monthly-report-pdf' });
    } catch (err) {
      console.error(err);
      toast.error('Failed to generate PDF', { id: 'monthly-report-pdf' });
    } finally { setIsGeneratingMonthly(false); }
  };

  if (!permissions.canViewAttendanceReport) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-600 dark:text-gray-400">You don&apos;t have permission to access this page.</p>
      </div>
    );
  }

  const flagFilters: { key: 'late' | 'lv' | 'absent' | 'overtime' | 'leave'; label: string }[] = [
    { key: 'late', label: 'Late' },
    { key: 'lv', label: 'Early Leave' },
    { key: 'absent', label: 'Absent' },
    { key: 'overtime', label: 'Overtime' },
    { key: 'leave', label: 'On Leave' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Attendance Reports</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Daily and monthly attendance analytics</p>
        </div>
        <Link
          href="/attendance"
          className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors text-sm"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Attendance
        </Link>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="flex space-x-8">
          {(['daily', 'monthly'] as TabType[]).map(tab => (
            <button
              key={tab}
              onClick={() => { setActiveTab(tab); setShowFilters(false); }}
              className={`py-3 px-1 border-b-2 font-medium text-sm capitalize transition-colors ${activeTab === tab
                ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300'}`}
            >
              {tab} Report
            </button>
          ))}
        </nav>
      </div>

      {/* ── Daily Tab ──────────────────────────────────────────────────────────── */}
      {activeTab === 'daily' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowFilters(f => !f)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${showFilters ? 'bg-blue-50 border-blue-300 text-blue-700 dark:bg-blue-900/30 dark:border-blue-600 dark:text-blue-400' : 'bg-white border-gray-300 text-gray-700 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-300'}`}
              >
                <Filter className="w-4 h-4" />
                Filters
                {showFilters ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
              <span className="text-sm text-gray-500 dark:text-gray-400">{dailyTotal} records</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleSyncDayReports}
                disabled={dailySyncing || dailyLoading}
                className="flex items-center gap-2 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${dailySyncing ? 'animate-spin' : ''}`} />
                {dailySyncing ? 'Syncing…' : 'Sync'}
              </button>
              <button
                onClick={handleGenerateDaily}
                disabled={isGeneratingDaily || !dailyRecords.length}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors"
              >
                {isGeneratingDaily
                  ? <div className="w-4 h-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  : <FileText className="w-4 h-4" />}
                {isGeneratingDaily ? 'Generating…' : 'Generate Report'}
              </button>
            </div>
          </div>

          {/* Filter Panel */}
          {showFilters && (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Date range */}
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">From</label>
                  <input
                    type="date"
                    value={dailyFilters.startdate}
                    onChange={e => handleDailyFilterChange('startdate', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">To</label>
                  <input
                    type="date"
                    value={dailyFilters.enddate}
                    onChange={e => handleDailyFilterChange('enddate', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                {/* Search */}
                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">Search</label>
                  <input
                    type="text"
                    placeholder="Client name or number…"
                    value={dailyFilters.search || ''}
                    onChange={e => handleDailyFilterChange('search', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>

              {/* Flag filters */}
              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">Show only records with</label>
                <div className="flex flex-wrap gap-2">
                  {flagFilters.map(({ key, label }) => (
                    <button
                      key={key}
                      onClick={() => handleFlagToggle(key, (dailyFilters as any)[key])}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${(dailyFilters as any)[key] === 1
                        ? 'bg-blue-600 border-blue-600 text-white'
                        : 'bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:border-blue-400'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Departments */}
              {departments.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">Departments</label>
                  <div className="flex flex-wrap gap-2">
                    {departments.map(d => (
                      <button
                        key={d.id}
                        onClick={() => handleDeptToggle(d.id, true)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${(dailyFilters.departmentIds || []).includes(d.id)
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:border-indigo-400'}`}
                      >
                        {d.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button onClick={handleApplyDailyFilters} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium transition-colors">
                  Apply Filters
                </button>
                <button onClick={handleResetDailyFilters} className="flex items-center gap-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                  <X className="w-3 h-3" /> Reset
                </button>
              </div>
            </div>
          )}

          {/* Error */}
          {dailyError && (
            <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-800 dark:text-red-200">{dailyError}</div>
          )}

          {/* Table */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
              {dailyLoading ? (
                <div className="flex items-center justify-center py-16">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
                </div>
              ) : dailyRecords.length === 0 ? (
                <div className="py-16 text-center text-gray-500 dark:text-gray-400 text-sm">No records found. Try adjusting filters or sync first.</div>
              ) : (
                <>
                  <table className="w-full min-w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-gray-900">
                      <tr>
                        {['#', 'Date', 'Client Name', 'Client No.', 'Department', 'Shift', 'Work Hrs', 'On Time', 'Late (min)', 'Absent', 'OT Hrs'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {dailyRecords.map((r, i) => (
                        <tr key={r._id || i} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                          <td className="px-4 py-3 text-gray-400 text-xs">{(dailyCurrentPage - 1) * dailyPageSize + i + 1}</td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-300 whitespace-nowrap">{r.dateStr || r.date || r.day || '-'}</td>
                          <td className="px-4 py-3 font-medium text-gray-900 dark:text-white whitespace-nowrap">{r.staffName || '-'}</td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{r.staffNumber || '-'}</td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-300 whitespace-nowrap">{r.departmentName || '-'}</td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{r.shiftName || '-'}</td>
                          <td className="px-4 py-3 text-gray-900 dark:text-white font-medium">{r.totalWorkHour != null ? r.totalWorkHour.toFixed(1) : '-'}</td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{r.totalOnTime ?? '-'}</td>
                          <td className="px-4 py-3">
                            {(r.totalLateMinute ?? 0) > 0
                              ? <span className="text-amber-600 dark:text-amber-400 font-medium">{r.totalLateMinute}</span>
                              : <span className="text-gray-400">0</span>}
                          </td>
                          <td className="px-4 py-3">
                            {(r.totalAbsent ?? 0) > 0
                              ? <span className="text-red-600 dark:text-red-400 font-medium">{r.totalAbsent}</span>
                              : <span className="text-gray-400">0</span>}
                          </td>
                          <td className="px-4 py-3">
                            {(r.totalOvertimeHour ?? 0) > 0
                              ? <span className="text-green-600 dark:text-green-400 font-medium">{r.totalOvertimeHour!.toFixed(1)}</span>
                              : <span className="text-gray-400">0</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="p-4 border-t border-gray-100 dark:border-gray-700">
                    <Pagination currentPage={dailyCurrentPage} totalPages={Math.ceil(dailyTotal / dailyPageSize)} onPageChange={setDailyCurrentPage} pageSize={dailyPageSize} total={dailyTotal} />
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Monthly Tab ─────────────────────────────────────────────────────────── */}
      {activeTab === 'monthly' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setShowFilters(f => !f)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${showFilters ? 'bg-blue-50 border-blue-300 text-blue-700 dark:bg-blue-900/30 dark:border-blue-600 dark:text-blue-400' : 'bg-white border-gray-300 text-gray-700 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-300'}`}
              >
                <Filter className="w-4 h-4" />
                Filters
                {showFilters ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
              <span className="text-sm text-gray-500 dark:text-gray-400">{monthlyTotal} records</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleSyncMonthReports}
                disabled={monthlySyncing || monthlyLoading}
                className="flex items-center gap-2 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-50 transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${monthlySyncing ? 'animate-spin' : ''}`} />
                {monthlySyncing ? 'Syncing…' : 'Sync'}
              </button>
              <button
                onClick={handleGenerateMonthly}
                disabled={isGeneratingMonthly || !monthlyRecords.length}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg text-sm font-medium transition-colors"
              >
                {isGeneratingMonthly
                  ? <div className="w-4 h-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  : <FileText className="w-4 h-4" />}
                {isGeneratingMonthly ? 'Generating…' : 'Generate Report'}
              </button>
            </div>
          </div>

          {/* Filter Panel */}
          {showFilters && (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">Month</label>
                  <input
                    type="month"
                    value={monthlyFilters.month}
                    onChange={e => handleMonthlyFilterChange('month', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-1">Search</label>
                  <input
                    type="text"
                    placeholder="Client name or number…"
                    value={monthlyFilters.search || ''}
                    onChange={e => handleMonthlyFilterChange('search', e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>
              </div>

              {departments.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide mb-2">Departments</label>
                  <div className="flex flex-wrap gap-2">
                    {departments.map(d => (
                      <button
                        key={d.id}
                        onClick={() => handleDeptToggle(d.id, false)}
                        className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${(monthlyFilters.departmentIds || []).includes(d.id)
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'bg-white dark:bg-gray-700 border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:border-indigo-400'}`}
                      >
                        {d.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <button onClick={handleApplyMonthlyFilters} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium transition-colors">
                  Apply Filters
                </button>
                <button onClick={handleResetMonthlyFilters} className="flex items-center gap-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                  <X className="w-3 h-3" /> Reset
                </button>
              </div>
            </div>
          )}

          {/* Error */}
          {monthlyError && (
            <div className="p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-sm text-red-800 dark:text-red-200">{monthlyError}</div>
          )}

          {/* Table */}
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
              {monthlyLoading ? (
                <div className="flex items-center justify-center py-16">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600" />
                </div>
              ) : monthlyRecords.length === 0 ? (
                <div className="py-16 text-center text-gray-500 dark:text-gray-400 text-sm">No records found. Try adjusting filters or sync first.</div>
              ) : (
                <>
                  <table className="w-full min-w-full text-sm">
                    <thead className="bg-gray-50 dark:bg-gray-900">
                      <tr>
                        {['#', 'Client Name', 'Client No.', 'Department', 'Work Hrs', 'On Time', 'Late (min)', 'Absent', 'OT Hrs', 'Leave Hrs', 'Holiday', 'Vacation'].map(h => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase whitespace-nowrap">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                      {monthlyRecords.map((r, i) => (
                        <tr key={r._id || i} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                          <td className="px-4 py-3 text-gray-400 text-xs">{(monthlyCurrentPage - 1) * monthlyPageSize + i + 1}</td>
                          <td className="px-4 py-3 font-medium text-gray-900 dark:text-white whitespace-nowrap">{r.staffName || '-'}</td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{r.staffNumber || '-'}</td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-300 whitespace-nowrap">{r.departmentName || '-'}</td>
                          <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{r.totalWorkHour != null ? r.totalWorkHour.toFixed(1) : '-'}</td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{r.totalOnTime ?? '-'}</td>
                          <td className="px-4 py-3">
                            {(r.totalLateMinute ?? 0) > 0
                              ? <span className="text-amber-600 dark:text-amber-400 font-medium">{r.totalLateMinute}</span>
                              : <span className="text-gray-400">0</span>}
                          </td>
                          <td className="px-4 py-3">
                            {(r.totalAbsent ?? 0) > 0
                              ? <span className="text-red-600 dark:text-red-400 font-medium">{r.totalAbsent}</span>
                              : <span className="text-gray-400">0</span>}
                          </td>
                          <td className="px-4 py-3">
                            {(r.totalOvertimeHour ?? 0) > 0
                              ? <span className="text-green-600 dark:text-green-400 font-medium">{r.totalOvertimeHour!.toFixed(1)}</span>
                              : <span className="text-gray-400">0</span>}
                          </td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{r.totalLeaveHour != null ? r.totalLeaveHour.toFixed(1) : '0'}</td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{r.totalHoliday ?? '0'}</td>
                          <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{r.totalVacation ?? '0'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="p-4 border-t border-gray-100 dark:border-gray-700">
                    <Pagination currentPage={monthlyCurrentPage} totalPages={Math.ceil(monthlyTotal / monthlyPageSize)} onPageChange={setMonthlyCurrentPage} pageSize={monthlyPageSize} total={monthlyTotal} />
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
