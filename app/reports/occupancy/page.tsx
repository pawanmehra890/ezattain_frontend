"use client";

import { Building2, BedDouble, Users, TrendingUp, AlertTriangle, FileText, BarChart3, ChevronDown, ChevronUp } from "lucide-react";
import { useState, useEffect } from "react";
import { getOccupancyReport, type OccupancyReportData, type ShelterBreakdown, type RoomBreakdown } from "@/lib/api/dashboard";
import { getShelters, type Shelter, type ShelterApiResponse } from "@/lib/api/shelters";
import { useAuth } from "@/contexts/AuthContext";
import { getPermissions } from "@/lib/permissions";
import toast from "react-hot-toast";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { addPDFFooter, setupPDFHeader } from "@/lib/utils/pdfHelpers";
import { getShelterLogo } from "@/lib/api/logos";
import { formatFilenameTimestamp, formatFullDateTimeInTimezone } from "@/lib/utils/timezone";
import { useTimezone } from "@/hooks/useTimezone";

// ── Donut Chart ────────────────────────────────────────────────────────────────
const DonutChart = ({ occupied, unoccupied, outOfOrder, total }: { occupied: number; unoccupied: number; outOfOrder: number; total: number }) => {
    if (total === 0) return (
        <div className="flex items-center justify-center w-48 h-48">
            <p className="text-sm text-gray-400">No data</p>
        </div>
    );

    const cx = 80, cy = 80, r = 60, strokeW = 22;
    const circumference = 2 * Math.PI * r;
    const segments = [
        { value: occupied, color: "#22c55e", label: "Occupied" },
        { value: outOfOrder, color: "#ef4444", label: "Out of Order" },
        { value: unoccupied, color: "#f59e0b", label: "Unoccupied" },
    ];

    let offset = 0;
    const arcs = segments.map((seg) => {
        const dash = (seg.value / total) * circumference;
        const gap = circumference - dash;
        const rotation = (offset / total) * 360 - 90;
        offset += seg.value;
        return { ...seg, dash, gap, rotation };
    });

    const rate = total > 0 ? Math.round((occupied / total) * 100) : 0;

    return (
        <svg viewBox="0 0 160 160" className="w-48 h-48">
            {/* Track */}
            <circle cx={cx} cy={cy} r={r} fill="none" stroke="currentColor" strokeWidth={strokeW} className="text-gray-100 dark:text-gray-700" />
            {arcs.map((arc, i) => arc.value > 0 && (
                <circle
                    key={i}
                    cx={cx} cy={cy} r={r}
                    fill="none"
                    stroke={arc.color}
                    strokeWidth={strokeW}
                    strokeDasharray={`${arc.dash} ${arc.gap}`}
                    transform={`rotate(${arc.rotation} ${cx} ${cy})`}
                    strokeLinecap="butt"
                />
            ))}
            <text x={cx} y={cy - 8} textAnchor="middle" className="fill-gray-900 dark:fill-white" fontSize="22" fontWeight="700" fontFamily="sans-serif">{rate}%</text>
            <text x={cx} y={cy + 10} textAnchor="middle" fill="#6b7280" fontSize="10" fontFamily="sans-serif">Occupancy</text>
            <text x={cx} y={cy + 22} textAnchor="middle" fill="#6b7280" fontSize="9" fontFamily="sans-serif">{occupied}/{total} beds</text>
        </svg>
    );
};

