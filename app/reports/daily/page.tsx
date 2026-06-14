'use client';

import { useState, useCallback, useEffect } from 'react';
import { getAttendanceRecords, type AttendanceRecord } from '@/lib/api/attendance';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { getPermissions } from '@/lib/permissions';
import {
    getTodayISOInTimezone,
    parseArriveTimeInTimezone,
    formatFullDateTimeInTimezone,
    formatFilenameTimestamp,
    formatDateInTimezone,
} from '@/lib/utils/timezone';
import { getShelterLogo } from '@/lib/api/logos';
import { setupPDFHeader, addPDFFooter, drawPDFReportMeta, renderPDFReportTable, PDF_THEME } from '@/lib/utils/pdfHelpers';
import { getShelters } from '@/lib/api/shelters';
import jsPDF from 'jspdf';
import toast from 'react-hot-toast';
import { FileDown, ChevronDown, ChevronUp, CalendarDays } from 'lucide-react';

// ─── Types ───────────────────────────────────────────────────────────────────

type SectionKey = 'attendance' | 'meals' | 'curfew';

interface SectionState {
    records: AttendanceRecord[];
    loading: boolean;
    error: string | null;
    total: number;
    expanded: boolean;
}

const SECTION_LABELS: Record<SectionKey, string> = {
    attendance: 'Attendance',
    meals: 'Meals',
    curfew: 'Curfew Violations',
};

