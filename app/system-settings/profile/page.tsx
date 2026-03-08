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
import { uploadShelterLogo, getShelterLogo, uploadAdminLogo, getAdminLogo } from '@/lib/api/logos';
import { getDepartments, type Department } from '@/lib/api/departments';
import { formatPhoneNumber, removePhoneFormatting } from '@/lib/utils/phone';
import { filterNumbersFromName } from '@/lib/utils/nameValidation';
import { validatePasswordStrength } from '@/lib/utils/password';

export default function ProfilePage() {
    const { user } = useAuth();
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    // Admin state
    const [adminCurrentPassword, setAdminCurrentPassword] = useState('');
    const [adminPassword, setAdminPassword] = useState('');
    const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
    const [adminProfilePicture, setAdminProfilePicture] = useState<string | null>(null);
    const [isUploadingAdminPicture, setIsUploadingAdminPicture] = useState(false);
    const [isUpdatingAdminPassword, setIsUpdatingAdminPassword] = useState(false);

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
    const [shelterCurrentPassword, setShelterCurrentPassword] = useState('');
    const [shelterPassword, setShelterPassword] = useState('');
    const [shelterConfirmPassword, setShelterConfirmPassword] = useState('');
    const [isUpdatingShelterPassword, setIsUpdatingShelterPassword] = useState(false);
    const [profileLogo, setProfileLogo] = useState<string | null>(null);
    const [isUploadingLogo, setIsUploadingLogo] = useState(false);
    const [shelterLogo, setShelterLogo] = useState<string | null>(null);
    const [isUploadingShelterLogo, setIsUploadingShelterLogo] = useState(false);

    // Email Settings state
    const [emailSettings, setEmailSettings] = useState({
        fromEmail: '',
        fromName: '',
    });
    const [isSavingEmailSettings, setIsSavingEmailSettings] = useState(false);

    // Employee state
    const [employeeData, setEmployeeData] = useState<UpdateEmployeeProfileRequest>({
        fullName: '',
        email: '',
        phone: '',
        department: '',
        sex: 0,
    });
    const [employeeProfilePicture, setEmployeeProfilePicture] = useState<string | null>(null);
    const [isUploadingEmployeePicture, setIsUploadingEmployeePicture] = useState(false);
    const [employeeCurrentPassword, setEmployeeCurrentPassword] = useState('');
    const [employeePassword, setEmployeePassword] = useState('');
    const [employeeConfirmPassword, setEmployeeConfirmPassword] = useState('');
    const [isUpdatingEmployeePassword, setIsUpdatingEmployeePassword] = useState(false);
    const [departments, setDepartments] = useState<Department[]>([]);

    // Per-form password validation state
    const [adminPasswordValidation, setAdminPasswordValidation] = useState<{
        isValid: boolean;
        message: string;
        errors: string[];
    } | null>(null);
    const [shelterPasswordValidation, setShelterPasswordValidation] = useState<{
        isValid: boolean;
        message: string;
        errors: string[];
    } | null>(null);
    const [employeePasswordValidation, setEmployeePasswordValidation] = useState<{
        isValid: boolean;
        message: string;
        errors: string[];
    } | null>(null);

    useEffect(() => {
        const fetchProfileData = async () => {
            if (!user) return;

            setIsLoading(true);
            try {
                if (user.role === 'admin') {
                    // Fetch admin profile picture
                    try {
                        const logoResponse = await getAdminLogo();
                        if (logoResponse.data) {
                            const logo = logoResponse.data.logo || logoResponse.data.file;
                            if (logo) {
                                const logoData = logo.startsWith('data:') || logo.startsWith('http')
                                    ? logo
                                    : `data:image/png;base64,${logo}`;
                                setAdminProfilePicture(logoData);
                            }
                        }
                    } catch (error) {
                        console.error('Failed to fetch admin logo:', error);
                    }
                } else if (user.role === 'shelter') {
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
                    // Set profile logo if it exists (for profile image section)
                    if (profile.profileLogo) {
                        // If it's already a data URL, use it directly, otherwise add the prefix
                        const logoData = profile.profileLogo.startsWith('data:')
                            ? profile.profileLogo
                            : `data:image/png;base64,${profile.profileLogo}`;
                        setProfileLogo(logoData);
                    }

                    // Set shelter logo if it exists in profile response (for shelter logo section)
                    if (profile.logo) {
                        // Handle both URL and base64 formats
                        const logoData = profile.logo.startsWith('data:') || profile.logo.startsWith('http')
                            ? profile.logo
                            : `data:image/png;base64,${profile.logo}`;
                        setShelterLogo(logoData);
                    } else if (user.shelterId) {
                        // If logo not in profile response, fetch it separately
                        try {
                            const logoResponse = await getShelterLogo(user.shelterId);
                            if (logoResponse.data) {
                                const logo = logoResponse.data.logo || logoResponse.data.file;
                                if (logo) {
                                    const logoData = logo.startsWith('data:') || logo.startsWith('http')
                                        ? logo
                                        : `data:image/png;base64,${logo}`;
                                    setShelterLogo(logoData);
                                }
                            }
                        } catch (error) {
                            console.error('Failed to fetch shelter logo:', error);
                        }
                    }

                    // Set email settings from profile response
                    setEmailSettings({
                        fromEmail: profile.fromEmail || '',
                        fromName: profile.fromName || '',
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

                    // Set employee profile picture if it exists
                    if (profile.profilePicture) {
                        const pictureData = profile.profilePicture.startsWith('data:')
                            ? profile.profilePicture
                            : `data:image/png;base64,${profile.profilePicture}`;
                        setEmployeeProfilePicture(pictureData);
                    }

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

        if (!adminCurrentPassword || !adminPassword || !adminConfirmPassword) {
            toast.error('Please fill in all password fields');
            return;
        }

        if (adminPassword !== adminConfirmPassword) {
            toast.error('New password and confirm password do not match');
            return;
        }

        const validation = validatePasswordStrength(adminPassword);
        if (!validation.isValid) {
            setAdminPasswordValidation(validation);
            toast.error(validation.message);
            return;
        }

        setIsUpdatingAdminPassword(true);
        try {
            await updateAdminPassword(adminCurrentPassword, adminPassword);
            toast.success('Password updated successfully');
            setAdminCurrentPassword('');
            setAdminPassword('');
            setAdminConfirmPassword('');
            setAdminPasswordValidation(null);
        } catch (error: any) {
            console.error('Failed to update password:', error);
            toast.error(error.message || 'Failed to update password');
        } finally {
            setIsUpdatingAdminPassword(false);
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
                ...(profileLogo && { profileLogo }),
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

    // Handle profile image upload
    const handleProfileImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Check file size (5MB limit)
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (file.size > maxSize) {
            toast.error('File size exceeds 5MB limit. Please upload a smaller image.');
            return;
        }

        // Check if file is an image
        if (!file.type.startsWith('image/')) {
            toast.error('Please upload a valid image file');
            return;
        }

        setIsUploadingLogo(true);
        try {
            // Convert file to base64
            const reader = new FileReader();
            reader.onloadend = async () => {
                const base64String = reader.result as string;
                // Remove data URL prefix if present
                const base64Data = base64String.includes(',') ? base64String.split(',')[1] : base64String;

                // Check image dimensions
                const img = new Image();
                img.onload = async () => {
                    const width = img.width;
                    const height = img.height;

                    // If dimensions are more than 250px, allow upload
                    if (width > 250 || height > 250) {
                        try {
                            await updateShelterProfile({ profileLogo: base64Data });
                            setProfileLogo(base64String); // Store full data URL for display
                            // Update localStorage so it shows in profile button immediately
                            if (typeof window !== 'undefined') {
                                localStorage.setItem('shelter_profile_logo', base64String);
                            }
                            toast.success('Profile image updated successfully!');
                        } catch (error: any) {
                            console.error('Failed to update profile image:', error);
                            toast.error(error.message || 'Failed to update profile image');
                        } finally {
                            setIsUploadingLogo(false);
                        }
                    } else {
                        toast.error('Image dimensions must be greater than 250px (width or height). Current size: ' + width + 'x' + height);
                        setIsUploadingLogo(false);
                    }
                };
                img.onerror = () => {
                    toast.error('Failed to load image');
                    setIsUploadingLogo(false);
                };
                img.src = base64String;
            };
            reader.onerror = () => {
                toast.error('Failed to read image file');
                setIsUploadingLogo(false);
            };
            reader.readAsDataURL(file);
        } catch (error: any) {
            toast.error(error.message || 'Failed to upload image');
            setIsUploadingLogo(false);
        }
    };

    const handleShelterPasswordUpdate = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!shelterCurrentPassword || !shelterPassword || !shelterConfirmPassword) {
            toast.error('Please fill in all password fields');
            return;
        }

        if (shelterPassword !== shelterConfirmPassword) {
            toast.error('New password and confirm password do not match');
            return;
        }

        const validation = validatePasswordStrength(shelterPassword);
        if (!validation.isValid) {
            setShelterPasswordValidation(validation);
            toast.error(validation.message);
            return;
        }

        setIsUpdatingShelterPassword(true);
        try {
            await updateShelterProfile({ currentPassword: shelterCurrentPassword, password: shelterPassword });
            toast.success('Password updated successfully');
            setShelterCurrentPassword('');
            setShelterPassword('');
            setShelterConfirmPassword('');
            setShelterPasswordValidation(null);
        } catch (error: any) {
            console.error('Failed to update password:', error);
            toast.error(error.message || 'Failed to update password');
        } finally {
            setIsUpdatingShelterPassword(false);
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
                ...(employeeProfilePicture && { profilePicture: employeeProfilePicture.includes(',') ? employeeProfilePicture.split(',')[1] : employeeProfilePicture }),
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

    // Handle employee profile picture upload
    const handleEmployeeProfileImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Check file size (5MB limit)
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (file.size > maxSize) {
            toast.error('File size exceeds 5MB limit. Please upload a smaller image.');
            return;
        }

        // Check if file is an image
        if (!file.type.startsWith('image/')) {
            toast.error('Please upload a valid image file');
            return;
        }

        setIsUploadingEmployeePicture(true);
        try {
            const reader = new FileReader();
            reader.onloadend = async () => {
                const base64String = reader.result as string;
                const base64Data = base64String.includes(',') ? base64String.split(',')[1] : base64String;

                try {
                    await updateEmployeeProfile({ profilePicture: base64Data });
                    // Store full data URL for display
                    setEmployeeProfilePicture(base64String);
                    // Update localStorage so it shows in profile button immediately
                    if (typeof window !== 'undefined') {
                        localStorage.setItem('employee_profile_picture', base64String);
                    }
                    toast.success('Profile image updated successfully!');
                } catch (error: any) {
                    console.error('Failed to update employee profile image:', error);
                    toast.error(error.message || 'Failed to update profile image');
                } finally {
                    setIsUploadingEmployeePicture(false);
                }
            };
            reader.onerror = () => {
                toast.error('Failed to read image file');
                setIsUploadingEmployeePicture(false);
            };
            reader.readAsDataURL(file);
        } catch (error: any) {
            toast.error(error.message || 'Failed to upload image');
            setIsUploadingEmployeePicture(false);
        }
    };

    const handleEmployeePasswordUpdate = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!employeeCurrentPassword || !employeePassword || !employeeConfirmPassword) {
            toast.error('Please fill in all password fields');
            return;
        }

        if (employeePassword !== employeeConfirmPassword) {
            toast.error('New password and confirm password do not match');
            return;
        }

        const validation = validatePasswordStrength(employeePassword);
        if (!validation.isValid) {
            setEmployeePasswordValidation(validation);
            toast.error(validation.message);
            return;
        }

        setIsUpdatingEmployeePassword(true);
        try {
            await updateEmployeeProfile({ currentPassword: employeeCurrentPassword, password: employeePassword });
            toast.success('Password updated successfully');
            setEmployeeCurrentPassword('');
            setEmployeePassword('');
            setEmployeeConfirmPassword('');
            setEmployeePasswordValidation(null);
        } catch (error: any) {
            console.error('Failed to update password:', error);
            toast.error(error.message || 'Failed to update password');
        } finally {
            setIsUpdatingEmployeePassword(false);
        }
    };

    // Handle email settings update (only fromEmail and fromName)
    const handleEmailSettingsUpdate = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!emailSettings.fromEmail || !emailSettings.fromName) {
            toast.error('Please fill in both email and name fields');
            return;
        }

        setIsSavingEmailSettings(true);
        try {
            await updateShelterProfile({
                fromEmail: emailSettings.fromEmail,
                fromName: emailSettings.fromName,
            });
            toast.success('Email settings updated successfully');
        } catch (error: any) {
            console.error('Failed to update email settings:', error);
            toast.error(error.message || 'Failed to update email settings');
        } finally {
            setIsSavingEmailSettings(false);
        }
    };

    // Handle admin profile picture upload
    const handleAdminProfileImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Check file size (5MB limit)
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (file.size > maxSize) {
            toast.error('File size exceeds 5MB limit. Please upload a smaller image.');
            return;
        }

        // Check if file is an image
        if (!file.type.startsWith('image/')) {
            toast.error('Please upload a valid image file');
            return;
        }

        setIsUploadingAdminPicture(true);
        try {
            // Convert file to base64
            const reader = new FileReader();
            reader.onloadend = async () => {
                const base64String = reader.result as string;
                // Remove data URL prefix if present
                const base64Data = base64String.includes(',') ? base64String.split(',')[1] : base64String;

                // Check image dimensions
                const img = new Image();
                img.onload = async () => {
                    const width = img.width;
                    const height = img.height;

                    // If dimensions are more than 250px, allow upload
                    if (width > 250 || height > 250) {
                        try {
                            const response = await uploadAdminLogo(base64Data);
                            if (response.error) {
                                toast.error(response.error);
                            } else {
                                setAdminProfilePicture(base64String); // Store full data URL for display
                                // Update localStorage
                                if (typeof window !== 'undefined') {
                                    localStorage.setItem('admin_profile_picture', base64String);
                                }
                                toast.success('Profile image updated successfully!');
                            }
                        } catch (error: any) {
                            console.error('Failed to upload admin profile image:', error);
                            toast.error(error.message || 'Failed to upload profile image');
                        } finally {
                            setIsUploadingAdminPicture(false);
                        }
                    } else {
                        toast.error('Image dimensions must be greater than 250px (width or height). Current size: ' + width + 'x' + height);
                        setIsUploadingAdminPicture(false);
                    }
                };
                img.onerror = () => {
                    toast.error('Failed to load image');
                    setIsUploadingAdminPicture(false);
                };
                img.src = base64String;
            };
            reader.onerror = () => {
                toast.error('Failed to read image file');
                setIsUploadingAdminPicture(false);
            };
            reader.readAsDataURL(file);
        } catch (error: any) {
            toast.error(error.message || 'Failed to upload image');
            setIsUploadingAdminPicture(false);
        }
    };

    // Handle shelter logo upload
    const handleShelterLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Check file size (5MB limit)
        const maxSize = 5 * 1024 * 1024; // 5MB
        if (file.size > maxSize) {
            toast.error('File size exceeds 5MB limit. Please upload a smaller image.');
            return;
        }

        // Check if file is an image
        if (!file.type.startsWith('image/')) {
            toast.error('Please upload a valid image file');
            return;
        }

        if (!user?.shelterId) {
            toast.error('Shelter ID is required. Please refresh the page or contact support.');
            return;
        }

        setIsUploadingShelterLogo(true);
        try {
            // Convert file to base64
            const reader = new FileReader();
            reader.onloadend = async () => {
                const base64String = reader.result as string;
                // Remove data URL prefix if present
                const base64Data = base64String.includes(',') ? base64String.split(',')[1] : base64String;

                // Check image dimensions
                const img = new Image();
                img.onload = async () => {
                    const width = img.width;
                    const height = img.height;

                    // If dimensions are more than 250px, allow upload
                    if (width > 250 || height > 250) {
                        try {
                            const response = await uploadShelterLogo(base64Data, user.shelterId);
                            if (response.error) {
                                toast.error(response.error);
                            } else {
                                setShelterLogo(base64String); // Store full data URL for display
                                // Update localStorage
                                if (typeof window !== 'undefined') {
                                    localStorage.setItem('shelter_logo', base64String);
                                }
                                toast.success('Logo uploaded successfully!');
                            }
                        } catch (error: any) {
                            console.error('Failed to upload shelter logo:', error);
                            toast.error(error.message || 'Failed to upload logo');
                        } finally {
                            setIsUploadingShelterLogo(false);
                        }
                    } else {
                        toast.error('Image dimensions must be greater than 250px (width or height). Current size: ' + width + 'x' + height);
                        setIsUploadingShelterLogo(false);
                    }
                };
                img.onerror = () => {
                    toast.error('Failed to load image');
                    setIsUploadingShelterLogo(false);
                };
                img.src = base64String;
            };
            reader.onerror = () => {
                toast.error('Failed to read image file');
                setIsUploadingShelterLogo(false);
            };
            reader.readAsDataURL(file);
        } catch (error: any) {
            toast.error(error.message || 'Failed to upload image');
            setIsUploadingShelterLogo(false);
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
                <>
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Admin Profile</h2>

                        {/* Admin Profile Picture Upload */}
                        <div className="mb-6 pb-6 border-b border-gray-200 dark:border-gray-700">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Profile Picture
                            </label>
                            <div className="flex items-center gap-4">
                                {adminProfilePicture ? (
                                    <div className="relative w-[250px] h-[250px] shrink-0">
                                        <img
                                            src={adminProfilePicture}
                                            alt="Admin Profile"
                                            className="w-full h-full rounded-lg object-cover border-2 border-gray-300 dark:border-gray-600"
                                        />
                                    </div>
                                ) : (
                                    <div className="w-[250px] h-[250px] rounded-lg bg-gray-200 dark:bg-gray-700 flex items-center justify-center border-2 border-gray-300 dark:border-gray-600 shrink-0">
                                        <svg className="w-16 h-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                        </svg>
                                    </div>
                                )}
                                <div className="flex-1">
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleAdminProfileImageUpload}
                                        disabled={isUploadingAdminPicture}
                                        className="block w-full text-sm text-gray-500 dark:text-gray-400
                                            file:mr-4 file:py-2 file:px-4
                                            file:rounded-md file:border-0
                                            file:text-sm file:font-semibold
                                            file:bg-blue-50 file:text-blue-700
                                            hover:file:bg-blue-100
                                            dark:file:bg-blue-900/20 dark:file:text-blue-400
                                            dark:hover:file:bg-blue-900/30
                                            disabled:opacity-50 disabled:cursor-not-allowed"
                                    />
                                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                                        Upload a profile picture (Max 5MB). Image dimensions must be greater than 250px (width or height). Supported formats: JPG, PNG, GIF
                                    </p>
                                    {isUploadingAdminPicture && (
                                        <p className="mt-2 text-sm text-blue-600 dark:text-blue-400">
                                            Uploading image...
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>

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
                                    Current Password
                                </label>
                                <input
                                    type="password"
                                    value={adminCurrentPassword}
                                    onChange={(e) => setAdminCurrentPassword(e.target.value)}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    required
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
                                            setAdminPasswordValidation(validatePasswordStrength(e.target.value));
                                        } else {
                                            setAdminPasswordValidation(null);
                                        }
                                    }}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    required
                                />
                                {adminPasswordValidation && (
                                    <div className={`mt-2 text-sm ${adminPasswordValidation.isValid ? 'text-green-600' : 'text-red-600'}`}>
                                        {adminPasswordValidation.message}
                                        {adminPasswordValidation.errors.length > 0 && (
                                            <ul className="list-disc list-inside mt-1">
                                                {adminPasswordValidation.errors.map((error, idx) => (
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
                                    className={`w-full px-4 py-2 border rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                                        adminConfirmPassword && adminPassword !== adminConfirmPassword
                                            ? 'border-red-400 dark:border-red-500'
                                            : adminConfirmPassword && adminPassword === adminConfirmPassword
                                            ? 'border-green-400 dark:border-green-500'
                                            : 'border-gray-300 dark:border-gray-600'
                                    }`}
                                    required
                                />
                                {adminConfirmPassword && adminPassword !== adminConfirmPassword && (
                                    <p className="mt-1 text-sm text-red-600 dark:text-red-400">Passwords do not match</p>
                                )}
                                {adminConfirmPassword && adminPassword === adminConfirmPassword && (
                                    <p className="mt-1 text-sm text-green-600 dark:text-green-400">Passwords match</p>
                                )}
                            </div>
                            <button
                                type="submit"
                                disabled={isUpdatingAdminPassword}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isUpdatingAdminPassword ? 'Updating...' : 'Update Password'}
                            </button>
                        </form>
                    </div>
                </>
            )}

            {/* Facility Profile */}
            {user.role === 'shelter' && (
                <>
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Facility Profile</h2>

                        {/* Profile Image Upload */}
                        <div className="mb-6 pb-6 border-b border-gray-200 dark:border-gray-700">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Profile Image
                            </label>
                            <div className="flex items-center gap-4">
                                {profileLogo ? (
                                    <div className="relative w-[250px] h-[250px] shrink-0">
                                        <img
                                            src={profileLogo}
                                            alt="Profile"
                                            className="w-full h-full rounded-lg object-cover border-2 border-gray-300 dark:border-gray-600"
                                        />
                                    </div>
                                ) : (
                                    <div className="w-[250px] h-[250px] rounded-lg bg-gray-200 dark:bg-gray-700 flex items-center justify-center border-2 border-gray-300 dark:border-gray-600 shrink-0">
                                        <svg className="w-16 h-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                        </svg>
                                    </div>
                                )}
                                <div className="flex-1">
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleProfileImageUpload}
                                        disabled={isUploadingLogo}
                                        className="block w-full text-sm text-gray-500 dark:text-gray-400
                                            file:mr-4 file:py-2 file:px-4
                                            file:rounded-md file:border-0
                                            file:text-sm file:font-semibold
                                            file:bg-blue-50 file:text-blue-700
                                            hover:file:bg-blue-100
                                            dark:file:bg-blue-900/20 dark:file:text-blue-400
                                            dark:hover:file:bg-blue-900/30
                                            disabled:opacity-50 disabled:cursor-not-allowed"
                                    />
                                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                                        Upload a profile image (Max 5MB). Image dimensions must be greater than 250px (width or height). Supported formats: JPG, PNG, GIF
                                    </p>
                                    {isUploadingLogo && (
                                        <p className="mt-2 text-sm text-blue-600 dark:text-blue-400">
                                            Uploading image...
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>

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
                                        Billing Email *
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
                                        State *
                                    </label>
                                    <input
                                        required
                                        type="text"
                                        value={shelterData.state}
                                        onChange={(e) => setShelterData({ ...shelterData, state: e.target.value })}
                                        className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    />
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Zip Code *
                                    </label>
                                    <input
                                        required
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
                                        DHS ID *
                                    </label>
                                    <input
                                        required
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
                                    Current Password
                                </label>
                                <input
                                    type="password"
                                    value={shelterCurrentPassword}
                                    onChange={(e) => setShelterCurrentPassword(e.target.value)}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    New Password
                                </label>
                                <input
                                    type="password"
                                    value={shelterPassword}
                                    onChange={(e) => {
                                        setShelterPassword(e.target.value);
                                        if (e.target.value) {
                                            setShelterPasswordValidation(validatePasswordStrength(e.target.value));
                                        } else {
                                            setShelterPasswordValidation(null);
                                        }
                                    }}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    required
                                />
                                {shelterPasswordValidation && (
                                    <div className={`mt-2 text-sm ${shelterPasswordValidation.isValid ? 'text-green-600' : 'text-red-600'}`}>
                                        {shelterPasswordValidation.message}
                                        {shelterPasswordValidation.errors.length > 0 && (
                                            <ul className="list-disc list-inside mt-1">
                                                {shelterPasswordValidation.errors.map((error, idx) => (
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
                                    value={shelterConfirmPassword}
                                    onChange={(e) => setShelterConfirmPassword(e.target.value)}
                                    className={`w-full px-4 py-2 border rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                                        shelterConfirmPassword && shelterPassword !== shelterConfirmPassword
                                            ? 'border-red-400 dark:border-red-500'
                                            : shelterConfirmPassword && shelterPassword === shelterConfirmPassword
                                            ? 'border-green-400 dark:border-green-500'
                                            : 'border-gray-300 dark:border-gray-600'
                                    }`}
                                    required
                                />
                                {shelterConfirmPassword && shelterPassword !== shelterConfirmPassword && (
                                    <p className="mt-1 text-sm text-red-600 dark:text-red-400">Passwords do not match</p>
                                )}
                                {shelterConfirmPassword && shelterPassword === shelterConfirmPassword && (
                                    <p className="mt-1 text-sm text-green-600 dark:text-green-400">Passwords match</p>
                                )}
                            </div>
                            <button
                                type="submit"
                                disabled={isUpdatingShelterPassword}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isUpdatingShelterPassword ? 'Updating...' : 'Update Password'}
                            </button>
                        </form>
                    </div>

                    {/* Logo Upload Section */}
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Facility Logo</h2>
                        <div className="space-y-4">
                            {/* Logo Preview */}
                            <div className="flex items-center justify-center p-4 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg bg-gray-50 dark:bg-gray-900/50">
                                {shelterLogo ? (
                                    <div className="w-[250px] h-[250px] flex items-center justify-center">
                                        <img
                                            src={shelterLogo}
                                            alt="Facility Logo"
                                            className="w-full h-full object-cover rounded-lg"
                                        />
                                    </div>
                                ) : (
                                    <div className="w-[250px] h-[250px] flex flex-col items-center justify-center text-center">
                                        <svg className="w-16 h-16 text-gray-400 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                        </svg>
                                        <p className="text-sm text-gray-500 dark:text-gray-400">No logo uploaded</p>
                                    </div>
                                )}
                            </div>

                            {/* Upload Input */}
                            <div>
                                <input
                                    type="file"
                                    accept="image/*"
                                    onChange={handleShelterLogoUpload}
                                    disabled={isUploadingShelterLogo}
                                    className="block w-full text-sm text-gray-500 dark:text-gray-400
                                        file:mr-4 file:py-2 file:px-4
                                        file:rounded-md file:border-0
                                        file:text-sm file:font-semibold
                                        file:bg-blue-50 file:text-blue-700
                                        hover:file:bg-blue-100
                                        dark:file:bg-blue-900/20 dark:file:text-blue-400
                                        dark:hover:file:bg-blue-900/30
                                        disabled:opacity-50 disabled:cursor-not-allowed"
                                />
                                <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                                    Upload a logo image (Max 5MB). Image dimensions must be greater than 250px (width or height). Supported formats: JPG, PNG, GIF
                                </p>
                                {isUploadingShelterLogo && (
                                    <p className="mt-2 text-sm text-blue-600 dark:text-blue-400">
                                        Uploading logo...
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Email Settings Section */}
                    <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                        <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Email Settings</h2>
                        <form onSubmit={handleEmailSettingsUpdate} className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    From Email *
                                </label>
                                <input
                                    type="email"

                                    value={emailSettings.fromEmail}
                                    onChange={(e) => setEmailSettings({ ...emailSettings, fromEmail: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    From Name *
                                </label>
                                <input
                                    type="text"
                                    value={emailSettings.fromName}
                                    onChange={(e) => setEmailSettings({ ...emailSettings, fromName: e.target.value })}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    required
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={isSavingEmailSettings}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isSavingEmailSettings ? 'Saving...' : 'Update Email Settings'}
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
                        {/* Employee Profile Picture */}
                        <div className="mb-6 pb-6 border-b border-gray-200 dark:border-gray-700">
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                Profile Image
                            </label>
                            <div className="flex items-center gap-4">
                                {employeeProfilePicture ? (
                                    <div className="relative w-24 h-24 shrink-0">
                                        <img
                                            src={employeeProfilePicture}
                                            alt="Profile"
                                            className="w-full h-full rounded-full object-cover border-2 border-gray-300 dark:border-gray-600"
                                        />
                                    </div>
                                ) : (
                                    <div className="w-24 h-24 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center border-2 border-gray-300 dark:border-gray-600 shrink-0">
                                        <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                        </svg>
                                    </div>
                                )}
                                <div className="flex-1">
                                    <input
                                        type="file"
                                        accept="image/*"
                                        onChange={handleEmployeeProfileImageUpload}
                                        disabled={isUploadingEmployeePicture}
                                        className="block w-full text-sm text-gray-500 dark:text-gray-400
                                            file:mr-4 file:py-2 file:px-4
                                            file:rounded-md file:border-0
                                            file:text-sm file:font-semibold
                                            file:bg-blue-50 file:text-blue-700
                                            hover:file:bg-blue-100
                                            dark:file:bg-blue-900/20 dark:file:text-blue-400
                                            dark:hover:file:bg-blue-900/30
                                            disabled:opacity-50 disabled:cursor-not-allowed"
                                    />
                                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                                        Upload a profile image (Max 5MB). Supported formats: JPG, PNG, GIF
                                    </p>
                                    {isUploadingEmployeePicture && (
                                        <p className="mt-2 text-sm text-blue-600 dark:text-blue-400">
                                            Uploading image...
                                        </p>
                                    )}
                                </div>
                            </div>
                        </div>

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
                                        disabled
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
                                            <option key={dept.id} value={dept.id}>
                                                {dept.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                        Gender *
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
                                    Current Password
                                </label>
                                <input
                                    type="password"
                                    value={employeeCurrentPassword}
                                    onChange={(e) => setEmployeeCurrentPassword(e.target.value)}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    required
                                />
                            </div>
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
                                            setEmployeePasswordValidation(validatePasswordStrength(e.target.value));
                                        } else {
                                            setEmployeePasswordValidation(null);
                                        }
                                    }}
                                    className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                    required
                                />
                                {employeePasswordValidation && (
                                    <div className={`mt-2 text-sm ${employeePasswordValidation.isValid ? 'text-green-600' : 'text-red-600'}`}>
                                        {employeePasswordValidation.message}
                                        {employeePasswordValidation.errors.length > 0 && (
                                            <ul className="list-disc list-inside mt-1">
                                                {employeePasswordValidation.errors.map((error, idx) => (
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
                                    className={`w-full px-4 py-2 border rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent ${
                                        employeeConfirmPassword && employeePassword !== employeeConfirmPassword
                                            ? 'border-red-400 dark:border-red-500'
                                            : employeeConfirmPassword && employeePassword === employeeConfirmPassword
                                            ? 'border-green-400 dark:border-green-500'
                                            : 'border-gray-300 dark:border-gray-600'
                                    }`}
                                    required
                                />
                                {employeeConfirmPassword && employeePassword !== employeeConfirmPassword && (
                                    <p className="mt-1 text-sm text-red-600 dark:text-red-400">Passwords do not match</p>
                                )}
                                {employeeConfirmPassword && employeePassword === employeeConfirmPassword && (
                                    <p className="mt-1 text-sm text-green-600 dark:text-green-400">Passwords match</p>
                                )}
                            </div>
                            <button
                                type="submit"
                                disabled={isUpdatingEmployeePassword}
                                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isUpdatingEmployeePassword ? 'Updating...' : 'Update Password'}
                            </button>
                        </form>
                    </div>
                </>
            )}
        </div>
    );
}
