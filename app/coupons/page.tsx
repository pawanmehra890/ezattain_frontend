"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getPermissions } from "@/lib/permissions";
import {
    Coupon,
    getCoupons,
    createCoupon,
    updateCoupon,
    deleteCoupon,
    validateCoupon,
    CreateCouponRequest,
    UpdateCouponRequest,
} from "@/lib/api/coupons";
import {
    Tag,
    Plus,
    Pencil,
    Trash2,
    CheckCircle2,
    XCircle,
    Search,
    Filter,
    Beaker,
    X,
    Loader2,
    Calendar,
    Percent,
    DollarSign,
    Users,
    AlertCircle
} from "lucide-react";
import toast from "react-hot-toast";
import moment from "moment";
import DatePicker from "react-datepicker";
import "react-datepicker/dist/react-datepicker.css";

export default function CouponsPage() {
    const { user, isLoading: authLoading } = useAuth();
    const permissions = getPermissions(user);
    
    // Coupon list states
    const [coupons, setCoupons] = useState<Coupon[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    
    // Filtering states
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
    const [typeFilter, setTypeFilter] = useState<"all" | "percentage" | "flat">("all");

    // Modal states
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isTestModalOpen, setIsTestModalOpen] = useState(false);
    const [selectedCoupon, setSelectedCoupon] = useState<Coupon | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Form inputs
    const [code, setCode] = useState("");
    const [description, setDescription] = useState("");
    const [discountType, setDiscountType] = useState<"percentage" | "flat">("percentage");
    const [discountValue, setDiscountValue] = useState("");
    const [maxUses, setMaxUses] = useState("");
    const [maxUsesPerUser, setMaxUsesPerUser] = useState("");
    const [startDate, setStartDate] = useState<Date | null>(null);
    const [endDate, setEndDate] = useState<Date | null>(null);
    const [isActive, setIsActive] = useState(true);
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});

    // Test Validator states
    const [testOrderAmount, setTestOrderAmount] = useState("100.00");
    const [isTesting, setIsTesting] = useState(false);
    const [testResult, setTestResult] = useState<any | null>(null);
    const [testError, setTestError] = useState<string | null>(null);

    const isAdmin = user?.role === "admin";

    // Fetch Coupons
    const fetchCoupons = async () => {
        setIsLoading(true);
        try {
            const res = await getCoupons();
            if (res.error) {
                toast.error(res.error);
            } else if (res.data) {
                setCoupons(res.data.data);
            }
        } catch (err) {
            console.error(err);
            toast.error("Failed to load coupons");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (!authLoading && isAdmin) {
            fetchCoupons();
        }
    }, [authLoading, isAdmin]);

    // Open Create Modal
    const openCreateModal = () => {
        setCode("");
        setDescription("");
        setDiscountType("percentage");
        setDiscountValue("");
        setMaxUses("");
        setMaxUsesPerUser("");
        setStartDate(null);
        setEndDate(null);
        setIsActive(true);
        setFormErrors({});
        setIsCreateModalOpen(true);
    };

    // Open Edit Modal
    const openEditModal = (coupon: Coupon) => {
        setSelectedCoupon(coupon);
        setCode(coupon.code);
        setDescription(coupon.description || "");
        setDiscountType(coupon.discountType);
        setDiscountValue(coupon.discountValue.toString());
        setMaxUses(coupon.maxUses ? coupon.maxUses.toString() : "");
        setMaxUsesPerUser(coupon.maxUsesPerUser ? coupon.maxUsesPerUser.toString() : "");
        setStartDate(coupon.startDate ? new Date(coupon.startDate) : null);
        setEndDate(coupon.endDate ? new Date(coupon.endDate) : null);
        setIsActive(coupon.isActive);
        setFormErrors({});
        setIsEditModalOpen(true);
    };

    // Open Test Modal
    const openTestModal = (coupon: Coupon) => {
        setSelectedCoupon(coupon);
        setTestOrderAmount("100.00");
        setTestResult(null);
        setTestError(null);
        setIsTestModalOpen(true);
    };

    // Form validation
    const validateForm = (): boolean => {
        const errors: Record<string, string> = {};
        if (!code.trim()) errors.code = "Coupon code is required";
        else if (!/^[A-Z0-9_-]+$/i.test(code)) errors.code = "Alphanumeric characters, underscores, and hyphens only";

        const val = parseFloat(discountValue);
        if (isNaN(val) || val <= 0) {
            errors.discountValue = "Must be a valid number greater than 0";
        } else if (discountType === "percentage" && val > 100) {
            errors.discountValue = "Percentage discount cannot exceed 100%";
        }

        if (maxUses && (parseInt(maxUses) <= 0 || isNaN(parseInt(maxUses)))) {
            errors.maxUses = "Must be a positive integer";
        }
        if (maxUsesPerUser && (parseInt(maxUsesPerUser) <= 0 || isNaN(parseInt(maxUsesPerUser)))) {
            errors.maxUsesPerUser = "Must be a positive integer";
        }


        if (startDate && endDate && moment(startDate).isAfter(moment(endDate))) {
            errors.endDate = "End date must be after start date";
        }

        setFormErrors(errors);
        return Object.keys(errors).length === 0;
    };

    // Handle Create Submit
    const handleCreateSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!validateForm()) return;
        setIsSubmitting(true);

        const payload: CreateCouponRequest = {
            code: code.trim().toUpperCase(),
            description: description.trim() || undefined,
            discountType,
            discountValue: parseFloat(discountValue),
            maxUses: maxUses ? parseInt(maxUses) : undefined,
            maxUsesPerUser: maxUsesPerUser ? parseInt(maxUsesPerUser) : undefined,
            startDate: startDate ? startDate.toISOString() : undefined,
            endDate: endDate ? endDate.toISOString() : undefined,
            isActive,
        };

        const res = await createCoupon(payload);
        setIsSubmitting(false);

        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success("Coupon created successfully!");
            setIsCreateModalOpen(false);
            fetchCoupons();
        }
    };

    // Handle Edit Submit
    const handleEditSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedCoupon) return;
        if (!validateForm()) return;
        setIsSubmitting(true);

        const payload: UpdateCouponRequest = {
            code: code.trim().toUpperCase(),
            description: description.trim() || undefined,
            discountType,
            discountValue: parseFloat(discountValue),
            maxUses: maxUses ? parseInt(maxUses) : null as any,
            maxUsesPerUser: maxUsesPerUser ? parseInt(maxUsesPerUser) : null as any,
            startDate: startDate ? startDate.toISOString() : null as any,
            endDate: endDate ? endDate.toISOString() : null as any,
            isActive,
        };

        const res = await updateCoupon(selectedCoupon.id, payload);
        setIsSubmitting(false);

        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success("Coupon updated successfully!");
            setIsEditModalOpen(false);
            fetchCoupons();
        }
    };

    // Handle Delete
    const handleDelete = async (coupon: Coupon) => {
        if (!confirm(`Are you sure you want to delete coupon "${coupon.code}"?`)) return;
        const res = await deleteCoupon(coupon.id);
        if (res.error) {
            toast.error(res.error);
        } else {
            toast.success("Coupon deleted successfully!");
            fetchCoupons();
        }
    };

    // Handle Test Validate
    const handleTestValidate = async () => {
        if (!selectedCoupon) return;
        setIsTesting(true);
        setTestResult(null);
        setTestError(null);

        const res = await validateCoupon({
            code: selectedCoupon.code,
            orderAmount: parseFloat(testOrderAmount) || 0,
        });
        setIsTesting(false);

        if (res.error) {
            setTestError(res.error);
        } else if (res.data) {
            setTestResult(res.data);
        }
    };

    // Filtered Coupons
    const filteredCoupons = coupons.filter((c) => {
        const matchesSearch = c.code.toLowerCase().includes(searchQuery.toLowerCase()) || 
            (c.description && c.description.toLowerCase().includes(searchQuery.toLowerCase()));
        
        const matchesStatus = statusFilter === "all" || 
            (statusFilter === "active" && c.isActive) ||
            (statusFilter === "inactive" && !c.isActive);

        const matchesType = typeFilter === "all" || c.discountType === typeFilter;

        return matchesSearch && matchesStatus && matchesType;
    });

    // Compute Stats
    const totalCoupons = coupons.length;
    const activeCoupons = coupons.filter(c => c.isActive).length;
    const totalUses = coupons.reduce((sum, c) => sum + (c.usedCount || 0), 0);

    if (authLoading || (isLoading && coupons.length === 0)) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600" />
            </div>
        );
    }

    if (!isAdmin) {
        return (
            <div className="text-center py-12">
                <p className="text-gray-600 dark:text-gray-400 font-medium">You do not have permission to access this page.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl lg:text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
                        <Tag className="w-8 h-8 text-blue-600 dark:text-blue-400" />
                        Coupon Management
                    </h1>
                    <p className="text-gray-500 dark:text-gray-400 mt-1">Configure and monitor promotional discounts and campaign eligibility rules</p>
                </div>
                <button
                    onClick={openCreateModal}
                    className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm font-medium shadow-md self-start sm:self-auto"
                >
                    <Plus className="w-4 h-4" />
                    Add Coupon
                </button>
            </div>

            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 flex items-center gap-4">
                    <div className="p-3 bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 rounded-lg">
                        <Tag className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Total Coupons</p>
                        <p className="text-2xl font-bold text-gray-900 dark:text-white mt-0.5">{totalCoupons}</p>
                    </div>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 flex items-center gap-4">
                    <div className="p-3 bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400 rounded-lg">
                        <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Active Campaigns</p>
                        <p className="text-2xl font-bold text-gray-900 dark:text-white mt-0.5">{activeCoupons}</p>
                    </div>
                </div>
                <div className="bg-white dark:bg-gray-800 rounded-xl p-5 shadow-sm border border-gray-200 dark:border-gray-700 flex items-center gap-4">
                    <div className="p-3 bg-purple-50 dark:bg-purple-900/30 text-purple-600 dark:text-purple-400 rounded-lg">
                        <Users className="w-6 h-6" />
                    </div>
                    <div>
                        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">Total Usage Count</p>
                        <p className="text-2xl font-bold text-gray-900 dark:text-white mt-0.5">{totalUses} redemptions</p>
                    </div>
                </div>
            </div>

            {/* Filter Section */}
            <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 flex flex-col md:flex-row gap-4 items-center justify-between">
                <div className="relative w-full md:w-80">
                    <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by code or description..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 pl-9 pr-4 py-2 outline-none"
                    />
                </div>
                
                <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                    <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400">
                        <Filter className="w-4 h-4" />
                        <span>Filters:</span>
                    </div>
                    
                    <select
                        value={typeFilter}
                        onChange={(e) => setTypeFilter(e.target.value as any)}
                        className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 px-3 py-2 outline-none"
                    >
                        <option value="all">All Discount Types</option>
                        <option value="percentage">Percentage Discount</option>
                        <option value="flat">Flat Amount Discount</option>
                    </select>

                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value as any)}
                        className="bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 px-3 py-2 outline-none"
                    >
                        <option value="all">All Statuses</option>
                        <option value="active">Active Only</option>
                        <option value="inactive">Inactive Only</option>
                    </select>
                </div>
            </div>

            {/* Coupons Table */}
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-700/50 text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                <th className="px-6 py-4">Code</th>
                                <th className="px-6 py-4">Discount</th>
                                <th className="px-6 py-4">Redemptions</th>
                                <th className="px-6 py-4">Validity Range</th>
                                <th className="px-6 py-4">Status</th>
                                <th className="px-6 py-4 text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 dark:divide-gray-700 text-sm">
                            {filteredCoupons.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-6 py-10 text-center text-gray-500 dark:text-gray-400">
                                        No coupons found matching your search.
                                    </td>
                                </tr>
                            ) : (
                                filteredCoupons.map((coupon) => (
                                    <tr key={coupon.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/30 transition-colors">
                                        <td className="px-6 py-4">
                                            <div className="font-semibold text-gray-900 dark:text-white tracking-wider bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-2 py-1 rounded inline-block text-xs font-mono">
                                                {coupon.code}
                                            </div>
                                            {coupon.description && (
                                                <div className="text-xs text-gray-400 dark:text-gray-500 mt-1 max-w-xs truncate" title={coupon.description}>
                                                    {coupon.description}
                                                </div>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <div className="flex items-center gap-1 font-medium text-gray-900 dark:text-white">
                                                {coupon.discountType === "percentage" ? (
                                                    <>
                                                        <span>{coupon.discountValue}%</span>
                                                        <Percent className="w-3.5 h-3.5 text-gray-400" />
                                                    </>
                                                ) : (
                                                    <>
                                                        <DollarSign className="w-3.5 h-3.5 text-gray-400" />
                                                        <span>{coupon.discountValue.toFixed(2)}</span>
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-gray-600 dark:text-gray-300">
                                            <div className="flex items-center gap-1.5">
                                                <span>{coupon.usedCount}</span>
                                                <span className="text-gray-400">/</span>
                                                <span className="text-xs text-gray-400">{coupon.maxUses || "Unlimited"}</span>
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 text-xs text-gray-600 dark:text-gray-300">
                                            {coupon.startDate || coupon.endDate ? (
                                                <div className="flex flex-col gap-0.5">
                                                    {coupon.startDate && (
                                                        <span>Start: {moment(coupon.startDate).format("MMM DD, YYYY")}</span>
                                                    )}
                                                    {coupon.endDate && (
                                                        <span className={moment(coupon.endDate).isBefore(moment()) ? "text-red-500" : ""}>
                                                            End: {moment(coupon.endDate).format("MMM DD, YYYY")}
                                                        </span>
                                                    )}
                                                </div>
                                            ) : (
                                                <span className="text-gray-400">No date bounds</span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4">
                                            <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium ${coupon.isActive ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400" : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"}`}>
                                                <span className={`w-1.5 h-1.5 rounded-full ${coupon.isActive ? "bg-green-500" : "bg-red-500"}`} />
                                                {coupon.isActive ? "Active" : "Inactive"}
                                            </span>
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex items-center justify-end gap-2">
                                                <button
                                                    onClick={() => openTestModal(coupon)}
                                                    className="p-1.5 text-purple-600 hover:text-purple-900 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded transition-colors"
                                                    title="Test validation"
                                                >
                                                    <Beaker className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => openEditModal(coupon)}
                                                    className="p-1.5 text-blue-600 hover:text-blue-900 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded transition-colors"
                                                    title="Edit Coupon"
                                                >
                                                    <Pencil className="w-4 h-4" />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(coupon)}
                                                    className="p-1.5 text-red-600 hover:text-red-900 hover:bg-red-50 dark:hover:bg-red-900/20 rounded transition-colors"
                                                    title="Delete Coupon"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Create & Edit Modal Wrapper */}
            {(isCreateModalOpen || isEditModalOpen) && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-200 dark:border-gray-800 max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-800 pb-4 mb-4">
                            <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                                {isCreateModalOpen ? "Create Coupon" : `Edit Coupon - ${selectedCoupon?.code}`}
                            </h3>
                            <button
                                onClick={() => {
                                    setIsCreateModalOpen(false);
                                    setIsEditModalOpen(false);
                                }}
                                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <form onSubmit={isCreateModalOpen ? handleCreateSubmit : handleEditSubmit} className="space-y-4">
                            <div>
                                <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Coupon Code</label>
                                <input
                                    type="text"
                                    placeholder="e.g. SAVE50"
                                    value={code}
                                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                                    disabled={isEditModalOpen}
                                    className={`mt-1 block w-full rounded-lg border bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none ${formErrors.code ? "border-red-500" : "border-gray-300 dark:border-gray-700"}`}
                                />
                                {formErrors.code && (
                                    <p className="text-xs text-red-500 mt-1">{formErrors.code}</p>
                                )}
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Description</label>
                                <textarea
                                    placeholder="Short description of this promo discount"
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    rows={2}
                                    className="mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none resize-none"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Discount Type</label>
                                    <select
                                        value={discountType}
                                        onChange={(e) => setDiscountType(e.target.value as any)}
                                        className="mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
                                    >
                                        <option value="percentage">Percentage (%)</option>
                                        <option value="flat">Flat Amount ($)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Discount Value</label>
                                    <input
                                        type="number"
                                        step="0.01"
                                        placeholder={discountType === "percentage" ? "e.g. 50" : "e.g. 20.00"}
                                        value={discountValue}
                                        onChange={(e) => setDiscountValue(e.target.value)}
                                        className={`mt-1 block w-full rounded-lg border bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none ${formErrors.discountValue ? "border-red-500" : "border-gray-300 dark:border-gray-700"}`}
                                    />
                                    {formErrors.discountValue && (
                                        <p className="text-xs text-red-500 mt-1">{formErrors.discountValue}</p>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase" title="Max times coupon can be redeemed overall">Max Uses</label>
                                    <input
                                        type="number"
                                        placeholder="No limit"
                                        value={maxUses}
                                        onChange={(e) => setMaxUses(e.target.value)}
                                        className={`mt-1 block w-full rounded-lg border bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none ${formErrors.maxUses ? "border-red-500" : "border-gray-300 dark:border-gray-700"}`}
                                    />
                                    {formErrors.maxUses && (
                                        <p className="text-xs text-red-500 mt-1">{formErrors.maxUses}</p>
                                    )}
                                </div>
                                <div>
                                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase" title="Max times a single user can redeem it">Per-User Limit</label>
                                    <input
                                        type="number"
                                        placeholder="No limit"
                                        value={maxUsesPerUser}
                                        onChange={(e) => setMaxUsesPerUser(e.target.value)}
                                        className={`mt-1 block w-full rounded-lg border bg-white dark:bg-gray-800 px-3 py-2 text-sm text-gray-900 dark:text-white focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none ${formErrors.maxUsesPerUser ? "border-red-500" : "border-gray-300 dark:border-gray-700"}`}
                                    />
                                    {formErrors.maxUsesPerUser && (
                                        <p className="text-xs text-red-500 mt-1">{formErrors.maxUsesPerUser}</p>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="w-full">
                                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase mb-1">Start Date</label>
                                    <DatePicker
                                        selected={startDate}
                                        onChange={(date: Date | null) => setStartDate(date)}
                                        showTimeSelect
                                        timeFormat="HH:mm"
                                        timeIntervals={15}
                                        dateFormat="MM-dd-yyyy h:mm aa"
                                        placeholderText="Select start date"
                                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm h-10"
                                        wrapperClassName="w-full"
                                    />
                                </div>
                                <div className="w-full">
                                    <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase mb-1">End Date</label>
                                    <DatePicker
                                        selected={endDate}
                                        onChange={(date: Date | null) => setEndDate(date)}
                                        showTimeSelect
                                        timeFormat="HH:mm"
                                        timeIntervals={15}
                                        dateFormat="MM-dd-yyyy h:mm aa"
                                        placeholderText="Select end date"
                                        className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-sm h-10 ${formErrors.endDate ? "border-red-500" : "border-gray-300 dark:border-gray-700"}`}
                                        wrapperClassName="w-full"
                                    />
                                    {formErrors.endDate && (
                                        <p className="text-xs text-red-500 mt-1">{formErrors.endDate}</p>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center gap-2 pt-2">
                                <input
                                    type="checkbox"
                                    id="isActive"
                                    checked={isActive}
                                    onChange={(e) => setIsActive(e.target.checked)}
                                    className="w-4.5 h-4.5 text-blue-600 border-gray-300 dark:border-gray-700 rounded focus:ring-blue-500 dark:bg-gray-800"
                                />
                                <label htmlFor="isActive" className="text-sm font-medium text-gray-700 dark:text-gray-300 select-none">
                                    This coupon is active and available for use
                                </label>
                            </div>

                            <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-800">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setIsCreateModalOpen(false);
                                        setIsEditModalOpen(false);
                                    }}
                                    className="px-4 py-2 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors text-sm font-medium"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmitting}
                                    className="flex items-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-lg transition-colors text-sm font-medium"
                                >
                                    {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
                                    {isCreateModalOpen ? "Create Coupon" : "Save Changes"}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Test Validator Modal */}
            {isTestModalOpen && selectedCoupon && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-gray-900 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-200 dark:border-gray-800">
                        <div className="flex items-center justify-between border-b border-gray-200 dark:border-gray-800 pb-4 mb-4">
                            <div className="flex items-center gap-2">
                                <Beaker className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                                <h3 className="text-lg font-bold text-gray-900 dark:text-white">
                                    Validate Coupon Tester
                                </h3>
                            </div>
                            <button
                                onClick={() => setIsTestModalOpen(false)}
                                className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div className="bg-gray-50 dark:bg-gray-800/50 p-4 rounded-xl border border-gray-200 dark:border-gray-700/80">
                                <span className="text-xs font-bold text-gray-400 uppercase block tracking-wider">Coupon Code</span>
                                <span className="text-lg font-bold text-blue-700 dark:text-blue-400 font-mono mt-1 block">{selectedCoupon.code}</span>
                                <p className="text-xs text-gray-500 mt-1">
                                    Type: <span className="capitalize font-semibold">{selectedCoupon.discountType}</span> (Value: {selectedCoupon.discountValue}
                                    {selectedCoupon.discountType === "percentage" ? "%" : "$"})
                                </p>
                            </div>

                            <div>
                                <label className="block text-xs font-bold text-gray-500 dark:text-gray-400 uppercase">Simulated Order Amount ($)</label>
                                <div className="relative mt-1">
                                    <span className="absolute left-3 top-2.5 text-gray-400 text-sm">$</span>
                                    <input
                                        type="number"
                                        step="0.01"
                                        value={testOrderAmount}
                                        onChange={(e) => setTestOrderAmount(e.target.value)}
                                        className="w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-900 dark:text-white text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 pl-7 pr-4 py-2 outline-none"
                                    />
                                </div>
                            </div>

                            <button
                                onClick={handleTestValidate}
                                disabled={isTesting}
                                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-lg transition-colors text-sm font-medium shadow"
                            >
                                {isTesting && <Loader2 className="w-4 h-4 animate-spin" />}
                                Run Validation Test
                            </button>

                            {/* Validation Result Output */}
                            {testResult && (
                                <div className="bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800/50 rounded-xl p-4 space-y-2">
                                    <div className="flex items-center gap-1.5 text-green-700 dark:text-green-400 font-bold text-xs uppercase tracking-wider">
                                        <CheckCircle2 className="w-4 h-4" />
                                        Coupon Valid
                                    </div>
                                    <div className="grid grid-cols-2 gap-3 pt-2 text-sm border-t border-green-200/50 dark:border-green-800/30">
                                        <div>
                                            <span className="text-xs text-gray-400 dark:text-gray-500 block">Computed Discount</span>
                                            <span className="font-bold text-gray-800 dark:text-gray-200 font-mono text-base">${parseFloat(testResult.discountAmount).toFixed(2)}</span>
                                        </div>
                                        <div>
                                            <span className="text-xs text-gray-400 dark:text-gray-500 block">Payable Order Total</span>
                                            <span className="font-bold text-gray-800 dark:text-gray-200 font-mono text-base">${parseFloat(testResult.payableAmount).toFixed(2)}</span>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {testError && (
                                <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/50 rounded-xl p-4 flex gap-2">
                                    <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                                    <div>
                                        <div className="text-red-700 dark:text-red-400 font-bold text-xs uppercase tracking-wider">Validation Rejected</div>
                                        <p className="text-xs text-red-600 dark:text-red-400/90 mt-1">{testError}</p>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
