'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import toast from 'react-hot-toast';
import {
    updateAdminPassword,
    getShelterProfile,
    updateShelterProfile,
    getEmployeeProfile,
    updateEmployeeProfile,
    type UpdateShelterProfileRequest,
    type UpdateEmployeeProfileRequest,
} from '@/lib/api/profile';
import { getDepartments, type Department } from '@/lib/api/departments';
import { formatPhoneNumber, removePhoneFormatting } from '@/lib/utils/phone';
import { filterNumbersFromName } from '@/lib/utils/nameValidation';
import { validatePasswordStrength } from '@/lib/utils/password';

export default function ProfilePage() {
    const { user } = useAuth();
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);

    // Admin state
    const [adminPassword, setAdminPassword] = useState('');
    const [adminConfirmPassword, setAdminConfirmPassword] = useState('');

    // Shelter state
    const [shelterData, setShelterData] = useState<UpdateShelterProfileRequest>({
        name: '',
        address: '',
        city: '',
        phone: '',
        state: '',
        zipCode: '',
        email: '',
        billingEmail: '',
        token: '',
        customerId: '',
        dhsid: '',
    });
    const [shelterPassword, setShelterPassword] = useState('');
    const [shelterConfirmPassword, setShelterConfirmPassword] = useState('');

    // Employee state
    const [employeeData, setEmployeeData] = useState<UpdateEmployeeProfileRequest>({
        fullName: '',
        email: '',
        phone: '',
        department: '',
        sex: 0,
    });
    const [employeePassword, setEmployeePassword] = useState('');
    const [employeeConfirmPassword, setEmployeeConfirmPassword] = useState('');
    const [departments, setDepartments] = useState<Department[]>([]);

    // Password validation
    const [passwordValidation, setPasswordValidation] = useState<{
        isValid: boolean;
        message: string;
        errors: string[];
    } | null>(null);

    useEffect(() => {
        const fetchProfileData = async () => {
            if (!user) return;

            setIsLoading(true);
            try {
                if (user.role === 'shelter') {
                    const profile = await getShelterProfile();
                    // Format phone number for display
                    const phoneValue = profile.phone || '';
                    const formattedPhone = phoneValue ? formatPhoneNumber(phoneValue) : '';
                    setShelterData({
                        name: profile.name || '',
                        address: profile.address || '',
                        city: profile.city || '',
                        phone: formattedPhone,
                        state: profile.state || '',
                        zipCode: profile.zipCode || '',
                        email: profile.email || '',
                        billingEmail: profile.billingEmail || '',
                        token: profile.token || '',
                        customerId: profile.customerId?.toString() || '',
                        dhsid: profile.dhsid || '',
                    });
                } else if (user.role === 'staff') {
                    const profile = await getEmployeeProfile();
                    // Format phone number for display
                    const phoneValue = profile.phone || '';
                    const formattedPhone = phoneValue ? formatPhoneNumber(phoneValue) : '';
                    setEmployeeData({
                        fullName: profile.fullName || '',
                        email: profile.email || '',
                        phone: formattedPhone,
                        department: profile.department || '',
                        sex: profile.sex ?? 0,
                    });

                    // Fetch departments for employee
                    try {
                        const deptResponse = await getDepartments({});
                        if (deptResponse.data?.data) {
                            setDepartments(deptResponse.data.data);
                        }
                    } catch (error) {
                        console.error('Failed to fetch departments:', error);
                    }
                }
            } catch (error: any) {
                console.error('Failed to fetch profile:', error);
                toast.error(error.message || 'Failed to load profile data');
            } finally {
                setIsLoading(false);
            }
        };

        fetchProfileData();
    }, [user]);

    const handleAdminPasswordUpdate = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!adminPassword || !adminConfirmPassword) {
            toast.error('Please fill in all password fields');
            return;
        }

        if (adminPassword !== adminConfirmPassword) {
            toast.error('Passwords do not match');
            return;
        }

        const validation = validatePasswordStrength(adminPassword);
        if (!validation.isValid) {
            setPasswordValidation(validation);
            toast.error(validation.message);
            return;
        }

        setIsUpdatingPassword(true);
        try {
            await updateAdminPassword(adminPassword);
            toast.success('Password updated successfully');
            setAdminPassword('');
            setAdminConfirmPassword('');
            setPasswordValidation(null);
        } catch (error: any) {
            console.error('Failed to update password:', error);
            toast.error(error.message || 'Failed to update password');
        } finally {
            setIsUpdatingPassword(false);
        }
    };

    const handleShelterProfileUpdate = async (e: React.FormEvent) => {
        e.preventDefault();

        setIsSaving(true);
        try {
            const updateData: UpdateShelterProfileRequest = {
                name: shelterData.name,
                address: shelterData.address,
                city: shelterData.city,
                phone: removePhoneFormatting(shelterData.phone || ''),
                state: shelterData.state,
                zipCode: shelterData.zipCode,
                email: shelterData.email,
                billingEmail: shelterData.billingEmail,
                token: shelterData.token,
                customerId: shelterData.customerId,
                dhsid: shelterData.dhsid,
            };

            await updateShelterProfile(updateData);
            toast.success('Profile updated successfully');
        } catch (error: any) {
            console.error('Failed to update profile:', error);
            toast.error(error.message || 'Failed to update profile');
        } finally {
            setIsSaving(false);
        }
    };

    const handleShelterPasswordUpdate = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!shelterPassword || !shelterConfirmPassword) {
            toast.error('Please fill in all password fields');
            return;
        }

        if (shelterPassword !== shelterConfirmPassword) {
            toast.error('Passwords do not match');
            return;
        }

        const validation = validatePasswordStrength(shelterPassword);
        if (!validation.isValid) {
            setPasswordValidation(validation);
            toast.error(validation.message);
            return;
        }

        setIsUpdatingPassword(true);
        try {
            await updateShelterProfile({ password: shelterPassword });
            toast.success('Password updated successfully');
            setShelterPassword('');
            setShelterConfirmPassword('');
            setPasswordValidation(null);
        } catch (error: any) {
            console.error('Failed to update password:', error);
            toast.error(error.message || 'Failed to update password');
        } finally {
            setIsUpdatingPassword(false);
        }
    };

    const handleEmployeeProfileUpdate = async (e: React.FormEvent) => {
        e.preventDefault();

        setIsSaving(true);
        try {
            const updateData: UpdateEmployeeProfileRequest = {
                fullName: employeeData.fullName,
                email: employeeData.email,
                phone: removePhoneFormatting(employeeData.phone || ''),
                department: employeeData.department,
                sex: employeeData.sex,
            };

            await updateEmployeeProfile(updateData);
            toast.success('Profile updated successfully');
        } catch (error: any) {
            console.error('Failed to update profile:', error);
            toast.error(error.message || 'Failed to update profile');
        } finally {
            setIsSaving(false);
        }
    };

    const handleEmployeePasswordUpdate = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!employeePassword || !employeeConfirmPassword) {
            toast.error('Please fill in all password fields');
            return;
        }

        if (employeePassword !== employeeConfirmPassword) {
            toast.error('Passwords do not match');
            return;
        }

        const validation = validatePasswordStrength(employeePassword);
        if (!validation.isValid) {
            setPasswordValidation(validation);
            toast.error(validation.message);
            return;
        }

        setIsUpdatingPassword(true);
        try {
            await updateEmployeeProfile({ password: employeePassword });
            toast.success('Password updated successfully');
            setEmployeePassword('');
            setEmployeeConfirmPassword('');
            setPasswordValidation(null);
        } catch (error: any) {
            console.error('Failed to update password:', error);
            toast.error(error.message || 'Failed to update password');
        } finally {
            setIsUpdatingPassword(false);
        }
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center min-h-[400px]">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
                    <p className="mt-4 text-gray-600 dark:text-gray-400">Loading profile...</p>
                </div>
            </div>
        );
    }

    if (!user) {
        return (
            <div className="text-center py-12">
                <p className="text-gray-600 dark:text-gray-400">Please log in to view your profile</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Profile Settings</h1>
                <p className="text-gray-600 dark:text-gray-400">Manage your account information and password</p>
            </div>

            {/* Admin Profile */}
            {user.role === 'admin' && (
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                    <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Admin Profile</h2>
                    <form onSubmit={handleAdminPasswordUpdate} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Email
                            </label>
                            <input
                                type="email"
                                value={user.email || ''}
                                disabled={true}
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 cursor-not-allowed"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                New Password
                            </label>
                            <input
                                type="password"
                                value={adminPassword}
                                onChange={(e) => {
                                    setAdminPassword(e.target.value);
                                    if (e.target.value) {
                                        setPasswordValidation(validatePasswordStrength(e.target.value));
                                    } else {
                                        setPasswordValidation(null);
                                    }
                                }}
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                required
                            />
                            {passwordValidation && (
                                <div className={`mt-2 text-sm ${passwordValidation.isValid ? 'text-green-600' : 'text-red-600'}`}>
                                    {passwordValidation.message}
                                    {passwordValidation.errors.length > 0 && (
                                        <ul className="list-disc list-inside mt-1">
                                            {passwordValidation.errors.map((error, idx) => (
                                                <li key={idx}>{error}</li>
                                            ))}
                                        </ul>
                                    )}
                                </div>
                            )}
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Confirm Password
                            </label>
                            <input
                                type="password"
                                value={adminConfirmPassword}
                                onChange={(e) => setAdminConfirmPassword(e.target.value)}
                                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                required
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={isUpdatingPassword}
                            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {isUpdatingPassword ? 'Updating...' : 'Update Password'}
                        </button>
                    </form>
                </div>
            )}

            {/* Shelter Profile */}
            {user.role === 'shelter' && (
                <>
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Shelter Profile</h2>
                        <form onSubmit={handleShelterProfileUpdate} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Shelter Name *
                                    </label>
                                    <input
                                        type="text"
                                        value={shelterData.name}
                                        onChange={(e) => setShelterData({ ...shelterData, name: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Email
                                    </label>
                                    <input
                                        type="email"
                                        value={shelterData.email}
                                        disabled={true}
                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 cursor-not-allowed"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Phone *
                                    </label>
                                    <input
                                        type="text"
                                        value={shelterData.phone}
                                        onChange={(e) => setShelterData({ ...shelterData, phone: formatPhoneNumber(e.target.value) })}
                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Billing Email
                                    </label>
                                    <input
                                        type="email"
                                        value={shelterData.billingEmail}
                                        onChange={(e) => setShelterData({ ...shelterData, billingEmail: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Address *
                                    </label>
                                    <input
                                        type="text"
                                        value={shelterData.address}
                                        onChange={(e) => setShelterData({ ...shelterData, address: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        City *
                                    </label>
                                    <input
                                        type="text"
                                        value={shelterData.city}
                                        onChange={(e) => setShelterData({ ...shelterData, city: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        State
                                    </label>
                                    <input
                                        type="text"
                                        value={shelterData.state}
                                        onChange={(e) => setShelterData({ ...shelterData, state: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Zip Code
                                    </label>
                                    <input
                                        type="text"
                                        value={shelterData.zipCode}
                                        onChange={(e) => {
                                            // Only allow numbers and limit to 5 digits
                                            const value = e.target.value.replace(/\D/g, '').slice(0, 5);
                                            setShelterData({ ...shelterData, zipCode: value });
                                        }}


                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    />
                                </div>
                                {/* <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Token
                                    </label>
                                    <input
                                        type="text"
                                        value={shelterData.token}
                                        onChange={(e) => setShelterData({ ...shelterData, token: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Customer ID
                                    </label>
                                    <input
                                        type="text"
                                        value={shelterData.customerId}
                                        onChange={(e) => setShelterData({ ...shelterData, customerId: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    />
                                </div> */}
                                {/* maxLength={7}
                                onChange={(e) => {
                                    // Only allow numbers and limit to 6 digits
                                    const value = e.target.value.replace(/\D/g, '').slice(0, 7);
                                    setFormData({ ...formData, caresId: value });
                                }} */}
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        DHS ID
                                    </label>
                                    <input
                                        type="text"
                                        value={shelterData.dhsid}

                                        onChange={(e) => {
                                            // Only allow numbers and limit to 6 digits
                                            const value = e.target.value.slice(0, 7);
                                            setShelterData({ ...shelterData, dhsid: value });
                                        }}
                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    />
                                </div>
                            </div>
                            <button
                                type="submit"
                                disabled={isSaving}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isSaving ? 'Saving...' : 'Update Profile'}
                            </button>
                        </form>
                    </div>

                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Change Password</h2>
                        <form onSubmit={handleShelterPasswordUpdate} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    New Password
                                </label>
                                <input
                                    type="text"
                                    value={shelterPassword}
                                    onChange={(e) => {
                                        setShelterPassword(e.target.value);
                                        if (e.target.value) {
                                            setPasswordValidation(validatePasswordStrength(e.target.value));
                                        } else {
                                            setPasswordValidation(null);
                                        }
                                    }}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    required
                                />
                                {passwordValidation && (
                                    <div className={`mt-2 text-sm ${passwordValidation.isValid ? 'text-green-600' : 'text-red-600'}`}>
                                        {passwordValidation.message}
                                        {passwordValidation.errors.length > 0 && (
                                            <ul className="list-disc list-inside mt-1">
                                                {passwordValidation.errors.map((error, idx) => (
                                                    <li key={idx}>{error}</li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>
                                )}
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    Confirm Password
                                </label>
                                <input
                                    type="text"
                                    value={shelterConfirmPassword}
                                    onChange={(e) => setShelterConfirmPassword(e.target.value)}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    required
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={isUpdatingPassword}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isUpdatingPassword ? 'Updating...' : 'Update Password'}
                            </button>
                        </form>
                    </div>
                </>
            )}

            {/* Employee Profile */}
            {(user.role === 'staff') && (
                <>
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Employee Profile</h2>
                        <form onSubmit={handleEmployeeProfileUpdate} className="space-y-4">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Full Name *
                                    </label>
                                    <input
                                        type="text"
                                        value={employeeData.fullName}
                                        onChange={(e) => setEmployeeData({ ...employeeData, fullName: filterNumbersFromName(e.target.value) })}
                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Email *
                                    </label>
                                    <input
                                        type="email"
                                        value={employeeData.email}
                                        onChange={(e) => setEmployeeData({ ...employeeData, email: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Phone *
                                    </label>
                                    <input
                                        type="text"
                                        value={employeeData.phone}
                                        onChange={(e) => setEmployeeData({ ...employeeData, phone: formatPhoneNumber(e.target.value) })}
                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Department *
                                    </label>
                                    <select
                                        value={employeeData.department}
                                        onChange={(e) => setEmployeeData({ ...employeeData, department: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        required
                                    >
                                        <option value="">Select Department</option>
                                        {departments.map((dept) => (
                                            <option key={dept.id} value={dept.name}>
                                                {dept.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Gender
                                    </label>
                                    <select
                                        value={employeeData.sex}
                                        onChange={(e) => setEmployeeData({ ...employeeData, sex: parseInt(e.target.value) })}
                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    >
                                        <option value={0}>Male</option>
                                        <option value={1}>Female</option>
                                    </select>
                                </div>
                            </div>
                            <button
                                type="submit"
                                disabled={isSaving}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isSaving ? 'Saving...' : 'Update Profile'}
                            </button>
                        </form>
                    </div>

                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Change Password</h2>
                        <form onSubmit={handleEmployeePasswordUpdate} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    New Password
                                </label>
                                <input
                                    type="password"
                                    value={employeePassword}
                                    onChange={(e) => {
                                        setEmployeePassword(e.target.value);
                                        if (e.target.value) {
                                            setPasswordValidation(validatePasswordStrength(e.target.value));
                                        } else {
                                            setPasswordValidation(null);
                                        }
                                    }}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    required
                                />
                                {passwordValidation && (
                                    <div className={`mt-2 text-sm ${passwordValidation.isValid ? 'text-green-600' : 'text-red-600'}`}>
                                        {passwordValidation.message}
                                        {passwordValidation.errors.length > 0 && (
                                            <ul className="list-disc list-inside mt-1">
                                                {passwordValidation.errors.map((error, idx) => (
                                                    <li key={idx}>{error}</li>
                                                ))}
                                            </ul>
                                        )}
                                    </div>
                                )}
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    Confirm Password
                                </label>
                                <input
                                    type="password"
                                    value={employeeConfirmPassword}
                                    onChange={(e) => setEmployeeConfirmPassword(e.target.value)}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    required
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={isUpdatingPassword}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isUpdatingPassword ? 'Updating...' : 'Update Password'}
                            </button>
                        </form>
                    </div>
                </>
            )}
        </div>
    );
}