const SECTION_COLORS: Record<SectionKey, string> = {
    attendance: 'blue',
    meals: 'green',
    curfew: 'red',
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Convert YYYY-MM-DD (ISO input) to MM-DD-YYYY (API format) */
function isoToApiDate(iso: string): string {
    if (!iso) return '';
    const [y, m, d] = iso.split('-');
    return `${m}-${d}-${y}`;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function DailyReportPage() {
    const { user } = useAuth();
    const permissions = getPermissions(user);
    const timezone = useTimezone();

    // Single shared date — defaults to today in profile timezone
    const [selectedDate, setSelectedDate] = useState<string>(getTodayISOInTimezone(timezone));

    // Section state
    const [sections, setSections] = useState<Record<SectionKey, SectionState>>({
        attendance: { records: [], loading: false, error: null, total: 0, expanded: true },
        meals:      { records: [], loading: false, error: null, total: 0, expanded: true },
        curfew:     { records: [], loading: false, error: null, total: 0, expanded: true },
    });

    const [isFetching, setIsFetching] = useState(false);
    const [isExportingPDF, setIsExportingPDF] = useState(false);
    const [hasFetched, setHasFetched] = useState(false);

    // Shelter select (admin only)
    const [selectedShelterId, setSelectedShelterId] = useState<string>(user?.shelterId || '');
    const [shelterList, setShelterList] = useState<Array<{ _id: string; name: string }>>([]);
    const [shelterListLoaded, setShelterListLoaded] = useState(false);

    // Staff/shelter/company scope by their own facility — keep the selection aligned with the
    // header dropdown (which only updates the auth user, so the JWT token is unchanged).
    useEffect(() => {
        if (user?.role !== 'admin') {
            setSelectedShelterId(user?.shelterId || '');
        }
    }, [user?.role, user?.shelterId]);

    // Fetch shelter list once for admin
    const loadShelterList = useCallback(async () => {
        if (shelterListLoaded || user?.role !== 'admin') return;
        try {
            const res = await getShelters({ noPagination: true, requireCredentials: true });
            const raw = res.data?.data as any;
            const list = raw && typeof raw === 'object' && 'data' in raw ? raw.data : Array.isArray(raw) ? raw : [];
            setShelterList(list);
            setShelterListLoaded(true);
        } catch { /* non-fatal */ }
    }, [shelterListLoaded, user?.role]);

    // Fetch single section
    const fetchSection = async (key: SectionKey, date: string, shelterId: string): Promise<void> => {
        const apiDate = isoToApiDate(date);
        const baseParams: any = {
            startdate: apiDate,
            enddate: apiDate,
            pageNum: 1,
            limit: 1000,
            shelterId: shelterId || undefined,
        };

        let params: any;
        if (key === 'attendance') {
            params = { ...baseParams, atten: true };
        } else if (key === 'meals') {
            params = { ...baseParams, meals: true };
        } else {
            // curfew: machineFor filter
            params = { ...baseParams, machineFor: 'curfew' };
        }

        setSections((prev) => ({ ...prev, [key]: { ...prev[key], loading: true, error: null } }));
        try {
            const res = await getAttendanceRecords(params);
            if (res.error) {
                setSections((prev) => ({ ...prev, [key]: { ...prev[key], loading: false, error: res.error! } }));
            } else {
                const rows: AttendanceRecord[] = res.data?.data?.rows || [];
                const total = res.data?.data?.total || rows.length;
                setSections((prev) => ({ ...prev, [key]: { ...prev[key], loading: false, records: rows, total, error: null } }));
            }
        } catch (err: any) {
            setSections((prev) => ({ ...prev, [key]: { ...prev[key], loading: false, error: err.message || 'Failed to load' } }));
        }
    };

    // Fetch all three sections in parallel
    const handleGenerate = async () => {
        if (!selectedDate) { toast.error('Please select a date'); return; }
        if (user?.role === 'admin' && !selectedShelterId) { toast.error('Please select a facility'); return; }
        setIsFetching(true);
        setHasFetched(false);
        setSections((prev) => ({
            attendance: { ...prev.attendance, records: [], total: 0, error: null },
            meals:      { ...prev.meals,      records: [], total: 0, error: null },
            curfew:     { ...prev.curfew,     records: [], total: 0, error: null },
        }));
        await Promise.all([
            fetchSection('attendance', selectedDate, selectedShelterId),
            fetchSection('meals',      selectedDate, selectedShelterId),
            fetchSection('curfew',     selectedDate, selectedShelterId),
        ]);
        setIsFetching(false);
        setHasFetched(true);
    };

    const toggleSection = (key: SectionKey) =>
        setSections((prev) => ({ ...prev, [key]: { ...prev[key], expanded: !prev[key].expanded } }));

    // ── PDF Export ────────────────────────────────────────────────────────────

    const handleExportPDF = async () => {
        if (!hasFetched) { toast.error('Generate the report first'); return; }
        setIsExportingPDF(true);
        toast.loading('Generating PDF…', { id: 'daily-pdf' });
        try {
            const doc = new jsPDF('portrait', 'mm', 'a4');
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();

            let customLeftLogo: string | null = null;
            if (user?.role === 'shelter') {
                try {
                    const logoRes = await getShelterLogo(user?.shelterId);
                    customLeftLogo = logoRes.data?.organisationLogo || null;
                } catch { /* non-fatal */ }
            }

            const displayDate = formatDateInTimezone(selectedDate, timezone);
            const { yPos: headerYPos, currentShelter } = await setupPDFHeader({
                doc,
                user,
                reportTitle: `Daily Report — ${displayDate}`,
                pageWidth,
                pageHeight,
                headerY: 30,
                customLeftLogo,
                selectedShelterId: selectedShelterId || undefined,
            });

            const orgName = user?.role === 'admin'
                ? 'Ezattain'
                : (currentShelter?.name || 'Ezattain');

            const totalRecords = sections.attendance.records.length + sections.meals.records.length + sections.curfew.records.length;

            let yPos = drawPDFReportMeta({
                doc,
                startY: headerYPos,
                pageWidth,
                reportType: `Daily Report — ${displayDate}`,
                totalRecords,
                generatedAt: formatFullDateTimeInTimezone(new Date(), timezone),
                generatedBy: user?.name || 'Admin',
                extraFields: [{ label: 'Date', value: displayDate }],
            });

            const addSection = (key: SectionKey, startY: number): number => {
                const recs = sections[key].records;

                doc.setFillColor(...PDF_THEME.primary);
                doc.rect(10, startY, pageWidth - 20, 7, 'F');
                doc.setFontSize(9); doc.setFont('helvetica', 'bold'); doc.setTextColor(255, 255, 255);
                doc.text(`${SECTION_LABELS[key]}  (${recs.length} record${recs.length !== 1 ? 's' : ''})`, 13, startY + 5);
                doc.setTextColor(0, 0, 0);
                startY += 9;

                if (recs.length === 0) {
                    doc.setFontSize(8); doc.setFont('helvetica', 'italic');
                    doc.text('No records found for this date.', 13, startY + 4);
                    return startY + 10;
                }

                const tableHeaders = key === 'meals'
                    ? ['#', 'Client Name', 'Client No.', 'Room', 'Bed', 'Date', 'Time', 'Meal Type']
                    : ['#', 'Client Name', 'Client No.', 'Room', 'Bed', 'Date', 'Time', 'Type'];

                const tableBody = recs.map((r, i) => {
                    const dt = parseArriveTimeInTimezone(r.arriveTimeStr, r.arriveTime, timezone);
                    const mType = key === 'meals'
                        ? (r.remark || r.machineType || '-')
                        : (r.machineType || r.machineFor || '-');
                    return [
                        i + 1,
                        r.staffName || '-',
                        r.staffNumber || '-',
                        r.assignedRoomNumber || '-',
                        r.assignedBedNumber || '-',
                        dt.date,
                        dt.time,
                        mType,
                    ];
                });

                renderPDFReportTable({
                    doc,
                    startY,
                    pageWidth,
                    headers: tableHeaders,
                    body: tableBody,
                    rawColWidths: [8, 28, 22, 18, 18, 22, 18, 28],
                    centerColumns: [0],
                });

                return (doc as any).lastAutoTable.finalY + 8;
            };

            yPos = addSection('attendance', yPos);
            if (yPos > 240) { doc.addPage(); yPos = 15; }
            yPos = addSection('meals', yPos);
            if (yPos > 240) { doc.addPage(); yPos = 15; }
            addSection('curfew', yPos);

            addPDFFooter(doc, { organizationName: orgName, reportType: 'Daily Report', format: 'column' });

            doc.save(`daily-report-${formatFilenameTimestamp(new Date(), timezone)}.pdf`);
            toast.success('PDF exported successfully!', { id: 'daily-pdf' });
        } catch (err) {
            console.error(err);
            toast.error('Failed to export PDF', { id: 'daily-pdf' });
        } finally {
            setIsExportingPDF(false);
        }
    };

    // ── Guard ─────────────────────────────────────────────────────────────────

    if (!permissions.canViewAttendance && !permissions.canViewMealsReport && !permissions.canViewAttendanceReport) {
        return (
            <div className="text-center py-12">
                <p className="text-gray-600 dark:text-gray-400">You don&apos;t have permission to access this page.</p>
            </div>
        );
    }

    // ── Render ────────────────────────────────────────────────────────────────

    return (
        <div>
            {/* Page header */}
            <div className="mb-6">
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-1">Daily Report</h1>
                <p className="text-gray-600 dark:text-gray-400">Attendance, Meals and Curfew Violations for a single day</p>
            </div>

            {/* Controls card */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-5 mb-6">
                <div className="flex flex-wrap items-end gap-4">

                    {/* Date picker */}
                    <div className="flex-1 min-w-[180px] max-w-xs">
                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1 uppercase tracking-wide">
                            Date
                        </label>
                        <div className="relative">
                            <CalendarDays className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                            <input
                                type="date"
                                value={selectedDate}
                                max={getTodayISOInTimezone(timezone)}
                                onChange={(e) => setSelectedDate(e.target.value)}
                                className="pl-9 pr-3 py-2 w-full border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                            />
                        </div>
                    </div>

                    {/* Facility selector (admin only) */}
                    {user?.role === 'admin' && (
                        <div className="flex-1 min-w-[200px] max-w-xs">
                            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1 uppercase tracking-wide">
                                Facility
                            </label>
                            <select
                                value={selectedShelterId}
                                onFocus={loadShelterList}
                                onChange={(e) => setSelectedShelterId(e.target.value)}
                                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none text-sm cursor-pointer"
                            >
                                <option value="">Select facility…</option>
                                {shelterList.map((s) => (
                                    <option key={s._id} value={s._id}>{s.name}</option>
                                ))}
                            </select>
                        </div>
                    )}

                    {/* Generate button */}
                    <button
                        onClick={handleGenerate}
                        disabled={isFetching || !selectedDate || !selectedShelterId}
                        className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-md transition-colors text-sm cursor-pointer"
                        title={!selectedShelterId ? 'Please select a facility first' : ''}
                    >
                        {isFetching ? 'Loading…' : 'Generate Report'}
                    </button>

                    {/* Generate Report */}
                    {hasFetched && (
                        <button
                            onClick={handleExportPDF}
                            disabled={isExportingPDF || !selectedShelterId}
                            className="inline-flex items-center gap-2 px-5 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium rounded-md transition-colors text-sm cursor-pointer"
                            title={!selectedShelterId ? 'Please select a facility first' : ''}
                        >
                            <FileDown className="w-4 h-4" />
                            {isExportingPDF ? 'Generating…' : 'Generate Report'}
                        </button>
                    )}
                </div>
            </div>

            {/* Summary badges — shown once fetched */}
            {hasFetched && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                    {(Object.keys(sections) as SectionKey[]).map((key) => {
                        const s = sections[key];
                        const colorMap = {
                            attendance: 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300',
                            meals:      'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800 text-green-700 dark:text-green-300',
                            curfew:     'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300',
                        };
                        return (
                            <div key={key} className={`rounded-lg border p-4 ${colorMap[key]}`}>
                                <p className="text-xs font-semibold uppercase tracking-wide opacity-70 mb-1">{SECTION_LABELS[key]}</p>
                                <p className="text-3xl font-bold">
                                    {s.loading ? '…' : s.total}
                                </p>
                                <p className="text-xs opacity-60 mt-0.5">records for {formatDateInTimezone(selectedDate, timezone)}</p>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Three collapsible sections */}
            {(Object.keys(sections) as SectionKey[]).map((key) => {
                const s = sections[key];
                const accent = SECTION_COLORS[key];
                const borderColor = accent === 'blue' ? 'border-blue-500' : accent === 'green' ? 'border-green-500' : 'border-red-500';
                const headingColor = accent === 'blue' ? 'text-blue-700 dark:text-blue-400' : accent === 'green' ? 'text-green-700 dark:text-green-400' : 'text-red-700 dark:text-red-400';

                return (
                    <div key={key} className={`mb-5 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 border-l-4 ${borderColor}`}>
                        {/* Section header — clickable to collapse */}
                        <button
                            type="button"
                            onClick={() => toggleSection(key)}
                            className="w-full flex items-center justify-between px-5 py-4 text-left"
                        >
                            <div className="flex items-center gap-3">
                                <span className={`text-base font-semibold ${headingColor}`}>{SECTION_LABELS[key]}</span>
                                {!s.loading && hasFetched && (
                                    <span className="text-xs bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 px-2 py-0.5 rounded-full font-medium">
                                        {s.total} record{s.total !== 1 ? 's' : ''}
                                    </span>
                                )}
                                {s.loading && (
                                    <svg className="animate-spin h-4 w-4 text-gray-400" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                                    </svg>
                                )}
                            </div>
                            {s.expanded ? <ChevronUp className="w-5 h-5 text-gray-400" /> : <ChevronDown className="w-5 h-5 text-gray-400" />}
                        </button>

                        {/* Section body */}
                        {s.expanded && (
                            <div className="border-t border-gray-200 dark:border-gray-700">
                                {/* Error */}
                                {s.error && (
                                    <div className="px-5 py-3 text-sm text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-900/10">
                                        {s.error}
                                    </div>
                                )}

                                {/* Loading skeleton */}
                                {s.loading && (
                                    <div className="px-5 py-8 text-center text-gray-500 dark:text-gray-400 text-sm">
                                        <svg className="animate-spin h-6 w-6 mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                                        </svg>
                                        Loading {SECTION_LABELS[key]}…
                                    </div>
                                )}

                                {/* Empty state */}
                                {!s.loading && !s.error && hasFetched && s.records.length === 0 && (
                                    <div className="px-5 py-8 text-center text-gray-500 dark:text-gray-400 text-sm">
                                        No {SECTION_LABELS[key].toLowerCase()} records found for {formatDateInTimezone(selectedDate, timezone)}.
                                    </div>
                                )}

                                {/* Not yet fetched */}
                                {!s.loading && !s.error && !hasFetched && (
                                    <div className="px-5 py-8 text-center text-gray-400 dark:text-gray-500 text-sm italic">
                                        Select a date and click &ldquo;Generate Report&rdquo;.
                                    </div>
                                )}

                                {/* Table */}
                                {!s.loading && !s.error && s.records.length > 0 && (
                                    <div className="overflow-x-auto">
                                        <table className="w-full min-w-full text-sm">
                                            <thead className="bg-gray-50 dark:bg-gray-900">
                                                <tr>
                                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide w-10">#</th>
                                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Client Name</th>
                                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Client No.</th>
                                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Room</th>
                                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Bed</th>
                                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Date</th>
                                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">Time</th>
                                                    <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                                                        {key === 'meals' ? 'Meal Type' : 'Type'}
                                                    </th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                                                {s.records.map((record, idx) => {
                                                    const dt = parseArriveTimeInTimezone(record.arriveTimeStr, record.arriveTime, timezone);
                                                    const typeLabel = key === 'meals'
                                                        ? (record.remark || record.machineType || '-')
                                                        : (record.machineType || record.machineFor || '-');
                                                    return (
                                                        <tr key={`${key}-${record.id ?? idx}`} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                                                            <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{idx + 1}</td>
                                                            <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{record.staffName || '-'}</td>
                                                            <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{record.staffNumber || '-'}</td>
                                                            <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{record.assignedRoomNumber || '-'}</td>
                                                            <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{record.assignedBedNumber || '-'}</td>
                                                            <td className="px-4 py-3 text-gray-600 dark:text-gray-300 whitespace-nowrap">{dt.date}</td>
                                                            <td className="px-4 py-3 text-gray-600 dark:text-gray-300 whitespace-nowrap">{dt.time}</td>
                                                            <td className="px-4 py-3 text-gray-600 dark:text-gray-300 capitalize">{typeLabel}</td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                        {s.total > s.records.length && (
                                            <p className="px-5 py-2 text-xs text-gray-500 dark:text-gray-400 border-t border-gray-200 dark:border-gray-700">
                                                Showing {s.records.length} of {s.total} records. Generate Report to see all.
                                            </p>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
