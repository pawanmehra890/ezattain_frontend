'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import toast from 'react-hot-toast';
import {
    updateAdminPassword,
    getAdminProfile,
    updateAdminProfile,
    getShelterProfile,
    updateShelterProfile,
    getEmployeeProfile,
    updateEmployeeProfile,
    type UpdateShelterProfileRequest,
    type UpdateEmployeeProfileRequest,
} from '@/lib/api/profile';
import { getMfaStatus, updateMfaStatus } from '@/lib/api/auth';
import { uploadShelterLogo, getShelterLogo, uploadAdminLogo, getAdminLogo } from '@/lib/api/logos';
import { getDepartments, type Department } from '@/lib/api/departments';
import { formatPhoneNumber, removePhoneFormatting } from '@/lib/utils/phone';
import { filterNumbersFromName } from '@/lib/utils/nameValidation';
import { validatePasswordStrength } from '@/lib/utils/password';
import ImageCropper from '@/components/ImageCropper';
import Modal from '@/components/Modal';
import { TIMEZONE_LIST, DEFAULT_TIMEZONE } from '@/lib/utils/timezone';
import PhoneCountryInput from '@/components/PhoneCountryInput';
import { parsePhoneWithCountryCode } from '@/lib/constants/countryCodes';

export default function ProfilePage() {
    const { user, updateUser } = useAuth();
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);

    const userRole = user?.role;
    const userEmail = user?.email;
    const userShelterId = user?.shelterId;
    const userTimezone = user?.timezone;

    // Admin state
    const [adminCurrentPassword, setAdminCurrentPassword] = useState('');
    const [adminPassword, setAdminPassword] = useState('');
    const [adminConfirmPassword, setAdminConfirmPassword] = useState('');
    const [adminProfilePicture, setAdminProfilePicture] = useState<string | null>(null);
    const [companyProfilePicture, setCompanyProfilePicture] = useState<string | null>(null);
    const [isUploadingAdminPicture, setIsUploadingAdminPicture] = useState(false);
    const [isUpdatingAdminPassword, setIsUpdatingAdminPassword] = useState(false);
    const [adminFirstName, setAdminFirstName] = useState('');
    const [adminLastName, setAdminLastName] = useState('');
    const [adminMobileNumber, setAdminMobileNumber] = useState('');
    const [adminMobileCode, setAdminMobileCode] = useState('+1');
    const [companyName, setCompanyName] = useState('');
    const [companyAddress, setCompanyAddress] = useState('');
    const [isSavingAdminProfile, setIsSavingAdminProfile] = useState(false);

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
    const [shelterFirstName, setShelterFirstName] = useState('');
    const [shelterLastName, setShelterLastName] = useState('');
    const [shelterMobileNumber, setShelterMobileNumber] = useState('');
    const [shelterPhoneCode, setShelterPhoneCode] = useState('+1');
    const [shelterMobileCode, setShelterMobileCode] = useState('+1');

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
    const [employeeFirstName, setEmployeeFirstName] = useState('');
    const [employeeLastName, setEmployeeLastName] = useState('');
    const [employeeMobileNumber, setEmployeeMobileNumber] = useState('');
    const [employeePhoneCode, setEmployeePhoneCode] = useState('+1');
    const [employeeMobileCode, setEmployeeMobileCode] = useState('+1');

    // Per-form password validation state
    const [mfaEnabled, setMfaEnabled] = useState(true);
    const [isUpdatingMfa, setIsUpdatingMfa] = useState(false);

    // Timezone state (admin and shelter only — employees inherit from their shelter)
    const [adminTimezone, setAdminTimezone] = useState(DEFAULT_TIMEZONE);
    const [shelterTimezone, setShelterTimezone] = useState(DEFAULT_TIMEZONE);

    // Crop state
    type CropTarget = 'adminPicture' | 'companyPicture' | 'shelterProfileLogo' | 'shelterLogo' | 'employeePicture';
    const [cropSrc, setCropSrc] = useState<string | null>(null);
    const [cropTarget, setCropTarget] = useState<CropTarget | null>(null);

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
            if (!userEmail) return;

            setIsLoading(true);
            try {
                if (userRole === 'admin') {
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
                    try {
                        const adminProfile = await getAdminProfile();
                        setAdminFirstName(adminProfile.firstName || '');
                        setAdminLastName(adminProfile.lastName || '');
                        const adminPhone = parsePhoneWithCountryCode(adminProfile.mobileNumber || '', adminProfile.countryCode);
                        setAdminMobileCode(adminPhone.code);
                        setAdminMobileNumber(adminPhone.number ? formatPhoneNumber(adminPhone.number) : '');
                        setAdminTimezone(adminProfile.timezone || DEFAULT_TIMEZONE);
                    } catch (error) {
                        console.error('Failed to fetch profile:', error);
                    }
                } else if (userRole === 'company') {
                    try {
                        const companyProfile = await getAdminProfile();
                        setAdminFirstName(companyProfile.firstName || '');
                        setAdminLastName(companyProfile.lastName || '');
                        const companyPhone = parsePhoneWithCountryCode(companyProfile.mobileNumber || '', companyProfile.countryCode);
                        setAdminMobileCode(companyPhone.code);
                        setAdminMobileNumber(companyPhone.number ? formatPhoneNumber(companyPhone.number) : '');
                        setAdminTimezone(companyProfile.timezone || DEFAULT_TIMEZONE);
                        setCompanyName(companyProfile.companyName || '');
                        setCompanyAddress(companyProfile.companyAddress || '');
                        if (companyProfile.profilePicture) {
                            const pictureData = companyProfile.profilePicture.startsWith('data:') || companyProfile.profilePicture.startsWith('http')
                                ? companyProfile.profilePicture
                                : `data:image/png;base64,${companyProfile.profilePicture}`;
                            setCompanyProfilePicture(pictureData);
                        }
                    } catch (error) {
                        console.error('Failed to fetch company profile:', error);
                    }
                } else if (userRole === 'shelter') {
                    const profile = await getShelterProfile();
                    const facilityPhone = parsePhoneWithCountryCode(profile.phone || '', profile.countryCode);
                    const personalMobile = parsePhoneWithCountryCode(profile.mobileNumber || '', profile.mobileCountryCode);
                    setShelterPhoneCode(facilityPhone.code);
                    setShelterMobileCode(personalMobile.code);
                    setShelterData({
                        name: profile.name || '',
                        address: profile.address || '',
                        city: profile.city || '',
                        phone: facilityPhone.number ? formatPhoneNumber(facilityPhone.number) : '',
                        state: profile.state || '',
                        zipCode: profile.zipCode || '',
                        email: profile.email || '',
                        billingEmail: profile.billingEmail || '',
                        token: profile.token || '',
                        customerId: profile.customerId?.toString() || '',
                        dhsid: profile.dhsid || '',
                    });
                    setShelterFirstName(profile.firstName || '');
                    setShelterLastName(profile.lastName || '');
                    setShelterMobileNumber(personalMobile.number ? formatPhoneNumber(personalMobile.number) : '');
                    setShelterTimezone(profile.timezone || DEFAULT_TIMEZONE);

                    // Set shelter logo from profile response or fetch separately
                    if (profile.logo) {
                        // Handle both URL and base64 formats
                        const logoData = profile.logo.startsWith('data:') || profile.logo.startsWith('http')
                            ? profile.logo
                            : `data:image/png;base64,${profile.logo}`;
                        setShelterLogo(logoData);
                    } else if (userShelterId) {
                        // If logo not in profile response, fetch it separately
                        try {
                            const logoResponse = await getShelterLogo(userShelterId);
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
                } else if (userRole === 'staff') {
                    const profile = await getEmployeeProfile();
                    const workPhone = parsePhoneWithCountryCode(profile.phone || '', profile.countryCode);
                    const personalMobile = parsePhoneWithCountryCode(profile.mobileNumber || '', profile.mobileCountryCode);
                    setEmployeePhoneCode(workPhone.code);
                    setEmployeeMobileCode(personalMobile.code);
                    setEmployeeData({
                        fullName: profile.fullName || '',
                        email: profile.email || '',
                        phone: workPhone.number ? formatPhoneNumber(workPhone.number) : '',
                        department: profile.department || '',
                        sex: profile.sex ?? 0,
                    });
                    setEmployeeFirstName(profile.firstName || '');
                    setEmployeeLastName(profile.lastName || '');
                    setEmployeeMobileNumber(personalMobile.number ? formatPhoneNumber(personalMobile.number) : '');
                    // Employee timezone comes from their shelter — update user context so useTimezone() stays correct
                    if (profile.timezone && profile.timezone !== userTimezone) {
                        updateUser({ timezone: profile.timezone });
                    }

                    // Set employee profile picture if it exists
                    if (profile.profilePicture) {
                        const pictureData = profile.profilePicture.startsWith('data:')
                            ? profile.profilePicture
                            : `data:image/png;base64,${profile.profilePicture}`;
                        setEmployeeProfilePicture(pictureData);
                    }

                    // Fetch departments for employee
                    try {
                        const deptResponse = await getDepartments(userShelterId ? { shelterId: userShelterId } : {});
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

            // Fetch MFA status separately (applies to all roles)
            try {
                const mfaRes = await getMfaStatus();
                setMfaEnabled(mfaRes.mfaEnabled);
            } catch {
                // non-critical, silently ignore
            }
        };

        fetchProfileData();
    }, [userRole, userEmail, userShelterId, userTimezone, updateUser]);

    const handleAdminProfileUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (user?.role === 'company') {
            if (!companyName.trim()) {
                toast.error('Company name is required');
                return;
            }
            if (!companyAddress.trim()) {
                toast.error('Company address is required');
                return;
            }
        }
        setIsSaving(true);
        try {
            const payload: Parameters<typeof updateAdminProfile>[0] = {
                firstName: adminFirstName,
                lastName: adminLastName,
                mobileNumber: removePhoneFormatting(adminMobileNumber),
                countryCode: adminMobileCode,
                timezone: adminTimezone,
            };
            if (user?.role === 'company') {
                payload.companyName = companyName.trim();
                payload.companyAddress = companyAddress.trim();
            }
            await updateAdminProfile(payload);
            updateUser({
                timezone: adminTimezone,
                ...(user?.role === 'company' ? { companyName: companyName.trim() } : {}),
            });
            toast.success('Profile updated successfully');
        } catch (error: any) {
            toast.error(error.message || 'Failed to update profile');
        } finally {
            setIsSaving(false);
        }
    };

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
                countryCode: shelterPhoneCode,
                state: shelterData.state,
                zipCode: shelterData.zipCode,
                email: shelterData.email,
                billingEmail: shelterData.billingEmail,
                token: shelterData.token,
                customerId: shelterData.customerId,
                dhsid: shelterData.dhsid,
                firstName: shelterFirstName,
                lastName: shelterLastName,
                mobileNumber: removePhoneFormatting(shelterMobileNumber),
                mobileCountryCode: shelterMobileCode,
                timezone: shelterTimezone,
            };

            await updateShelterProfile(updateData);
            updateUser({ timezone: shelterTimezone });
            toast.success('Profile updated successfully');
        } catch (error: any) {
            console.error('Failed to update profile:', error);
            toast.error(error.message || 'Failed to update profile');
        } finally {
            setIsSaving(false);
        }
    };

    // Handle profile image upload
    const handleProfileImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        if (file.size > 5 * 1024 * 1024) { toast.error('File size exceeds 5MB limit.'); return; }
        if (!file.type.startsWith('image/')) { toast.error('Please upload a valid image file'); return; }
        const reader = new FileReader();
        reader.onload = (ev) => {
            const base64 = ev.target?.result as string;
            if (base64) { setCropSrc(base64); setCropTarget('shelterProfileLogo'); }
        };
        reader.onerror = () => toast.error('Failed to read image file');
        reader.readAsDataURL(file);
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
                countryCode: employeePhoneCode,
                department: employeeData.department,
                sex: employeeData.sex,
                firstName: employeeFirstName,
                lastName: employeeLastName,
                mobileNumber: removePhoneFormatting(employeeMobileNumber),
                mobileCountryCode: employeeMobileCode,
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
    const handleEmployeeProfileImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        if (file.size > 5 * 1024 * 1024) { toast.error('File size exceeds 5MB limit.'); return; }
        if (!file.type.startsWith('image/')) { toast.error('Please upload a valid image file'); return; }
        const reader = new FileReader();
        reader.onload = (ev) => {
            const base64 = ev.target?.result as string;
            if (base64) { setCropSrc(base64); setCropTarget('employeePicture'); }
        };
        reader.onerror = () => toast.error('Failed to read image file');
        reader.readAsDataURL(file);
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
    const handleAdminProfileImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        if (file.size > 5 * 1024 * 1024) { toast.error('File size exceeds 5MB limit.'); return; }
        if (!file.type.startsWith('image/')) { toast.error('Please upload a valid image file'); return; }
        const reader = new FileReader();
        reader.onload = (ev) => {
            const base64 = ev.target?.result as string;
            if (base64) { setCropSrc(base64); setCropTarget('adminPicture'); }
        };
        reader.onerror = () => toast.error('Failed to read image file');
        reader.readAsDataURL(file);
    };

    const handleCompanyProfileImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        if (file.size > 5 * 1024 * 1024) { toast.error('File size exceeds 5MB limit.'); return; }
        if (!file.type.startsWith('image/')) { toast.error('Please upload a valid image file'); return; }
        const reader = new FileReader();
        reader.onload = (ev) => {
            const base64 = ev.target?.result as string;
            if (base64) { setCropSrc(base64); setCropTarget('companyPicture'); }
        };
        reader.onerror = () => toast.error('Failed to read image file');
        reader.readAsDataURL(file);
    };

    // Handle shelter logo upload
    const handleShelterLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        e.target.value = '';
        if (file.size > 5 * 1024 * 1024) { toast.error('File size exceeds 5MB limit.'); return; }
        if (!file.type.startsWith('image/')) { toast.error('Please upload a valid image file'); return; }
        if (!user?.shelterId) { toast.error('Shelter ID is required. Please refresh the page or contact support.'); return; }
        const reader = new FileReader();
        reader.onload = (ev) => {
            const base64 = ev.target?.result as string;
            if (base64) { setCropSrc(base64); setCropTarget('shelterLogo'); }
        };
        reader.onerror = () => toast.error('Failed to read image file');
        reader.readAsDataURL(file);
    };

    // Handle crop completion — routes cropped image to the right upload flow
    const handleCropDone = async (cropped: string) => {
        const base64Data = cropped.includes(',') ? cropped.split(',')[1] : cropped;
        setCropSrc(null);

        if (cropTarget === 'adminPicture') {
            setCropTarget(null);
            setIsUploadingAdminPicture(true);
            try {
                const response = await uploadAdminLogo(base64Data);
                if (response.error) { toast.error(response.error); }
                else {
                    setAdminProfilePicture(cropped);
                    if (typeof window !== 'undefined') localStorage.setItem('admin_profile_picture', cropped);
                    toast.success('Profile image updated successfully!');
                }
            } catch (error: any) {
                toast.error(error.message || 'Failed to upload profile image');
            } finally {
                setIsUploadingAdminPicture(false);
            }

        } else if (cropTarget === 'companyPicture') {
            setCropTarget(null);
            setIsUploadingAdminPicture(true);
            try {
                await updateAdminProfile({ profilePicture: base64Data });
                setCompanyProfilePicture(cropped);
                if (typeof window !== 'undefined') localStorage.setItem('company_profile_picture', cropped);
                window.dispatchEvent(new CustomEvent('logo-updated', { detail: { url: cropped } }));
                toast.success('Profile image updated successfully!');
            } catch (error: any) {
                toast.error(error.message || 'Failed to upload profile image');
            } finally {
                setIsUploadingAdminPicture(false);
            }

        } else if (cropTarget === 'shelterProfileLogo') {
            setCropTarget(null);
            setIsUploadingLogo(true);
            try {
                await updateShelterProfile({ profileLogo: base64Data });
                setProfileLogo(cropped);
                if (typeof window !== 'undefined') localStorage.setItem('shelter_profile_logo', cropped);
                toast.success('Profile image updated successfully!');
            } catch (error: any) {
                toast.error(error.message || 'Failed to update profile image');
            } finally {
                setIsUploadingLogo(false);
            }

        } else if (cropTarget === 'shelterLogo') {
            setCropTarget(null);
            if (!user?.shelterId) { toast.error('Shelter ID is required.'); return; }
            setIsUploadingShelterLogo(true);
            try {
                const response = await uploadShelterLogo(base64Data, user.shelterId);
                if (response.error) { toast.error(response.error); }
                else {
                    const freshUrl = response.data?.logo || cropped;
                    setShelterLogo(freshUrl);
                    if (typeof window !== 'undefined') {
                        localStorage.setItem('shelter_logo', freshUrl);
                        window.dispatchEvent(new CustomEvent('logo-updated', { detail: { url: freshUrl } }));
                    }
                    toast.success('Logo uploaded successfully!');
                }
            } catch (error: any) {
                toast.error(error.message || 'Failed to upload logo');
            } finally {
                setIsUploadingShelterLogo(false);
            }

        } else if (cropTarget === 'employeePicture') {
            setCropTarget(null);
            setIsUploadingEmployeePicture(true);
            try {
                await updateEmployeeProfile({ profilePicture: base64Data });
                setEmployeeProfilePicture(cropped);
                if (typeof window !== 'undefined') localStorage.setItem('employee_profile_picture', cropped);
                toast.success('Profile image updated successfully!');
            } catch (error: any) {
                toast.error(error.message || 'Failed to update profile image');
            } finally {
                setIsUploadingEmployeePicture(false);
            }
        } else {
            setCropTarget(null);
        }
    };

    const handleCropCancel = () => {
        setCropSrc(null);
        setCropTarget(null);
    };

    // Handle MFA toggle
    const handleMfaToggle = async (enabled: boolean) => {
        setIsUpdatingMfa(true);
        try {
            const res = await updateMfaStatus(enabled);
            setMfaEnabled(res.mfaEnabled);
            toast.success(res.message);
        } catch (error: any) {
            toast.error(error.message || 'Failed to update MFA settings');
        } finally {
            setIsUpdatingMfa(false);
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
        <>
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

                                {/* Personal Info fields inside password form — submitted together */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 pb-2 border-t border-gray-100 dark:border-gray-700">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">First Name</label>
                                        <input
                                            type="text"
                                            value={adminFirstName}
                                            onChange={(e) => setAdminFirstName(filterNumbersFromName(e.target.value))}
                                            placeholder="Enter first name"
                                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Last Name</label>
                                        <input
                                            type="text"
                                            value={adminLastName}
                                            onChange={(e) => setAdminLastName(filterNumbersFromName(e.target.value))}
                                            placeholder="Enter last name"
                                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Mobile Number</label>
                                        <PhoneCountryInput
                                            countryCode={adminMobileCode}
                                            phone={adminMobileNumber}
                                            onCountryCodeChange={setAdminMobileCode}
                                            onPhoneChange={setAdminMobileNumber}
                                            placeholder="Enter mobile number"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Timezone</label>
                                        <select
                                            value={adminTimezone}
                                            onChange={(e) => setAdminTimezone(e.target.value)}
                                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        >
                                            {TIMEZONE_LIST.map((tz) => (
                                                <option key={tz.value} value={tz.value}>{tz.label}</option>
                                            ))}
                                        </select>
                                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                            All dates and times in the app will be displayed in this timezone.
                                        </p>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleAdminProfileUpdate}
                                    disabled={isSaving}
                                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {isSaving ? 'Saving...' : 'Update Profile'}
                                </button>

                                <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                                    <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Change Password</h3>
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
                                        className={`w-full px-4 py-2 border rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent ${adminConfirmPassword && adminPassword !== adminConfirmPassword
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

                {/* Company Profile */}
                {user.role === 'company' && (
                    <>
                        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">Company Profile</h2>

                            <div className="mb-6 pb-6 border-b border-gray-200 dark:border-gray-700">
                                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                                    Profile Picture
                                </label>
                                <div className="flex items-center gap-4">
                                    {companyProfilePicture ? (
                                        <div className="relative w-[250px] h-[250px] shrink-0">
                                            <img
                                                src={companyProfilePicture}
                                                alt="Company Profile"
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
                                            onChange={handleCompanyProfileImageUpload}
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
                                            Upload your company profile picture (Max 5MB). Supported formats: JPG, PNG, GIF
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

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 pb-2 border-t border-gray-100 dark:border-gray-700">
                                    <div className="md:col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Company Name</label>
                                        <input
                                            type="text"
                                            value={companyName}
                                            onChange={(e) => setCompanyName(e.target.value)}
                                            placeholder="Enter company name"
                                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        />
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Company Address</label>
                                        <textarea
                                            value={companyAddress}
                                            onChange={(e) => setCompanyAddress(e.target.value)}
                                            placeholder="Enter company address"
                                            rows={3}
                                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">First Name</label>
                                        <input
                                            type="text"
                                            value={adminFirstName}
                                            onChange={(e) => setAdminFirstName(filterNumbersFromName(e.target.value))}
                                            placeholder="Enter first name"
                                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Last Name</label>
                                        <input
                                            type="text"
                                            value={adminLastName}
                                            onChange={(e) => setAdminLastName(filterNumbersFromName(e.target.value))}
                                            placeholder="Enter last name"
                                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Mobile Number</label>
                                        <PhoneCountryInput
                                            countryCode={adminMobileCode}
                                            phone={adminMobileNumber}
                                            onCountryCodeChange={setAdminMobileCode}
                                            onPhoneChange={setAdminMobileNumber}
                                            placeholder="Enter mobile number"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Timezone</label>
                                        <select
                                            value={adminTimezone}
                                            onChange={(e) => setAdminTimezone(e.target.value)}
                                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        >
                                            {TIMEZONE_LIST.map((tz) => (
                                                <option key={`company-${tz.value}`} value={tz.value}>{tz.label}</option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={handleAdminProfileUpdate}
                                    disabled={isSaving}
                                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {isSaving ? 'Saving...' : 'Update Profile'}
                                </button>

                                <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
                                    <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-4">Change Password</h3>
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
                                        className={`w-full px-4 py-2 border rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent ${adminConfirmPassword && adminPassword !== adminConfirmPassword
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
                                        <PhoneCountryInput
                                            countryCode={shelterPhoneCode}
                                            phone={shelterData.phone || ''}
                                            onCountryCodeChange={setShelterPhoneCode}
                                            onPhoneChange={(phone) => setShelterData({ ...shelterData, phone })}
                                            placeholder="Enter phone number"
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
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">First Name</label>
                                        <input
                                            type="text"
                                            value={shelterFirstName}
                                            onChange={(e) => setShelterFirstName(filterNumbersFromName(e.target.value))}
                                            placeholder="Enter first name"
                                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Last Name</label>
                                        <input
                                            type="text"
                                            value={shelterLastName}
                                            onChange={(e) => setShelterLastName(filterNumbersFromName(e.target.value))}
                                            placeholder="Enter last name"
                                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Mobile Number</label>
                                        <PhoneCountryInput
                                            countryCode={shelterMobileCode}
                                            phone={shelterMobileNumber}
                                            onCountryCodeChange={setShelterMobileCode}
                                            onPhoneChange={setShelterMobileNumber}
                                            placeholder="Enter mobile number"
                                        />
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Timezone</label>
                                        <select
                                            value={shelterTimezone}
                                            onChange={(e) => setShelterTimezone(e.target.value)}
                                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        >
                                            {TIMEZONE_LIST.map((tz) => (
                                                <option key={tz.value} value={tz.value}>{tz.label}</option>
                                            ))}
                                        </select>
                                        <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                                            All dates and times in the app will be displayed in this timezone.
                                        </p>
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
                                        className={`w-full px-4 py-2 border rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent ${shelterConfirmPassword && shelterPassword !== shelterConfirmPassword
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
                                        <PhoneCountryInput
                                            countryCode={employeePhoneCode}
                                            phone={employeeData.phone || ''}
                                            onCountryCodeChange={setEmployeePhoneCode}
                                            onPhoneChange={(phone) => setEmployeeData({ ...employeeData, phone })}
                                            placeholder="Enter phone number"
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
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">First Name</label>
                                        <input
                                            type="text"
                                            value={employeeFirstName}
                                            onChange={(e) => setEmployeeFirstName(filterNumbersFromName(e.target.value))}
                                            placeholder="Enter first name"
                                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Last Name</label>
                                        <input
                                            type="text"
                                            value={employeeLastName}
                                            onChange={(e) => setEmployeeLastName(filterNumbersFromName(e.target.value))}
                                            placeholder="Enter last name"
                                            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Mobile Number</label>
                                        <PhoneCountryInput
                                            countryCode={employeeMobileCode}
                                            phone={employeeMobileNumber}
                                            onCountryCodeChange={setEmployeeMobileCode}
                                            onPhoneChange={setEmployeeMobileNumber}
                                            placeholder="Enter mobile number"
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
                                        className={`w-full px-4 py-2 border rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent ${employeeConfirmPassword && employeePassword !== employeeConfirmPassword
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

                {/* MFA Section — visible to all roles */}
                <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6">
                    <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-1">
                        Two-Factor Authentication (MFA)
                    </h2>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
                        When MFA is enabled, you'll be required to enter a one-time code sent to your email every time you log in.
                        Disabling MFA allows you to log in with just your email and password.
                    </p>

                    <div className="flex items-center justify-between p-4 rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900/40">
                        <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-full ${mfaEnabled ? 'bg-green-100 dark:bg-green-900/30' : 'bg-gray-200 dark:bg-gray-700'}`}>
                                <svg className={`w-5 h-5 ${mfaEnabled ? 'text-green-600 dark:text-green-400' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                </svg>
                            </div>
                            <div>
                                <p className="text-sm font-medium text-gray-900 dark:text-white">
                                    MFA is currently <span className={mfaEnabled ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'}>{mfaEnabled ? 'Enabled' : 'Disabled'}</span>
                                </p>
                                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                                    {mfaEnabled ? 'An OTP is required at each login.' : 'You can log in with email and password only.'}
                                </p>
                            </div>
                        </div>

                        <div className="flex gap-3">
                            {mfaEnabled ? (
                                <button
                                    onClick={() => handleMfaToggle(false)}
                                    disabled={isUpdatingMfa}
                                    className="px-4 py-2 bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-900/20 dark:hover:bg-red-900/30 dark:text-red-400 font-medium text-sm rounded-md border border-red-200 dark:border-red-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {isUpdatingMfa ? 'Updating...' : 'Disable MFA'}
                                </button>
                            ) : (
                                <button
                                    onClick={() => handleMfaToggle(true)}
                                    disabled={isUpdatingMfa}
                                    className="px-4 py-2 bg-green-50 hover:bg-green-100 text-green-700 dark:bg-green-900/20 dark:hover:bg-green-900/30 dark:text-green-400 font-medium text-sm rounded-md border border-green-200 dark:border-green-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {isUpdatingMfa ? 'Updating...' : 'Enable MFA'}
                                </button>
                            )}
                        </div>
                    </div>

                    {!mfaEnabled && (
                        <div className="mt-4 flex items-start gap-2 p-3 rounded-md bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800">
                            <svg className="w-4 h-4 text-yellow-600 dark:text-yellow-400 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                            </svg>
                            <p className="text-xs text-yellow-700 dark:text-yellow-400">
                                <strong>Security notice:</strong> With MFA disabled, your account is protected only by your password.
                                We recommend keeping MFA enabled for maximum security.
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* Crop Modal */}
            <Modal
                isOpen={!!cropSrc}
                onClose={handleCropCancel}
                title="Crop Image"
                description="Adjust the crop area and click Apply Crop."
                maxWidth="lg"
                accent="blue"
            >
                {cropSrc && (
                    <ImageCropper
                        imageSrc={cropSrc}
                        aspectRatio={1}
                        maxOutputPx={500}
                        onCrop={handleCropDone}
                        onCancel={handleCropCancel}
                    />
                )}
            </Modal>
        </>
    );
}