// ── Trend Bar Chart ────────────────────────────────────────────────────────────
const TrendChart = ({ trend }: { trend: { month: string; occupancyRate: number; checkedIn?: number }[] }) => {
    const max = Math.max(...trend.map(t => t.occupancyRate), 1);
    const chartH = 100;

    return (
        <svg viewBox={`0 0 ${trend.length * 40} ${chartH + 30}`} className="w-full h-40">
            {[0, 25, 50, 75, 100].map(line => (
                <line key={line} x1={0} x2={trend.length * 40} y1={chartH - (line / 100) * chartH} y2={chartH - (line / 100) * chartH}
                    stroke="currentColor" strokeWidth="0.5" className="text-gray-200 dark:text-gray-700" strokeDasharray="4 2" />
            ))}
            {trend.map((item, i) => {
                const barH = Math.max((item.occupancyRate / max) * chartH, 2);
                const x = i * 40 + 8;
                const color = item.occupancyRate >= 90 ? "#ef4444" : item.occupancyRate >= 75 ? "#f59e0b" : "#3b82f6";
                return (
                    <g key={i}>
                        <rect x={x} y={chartH - barH} width={24} height={barH} rx={4} fill={color} opacity={0.85} />
                        <text x={x + 12} y={chartH - barH - 4} textAnchor="middle" fill={color} fontSize="9" fontWeight="600" fontFamily="sans-serif">
                            {item.occupancyRate}%
                        </text>
                        <text x={x + 12} y={chartH + 14} textAnchor="middle" fill="#9ca3af" fontSize="9" fontFamily="sans-serif">{item.month}</text>
                    </g>
                );
            })}
        </svg>
    );
};

