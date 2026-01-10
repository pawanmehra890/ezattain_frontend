'use client';

import React, { useState, useEffect } from 'react';
import { getAdminLogo, uploadAdminLogo, getShelterLogo, uploadShelterLogo, getAllLogos, type LogoResponse } from '@/lib/api/logos';
import { useAuth } from '@/contexts/AuthContext';
import toast from 'react-hot-toast';

export default function LogosPage() {
  const { user } = useAuth();
  const [adminLogo, setAdminLogo] = useState<string | null>(null);
  const [shelterLogo, setShelterLogo] = useState<string | null>(null);
  const [isLoadingAdmin, setIsLoadingAdmin] = useState(false);
  const [isLoadingShelter, setIsLoadingShelter] = useState(false);
  const [isUploadingAdmin, setIsUploadingAdmin] = useState(false);
  const [isUploadingShelter, setIsUploadingShelter] = useState(false);

  const isAdmin = user?.role === 'admin';
  const isShelter = user?.role === 'shelter';

  // Fetch logos on mount
  useEffect(() => {
    if (isAdmin) {
      fetchAllLogos();
    } else if (isShelter) {
      fetchShelterLogo();
    }
  }, [isAdmin, isShelter]);

  const fetchAllLogos = async () => {
    setIsLoadingAdmin(true);
    try {
      const response = await getAllLogos();
      if (response.error) {
        toast.error(response.error);
      } else if (response.data) {
        // Handle admin logo (can be URL or base64)
        if (response.data.admin?.logo) {
          setAdminLogo(response.data.admin.logo);
        } else if (response.data.admin?.file) {
          setAdminLogo(response.data.admin.file);
        }
        // Handle shelter logo (can be URL or base64)
        if (response.data.shelter?.logo) {
          setShelterLogo(response.data.shelter.logo);
        } else if (response.data.shelter?.file) {
          setShelterLogo(response.data.shelter.file);
        }
      }
    } catch (error) {
      toast.error('Failed to fetch logos');
    } finally {
      setIsLoadingAdmin(false);
    }
  };

  const fetchShelterLogo = async () => {
    setIsLoadingShelter(true);
    try {
      const response = await getShelterLogo();
      if (response.error) {
        // If no logo exists, that's okay
        if (response.error.includes('404') || response.error.includes('not found')) {
          setShelterLogo(null);
        } else {
          toast.error(response.error);
        }
      } else if (response.data) {
        // Handle URL or base64 format
        if (response.data.logo) {
          setShelterLogo(response.data.logo);
        } else if (response.data.file) {
          setShelterLogo(response.data.file);
        }
      }
    } catch (error) {
      setShelterLogo(null);
    } finally {
      setIsLoadingShelter(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'admin' | 'shelter') => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File size must be less than 5MB');
      return;
    }

    // Convert to base64
    const reader = new FileReader();
    reader.onload = (event) => {
      const base64String = event.target?.result as string;
      if (base64String) {
        handleUpload(base64String, type);
      }
    };
    reader.onerror = () => {
      toast.error('Failed to read file');
    };
    reader.readAsDataURL(file);
  };

  const handleUpload = async (base64String: string, type: 'admin' | 'shelter') => {
    if (type === 'admin') {
      setIsUploadingAdmin(true);
      try {
        const response = await uploadAdminLogo(base64String);
        if (response.error) {
          toast.error(response.error);
        } else {
          toast.success('Admin logo uploaded successfully');
          setAdminLogo(base64String);
        }
      } catch (error) {
        toast.error('Failed to upload admin logo');
      } finally {
        setIsUploadingAdmin(false);
      }
    } else {
      setIsUploadingShelter(true);
      try {
        const response = await uploadShelterLogo(base64String);
        if (response.error) {
          toast.error(response.error);
        } else {
          toast.success('Shelter logo uploaded successfully');
          setShelterLogo(base64String);
        }
      } catch (error) {
        toast.error('Failed to upload shelter logo');
      } finally {
        setIsUploadingShelter(false);
      }
    }
  };

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Logo Management</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">
          Upload and manage company logos for PDF reports
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Admin Logo Section */}
        {isAdmin && (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
              Admin Logo
            </h2>
            
            {isLoadingAdmin ? (
              <div className="flex items-center justify-center h-48">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
              </div>
            ) : (
              <>
                <div className="mb-4 flex items-center justify-center h-48 bg-gray-100 dark:bg-gray-700 rounded-lg">
                  {adminLogo ? (
                    <img
                      src={adminLogo}
                      alt="Admin Logo"
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <div className="text-gray-400 dark:text-gray-500 text-center">
                      <svg
                        className="mx-auto h-12 w-12 mb-2"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                      <p>No logo uploaded</p>
                    </div>
                  )}
                </div>

                <label className="block">
                  <span className="sr-only">Choose admin logo file</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileSelect(e, 'admin')}
                    disabled={isUploadingAdmin}
                    className="block w-full text-sm text-gray-500 dark:text-gray-400
                      file:mr-4 file:py-2 file:px-4
                      file:rounded-md file:border-0
                      file:text-sm file:font-semibold
                      file:bg-blue-50 file:text-blue-700
                      hover:file:bg-blue-100
                      dark:file:bg-blue-900 dark:file:text-blue-300
                      cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </label>
                {isUploadingAdmin && (
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                    Uploading...
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {/* Shelter Logo Section */}
        {(isAdmin || isShelter) && (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
              Shelter Logo
            </h2>
            
            {isLoadingShelter ? (
              <div className="flex items-center justify-center h-48">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
              </div>
            ) : (
              <>
                <div className="mb-4 flex items-center justify-center h-48 bg-gray-100 dark:bg-gray-700 rounded-lg">
                  {shelterLogo ? (
                    <img
                      src={shelterLogo}
                      alt="Shelter Logo"
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <div className="text-gray-400 dark:text-gray-500 text-center">
                      <svg
                        className="mx-auto h-12 w-12 mb-2"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                        />
                      </svg>
                      <p>No logo uploaded</p>
                    </div>
                  )}
                </div>

                <label className="block">
                  <span className="sr-only">Choose shelter logo file</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileSelect(e, 'shelter')}
                    disabled={isUploadingShelter}
                    className="block w-full text-sm text-gray-500 dark:text-gray-400
                      file:mr-4 file:py-2 file:px-4
                      file:rounded-md file:border-0
                      file:text-sm file:font-semibold
                      file:bg-blue-50 file:text-blue-700
                      hover:file:bg-blue-100
                      dark:file:bg-blue-900 dark:file:text-blue-300
                      cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                </label>
                {isUploadingShelter && (
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                    Uploading...
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