// ── Main Page ──────────────────────────────────────────────────────────────────
const OccupancyReport = () => {
    const { user } = useAuth();
    const permissions = getPermissions(user);
    const timezone = useTimezone();
    const [selectedPeriod, setSelectedPeriod] = useState("month");
    const [selectedShelterId, setSelectedShelterId] = useState<string>("");
    const [shelters, setShelters] = useState<Shelter[]>([]);
    const [data, setData] = useState<OccupancyReportData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isGenerating, setIsGenerating] = useState(false);
    const [expandedRooms, setExpandedRooms] = useState<Set<string>>(new Set());

    const isAdmin = user?.role === "admin";
    const isCompany = user?.role === "company";

    // Fetch shelters list for admin dropdown
    useEffect(() => {
        if (!isAdmin) return;
        getShelters({ limit: 200, requireCredentials: true }).then(res => {
            if (res.data) {
                const d = res.data.data;
                const list = Array.isArray(d) ? d : (d as any)?.data ?? [];
                setShelters(list);
            }
        }).catch(() => {});
    }, [isAdmin]);

    // Set selectedShelterId from user context for non-admin roles (shelter, staff)
    useEffect(() => {
        if (!isAdmin && user?.role !== 'company' && user?.shelterId) {
            setSelectedShelterId(user.shelterId);
        }
    }, [isAdmin, user?.role, user?.shelterId]);

    useEffect(() => { fetchOccupancyData(); }, [selectedPeriod, selectedShelterId]);

    const fetchOccupancyData = async () => {
        setIsLoading(true);
        try {
            const shelterId = isAdmin
                ? (selectedShelterId || undefined)
                : (user?.role === 'company'
                    ? (selectedShelterId || undefined)
                    : (selectedShelterId || user?.shelterId));
            const response = await getOccupancyReport(selectedPeriod, shelterId);
            if (response.error) toast.error(response.error);
            else if (response.data) setData(response.data);
        } catch (error) {
            console.error(error);
            toast.error("Failed to fetch occupancy report");
        } finally {
            setIsLoading(false);
        }
    };

    const toggleRoom = (id: string) => setExpandedRooms(prev => {
        const next = new Set(prev);
        next.has(id) ? next.delete(id) : next.add(id);
        return next;
    });

    const handleGenerateReport = async () => {
        if (!data) { toast.error("No data to generate report"); return; }
        setIsGenerating(true);
        toast.loading("Generating PDF…", { id: "occupancy-pdf" });
        try {
            const doc = new jsPDF("portrait", "mm", "a4");
            const pageWidth = doc.internal.pageSize.getWidth();
            const pageHeight = doc.internal.pageSize.getHeight();

            let customLeftLogo: string | null = null;
            if (user?.role === "shelter") {
                try {
                    const logoRes = await getShelterLogo(user?.shelterId);
                    customLeftLogo = logoRes.data?.organisationLogo || null;
                } catch { /* non-fatal */ }
            }

            const { yPos: headerYPos, currentShelter } = await setupPDFHeader({
                doc, user, reportTitle: "Occupancy Report", pageWidth, pageHeight, headerY: 30,
                customLeftLogo,
                selectedShelterId: selectedShelterId || undefined,
            });

            const organizationName = user?.role === "admin" ? "Ezattain" : (currentShelter?.name || "Ezattain");
            let yPos = headerYPos;

            const generatedText = `Generated: ${formatFullDateTimeInTimezone(new Date(), timezone)}`;
            doc.setFontSize(9); doc.setFont("helvetica", "normal");
            doc.text(generatedText, pageWidth - 20, yPos, { align: "right" });
            yPos += 6;
            doc.text(`Generated by: ${user?.name || "Admin"}`, pageWidth - 20, yPos, { align: "right" });
            yPos += 10;

            doc.setFontSize(10); doc.setFont("helvetica", "bold");
            doc.text("Summary", 10, yPos);
            yPos += 4;

            autoTable(doc, {
                startY: yPos,
                head: [["Metric", "Value"]],
                body: [
                    ["Total Capacity", data.stats.totalCapacity.toString()],
                    ["Occupied Beds", data.stats.currentlyOccupied.toString()],
                    ["Unoccupied Beds", data.stats.availableBeds.toString()],
                    ["Out of Order Rooms", data.stats.outOfOrderBeds.toString()],
                    ["Occupancy Rate", `${data.stats.occupancyRate}%`],
                ],
                theme: "grid", margin: { left: 10, right: 10 },
                headStyles: { fillColor: [37, 99, 235], textColor: [255, 255, 255], fontSize: 9, fontStyle: "bold" },
                bodyStyles: { fontSize: 9, textColor: [55, 65, 81] },
                alternateRowStyles: { fillColor: [249, 250, 251] },
                columnStyles: { 1: { halign: "center", fontStyle: "bold" } },
            });

            yPos = (doc as any).lastAutoTable.finalY + 12;

            // Facility Breakdown
            if (data.breakdown.byShelter.length > 0) {
                if (yPos > 240) { doc.addPage(); yPos = 15; }
                doc.setFontSize(10); doc.setFont("helvetica", "bold");
                doc.text("Facility Breakdown", 10, yPos);
                yPos += 4;
                autoTable(doc, {
                    startY: yPos,
                    head: [["Facility", "Capacity", "Occupied", "Unoccupied", "Out of Order", "Rate"]],
                    body: data.breakdown.byShelter.map((s: ShelterBreakdown) => [s.name, s.totalCapacity, s.occupied, s.available, s.outOfOrder, `${s.occupancyRate}%`]),
                    theme: "grid", margin: { left: 10, right: 10 },
                    headStyles: { fillColor: [79, 70, 229], textColor: [255, 255, 255], fontSize: 8, fontStyle: "bold" },
                    bodyStyles: { fontSize: 8, textColor: [55, 65, 81] },
                    alternateRowStyles: { fillColor: [249, 250, 251] },
                });
                yPos = (doc as any).lastAutoTable.finalY + 12;
            }

            // Room-Level Breakdown
            if (data.breakdown.byRoom && data.breakdown.byRoom.length > 0) {
                if (yPos > 220) { doc.addPage(); yPos = 15; }
                doc.setFontSize(10); doc.setFont("helvetica", "bold");
                doc.text("Room-Level Breakdown", 10, yPos);
                yPos += 4;
                autoTable(doc, {
                    startY: yPos,
                    head: [["Room", "Floor", "Total Beds", "Occupied", "Vacant", "Out of Order", "Rate"]],
                    body: data.breakdown.byRoom.map((r: RoomBreakdown) => [
                        r.roomNumber,
                        r.floor,
                        r.totalBeds,
                        r.occupiedBeds,
                        r.vacantBeds,
                        r.outOfOrderBeds,
                        `${r.totalBeds > 0 ? Math.round((r.occupiedBeds / r.totalBeds) * 100) : 0}%`,
                    ]),
                    theme: "grid", margin: { left: 10, right: 10 },
                    headStyles: { fillColor: [5, 150, 105], textColor: [255, 255, 255], fontSize: 8, fontStyle: "bold" },
                    bodyStyles: { fontSize: 8, textColor: [55, 65, 81] },
                    alternateRowStyles: { fillColor: [249, 250, 251] },
                });
                yPos = (doc as any).lastAutoTable.finalY + 12;
            }

            // Occupancy Trend
            if (data.trend && data.trend.length > 0) {
                if (yPos > 220) { doc.addPage(); yPos = 15; }
                doc.setFontSize(10); doc.setFont("helvetica", "bold");
                doc.text("6-Month Occupancy Trend", 10, yPos);
                yPos += 4;
                autoTable(doc, {
                    startY: yPos,
                    head: [["Month", "Check-ins", "Occupancy Rate"]],
                    body: data.trend.map((t) => [t.month, t.checkedIn ?? "—", `${t.occupancyRate}%`]),
                    theme: "grid", margin: { left: 10, right: 10 },
                    headStyles: { fillColor: [124, 58, 237], textColor: [255, 255, 255], fontSize: 8, fontStyle: "bold" },
                    bodyStyles: { fontSize: 8, textColor: [55, 65, 81] },
                    alternateRowStyles: { fillColor: [249, 250, 251] },
                    columnStyles: { 2: { halign: "center", fontStyle: "bold" } },
                });
            }

            addPDFFooter(doc, { organizationName, reportType: "Occupancy Report" });
            doc.save(`occupancy-report-${formatFilenameTimestamp(new Date(), timezone)}.pdf`);
            toast.success("PDF exported successfully!", { id: "occupancy-pdf" });
        } catch (err) {
            console.error(err);
            toast.error("Failed to generate report", { id: "occupancy-pdf" });
        } finally {
            setIsGenerating(false);
        }
    };

    if (!permissions.canViewOccupancyReport) {
        return (
            <div className="text-center py-8">
                <p className="text-gray-600 dark:text-gray-400">You don&apos;t have permission to access this page.</p>
            </div>
        );
    }

    if (isLoading && !data) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
            </div>
        );
    }

    const stats = data?.stats;
    const total = stats?.totalCapacity ?? 0;
    const occupied = stats?.currentlyOccupied ?? 0;
    const unoccupied = stats?.availableBeds ?? 0;
    const outOfOrder = stats?.outOfOrderBeds ?? 0;
    const rate = stats?.occupancyRate ?? 0;

    const statCards = stats ? [
        {
            label: "Total Capacity",
            value: total,
            icon: BedDouble,
            accent: "border-blue-500",
            iconBg: "bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400",
            sub: "Total beds in system",
        },
        {
            label: "Occupied Beds",
            value: occupied,
            icon: Users,
            accent: "border-green-500",
            iconBg: "bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-400",
            sub: total > 0 ? `${Math.round((occupied / total) * 100)}% of capacity` : "—",
        },
        {
            label: "Unoccupied Beds",
            value: unoccupied,
            icon: BedDouble,
            accent: "border-amber-500",
            iconBg: "bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400",
            sub: total > 0 ? `${Math.round((unoccupied / total) * 100)}% available` : "—",
        },
        {
            label: "Out of Order",
            value: outOfOrder,
            icon: AlertTriangle,
            accent: "border-red-500",
            iconBg: "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400",
            sub: outOfOrder === 0 ? "All beds operational" : `${outOfOrder} bed${outOfOrder !== 1 ? "s" : ""} unavailable`,
        },
        {
            label: "Occupancy Rate",
            value: `${rate}%`,
            icon: TrendingUp,
            accent: rate >= 90 ? "border-red-500" : rate >= 75 ? "border-amber-500" : "border-purple-500",
            iconBg: rate >= 90 ? "bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400" : rate >= 75 ? "bg-amber-50 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400" : "bg-purple-50 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400",
            sub: rate >= 90 ? "Near capacity" : rate >= 75 ? "High utilization" : "Normal utilization",
        },
    ] : [];

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 dark:text-white">Occupancy Report</h1>
                    <p className="text-gray-500 dark:text-gray-400 mt-1">Real-time facility occupancy analytics</p>
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                    {user?.role === "admin" && shelters.length > 0 && (
                        <select
                            value={selectedShelterId}
                            onChange={(e) => setSelectedShelterId(e.target.value)}
                            className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 px-3 py-2"
                        >
                            <option value="">All Facilities</option>
                            {shelters.map((s: Shelter) => (
                                <option key={s._id || s.id} value={s._id || s.id}>{s.name}</option>
                            ))}
                        </select>
                    )}
                    <select
                        value={selectedPeriod}
                        onChange={(e) => setSelectedPeriod(e.target.value)}
                        className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 px-3 py-2"
                    >
                        <option value="week">This Week</option>
                        <option value="month">This Month</option>
                        <option value="quarter">This Quarter</option>
                        <option value="year">This Year</option>
                    </select>
                    <button
                        onClick={handleGenerateReport}
                        disabled={isGenerating || !data}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-lg transition-colors text-sm font-medium"
                    >
                        {isGenerating
                            ? <div className="w-4 h-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                            : <FileText className="w-4 h-4" />}
                        {isGenerating ? "Generating…" : "Generate Report"}
                    </button>
                </div>
            </div>

            {/* Stat Cards */}
            {data && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                    {statCards.map((s) => (
                        <div key={s.label} className={`bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 border-b-4 ${s.accent} flex flex-col gap-3`}>
                            <div className="flex items-center justify-between">
                                <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">{s.label}</p>
                                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${s.iconBg}`}>
                                    <s.icon className="w-4 h-4" />
                                </div>
                            </div>
                            <p className="text-3xl font-bold text-gray-900 dark:text-white">{s.value}</p>
                            <p className="text-xs text-gray-400 dark:text-gray-500">{s.sub}</p>
                        </div>
                    ))}
                </div>
            )}

            {/* Middle Row: Donut + Trend */}
            {data && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Bed Distribution */}
                    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                        <div className="p-5 border-b border-gray-200 dark:border-gray-700">
                            <h3 className="flex items-center gap-2 text-base font-semibold text-gray-900 dark:text-white">
                                <BedDouble className="w-4 h-4 text-blue-500" />
                                Bed Distribution
                            </h3>
                        </div>
                        <div className="p-5 flex items-center gap-8">
                            <DonutChart occupied={occupied} unoccupied={unoccupied} outOfOrder={outOfOrder} total={total} />
                            <div className="flex flex-col gap-4 flex-1">
                                {[
                                    { label: "Occupied", value: occupied, color: "bg-green-500", textColor: "text-green-600 dark:text-green-400" },
                                    { label: "Unoccupied", value: unoccupied, color: "bg-amber-400", textColor: "text-amber-600 dark:text-amber-400" },
                                    { label: "Out of Order", value: outOfOrder, color: "bg-red-500", textColor: "text-red-600 dark:text-red-400" },
                                ].map((item) => (
                                    <div key={item.label} className="space-y-1">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center gap-2">
                                                <span className={`w-2.5 h-2.5 rounded-full ${item.color}`} />
                                                <span className="text-sm text-gray-600 dark:text-gray-300">{item.label}</span>
                                            </div>
                                            <span className={`text-sm font-bold ${item.textColor}`}>
                                                {item.value} <span className="text-gray-400 font-normal text-xs">({total > 0 ? Math.round((item.value / total) * 100) : 0}%)</span>
                                            </span>
                                        </div>
                                        <div className="h-1.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                                            <div className={`h-full ${item.color} rounded-full`} style={{ width: `${total > 0 ? (item.value / total) * 100 : 0}%` }} />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>

                    {/* Occupancy Trend */}
                    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                        <div className="p-5 border-b border-gray-200 dark:border-gray-700">
                            <h3 className="flex items-center gap-2 text-base font-semibold text-gray-900 dark:text-white">
                                <BarChart3 className="w-4 h-4 text-blue-500" />
                                Occupancy Trend
                            </h3>
                            <p className="text-xs text-gray-400 mt-0.5">Last 6 months</p>
                        </div>
                        <div className="p-5">
                            <TrendChart trend={data.trend} />
                            <div className="flex items-center gap-4 mt-2 justify-center">
                                {[
                                    { color: "bg-blue-500", label: "Normal (<75%)" },
                                    { color: "bg-amber-400", label: "High (75–89%)" },
                                    { color: "bg-red-500", label: "Near capacity (≥90%)" },
                                ].map(l => (
                                    <div key={l.label} className="flex items-center gap-1.5">
                                        <span className={`w-2.5 h-2.5 rounded-sm ${l.color}`} />
                                        <span className="text-xs text-gray-400">{l.label}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Facility Breakdown */}
            {data && data.breakdown.byShelter.length > 0 && (
                <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                    <div className="p-5 border-b border-gray-200 dark:border-gray-700">
                        <h3 className="flex items-center gap-2 text-base font-semibold text-gray-900 dark:text-white">
                            <Building2 className="w-4 h-4 text-blue-500" />
                            Facility Breakdown
                        </h3>
                    </div>
                    <div className="divide-y divide-gray-100 dark:divide-gray-700">
                        {data.breakdown.byShelter.map((shelter) => (
                            <div key={shelter.shelterId} className="p-5">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                    <div>
                                        <p className="font-semibold text-gray-900 dark:text-white">{shelter.name}</p>
                                        <p className="text-xs text-gray-400 mt-0.5">{shelter.totalCapacity} total beds</p>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        <div className="text-center">
                                            <p className="text-lg font-bold text-green-600 dark:text-green-400">{shelter.occupied}</p>
                                            <p className="text-xs text-gray-400">Occupied</p>
                                        </div>
                                        <div className="text-center">
                                            <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{shelter.available}</p>
                                            <p className="text-xs text-gray-400">Unoccupied</p>
                                        </div>
                                        <div className="text-center">
                                            <p className="text-lg font-bold text-red-600 dark:text-red-400">{shelter.outOfOrder}</p>
                                            <p className="text-xs text-gray-400">Out of Order</p>
                                        </div>
                                        <div className={`px-3 py-1.5 rounded-lg text-sm font-bold ${shelter.occupancyRate >= 90 ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" : shelter.occupancyRate >= 75 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"}`}>
                                            {shelter.occupancyRate}%
                                        </div>
                                    </div>
                                </div>
                                {/* Stacked progress bar */}
                                <div className="mt-3 h-2.5 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden flex">
                                    <div className="bg-green-500 h-full transition-all" style={{ width: `${shelter.totalCapacity > 0 ? (shelter.occupied / shelter.totalCapacity) * 100 : 0}%` }} />
                                    <div className="bg-red-400 h-full transition-all" style={{ width: `${shelter.totalCapacity > 0 ? (shelter.outOfOrder / shelter.totalCapacity) * 100 : 0}%` }} />
                                    <div className="bg-amber-300 h-full transition-all" style={{ width: `${shelter.totalCapacity > 0 ? (shelter.available / shelter.totalCapacity) * 100 : 0}%` }} />
                                </div>
                                <div className="flex items-center gap-4 mt-1.5">
                                    {[
                                        { color: "bg-green-500", label: "Occupied" },
                                        { color: "bg-red-400", label: "Out of Order" },
                                        { color: "bg-amber-300", label: "Unoccupied" },
                                    ].map(l => (
                                        <div key={l.label} className="flex items-center gap-1">
                                            <span className={`w-2 h-2 rounded-sm ${l.color}`} />
                                            <span className="text-xs text-gray-400">{l.label}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Room-level Breakdown */}
            {data && data.breakdown.byRoom && data.breakdown.byRoom.length > 0 && (
                <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700">
                    <div className="p-5 border-b border-gray-200 dark:border-gray-700">
                        <h3 className="flex items-center gap-2 text-base font-semibold text-gray-900 dark:text-white">
                            <BedDouble className="w-4 h-4 text-blue-500" />
                            Room-Level Breakdown
                        </h3>
                        <p className="text-xs text-gray-400 mt-0.5">{data.breakdown.byRoom.length} room{data.breakdown.byRoom.length !== 1 ? "s" : ""}</p>
                    </div>
                    <div className="divide-y divide-gray-100 dark:divide-gray-700">
                        {data.breakdown.byRoom.map((room: RoomBreakdown) => (
                            <div key={room._id}>
                                <button
                                    onClick={() => toggleRoom(room._id)}
                                    className="w-full p-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors text-left"
                                >
                                    <div className="flex items-center gap-4">
                                        <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center">
                                            <span className="text-xs font-bold text-blue-600 dark:text-blue-400">{room.roomNumber}</span>
                                        </div>
                                        <div>
                                            <p className="font-medium text-gray-900 dark:text-white text-sm">Room {room.roomNumber}</p>
                                            <p className="text-xs text-gray-400">Floor {room.floor} · {room.totalBeds} beds</p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div className="hidden sm:flex items-center gap-3 text-xs">
                                            <span className="text-green-600 dark:text-green-400 font-medium">{room.occupiedBeds} occupied</span>
                                            <span className="text-amber-600 dark:text-amber-400 font-medium">{room.vacantBeds} vacant</span>
                                            {room.outOfOrderBeds > 0 && <span className="text-red-600 dark:text-red-400 font-medium">{room.outOfOrderBeds} out of order</span>}
                                        </div>
                                        <div className={`px-2 py-1 rounded text-xs font-bold ${room.totalBeds > 0 && Math.round((room.occupiedBeds / room.totalBeds) * 100) >= 90 ? "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" : room.totalBeds > 0 && Math.round((room.occupiedBeds / room.totalBeds) * 100) >= 75 ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"}`}>
                                            {room.totalBeds > 0 ? Math.round((room.occupiedBeds / room.totalBeds) * 100) : 0}%
                                        </div>
                                        {expandedRooms.has(room._id) ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
                                    </div>
                                </button>
                                {expandedRooms.has(room._id) && (
                                    <div className="px-4 pb-4 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                                        {room.beds.map((bed, bi) => (
                                            <div key={bi} className={`rounded-lg p-2.5 text-center border ${bed.status === "occupied" ? "bg-green-50 border-green-200 dark:bg-green-900/20 dark:border-green-800" : bed.status === "out of order" ? "bg-red-50 border-red-200 dark:bg-red-900/20 dark:border-red-800" : "bg-gray-50 border-gray-200 dark:bg-gray-700/50 dark:border-gray-600"}`}>
                                                <p className="text-xs font-bold text-gray-900 dark:text-white">{bed.bedNumber}</p>
                                                <p className={`text-xs mt-0.5 capitalize ${bed.status === "occupied" ? "text-green-600 dark:text-green-400" : bed.status === "out of order" ? "text-red-600 dark:text-red-400" : "text-gray-400"}`}>
                                                    {bed.status === "out of order" ? "OOO" : bed.status}
                                                </p>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

export default OccupancyReport;
