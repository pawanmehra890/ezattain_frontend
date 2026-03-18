'use client';

import React, { useState, useEffect } from 'react';
import { getAdminLogo, uploadAdminLogo, getShelterLogo, uploadShelterLogo, getAllLogos, type LogoResponse } from '@/lib/api/logos';
import { getShelters, type Shelter } from '@/lib/api/shelters';
import { useAuth } from '@/contexts/AuthContext';
import { getPermissions } from '@/lib/permissions';
import toast from 'react-hot-toast';
import Modal from '@/components/Modal';

export default function LogosPage() {
  const { user } = useAuth();
  const permissions = getPermissions(user);
  const [adminLogo, setAdminLogo] = useState<string | null>(null);
  const [shelterLogo, setShelterLogo] = useState<string | null>(null);
  const [isLoadingAdmin, setIsLoadingAdmin] = useState(false);
  const [isLoadingShelter, setIsLoadingShelter] = useState(false);
  const [isUploadingAdmin, setIsUploadingAdmin] = useState(false);
  const [isUploadingShelter, setIsUploadingShelter] = useState(false);
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [selectedShelterId, setSelectedShelterId] = useState<string>('');

  const isAdmin = user?.role === 'admin';
  const isShelter = user?.role === 'shelter';

  // Fetch shelters on mount (for admin and shelter users)
  useEffect(() => {
    const fetchShelters = async () => {
      try {
        // First, try to use shelterId directly from user object
        if (isShelter && user?.shelterId) {
          setSelectedShelterId(user.shelterId);
        }

        const response = await getShelters({ noPagination: true });
        if (response.error) {
          console.error('Failed to fetch shelters:', response.error);
          // If we have shelterId from user, we can still proceed
          if (isShelter && user?.shelterId) {
            // Try to fetch logo directly
            fetchShelterLogo(user.shelterId);
          }
        } else if (response.data?.data) {
          const sheltersData: Shelter[] = Array.isArray(response.data.data) ? response.data.data as Shelter[] : [response.data.data as Shelter];
          setShelters(sheltersData);

          // For shelter users, prioritize shelterId from user object
          if (isShelter) {
            let shelterToUse: Shelter | undefined;

            // First, try to find by shelterId from user object
            if (user?.shelterId) {
              shelterToUse = sheltersData.find(s => s._id === user.shelterId);
              if (shelterToUse) {
                setSelectedShelterId(shelterToUse._id);
                if (shelterToUse.logo) {
                  setShelterLogo(shelterToUse.logo);
                }
              }
            }

            // If not found by ID, try matching by name
            if (!shelterToUse && user?.name) {
              const userShelter = sheltersData.find(
                (shelter) => shelter.name.toLowerCase() === user.name.toLowerCase()
              );

              if (userShelter?._id) {
                setSelectedShelterId(userShelter._id);
                if (userShelter.logo) {
                  setShelterLogo(userShelter.logo);
                }
              } else {
                console.warn('Could not find matching shelter for user:', user.name);
              }
            }
          }
        }
      } catch (error) {
        console.error('Error fetching shelters:', error);
        // If we have shelterId from user, we can still proceed
        if (isShelter && user?.shelterId) {
          fetchShelterLogo(user.shelterId);
        }
      }
    };

    if (isAdmin || isShelter) {
      fetchShelters();
    }
  }, [isAdmin, isShelter, user?.name, user?.shelterId]);

  // Fetch logos on mount
  useEffect(() => {
    if (isAdmin) {
      fetchAllLogos();
    } else if (isShelter) {
      // Fetch admin logo for shelter users
      fetchAdminLogo();

      // Use shelterId from user object or selectedShelterId
      const shelterIdToUse = user?.shelterId || selectedShelterId;
      if (shelterIdToUse) {
        // First check if shelter data has logo
        const shelter = shelters.find(s => s._id === shelterIdToUse);
        if (shelter?.logo) {
          setShelterLogo(shelter.logo);
        } else {
          // If not in shelter data, fetch from API
          fetchShelterLogo(shelterIdToUse);
        }
      }
    }
  }, [isAdmin, isShelter, selectedShelterId, shelters, user?.shelterId]);

  // Fetch shelter logo when admin selects a shelter
  useEffect(() => {
    if (isAdmin && selectedShelterId) {
      fetchShelterLogo(selectedShelterId);
    } else if (isAdmin && !selectedShelterId) {
      // Clear shelter logo when no shelter is selected
      setShelterLogo(null);
    }
  }, [isAdmin, selectedShelterId]);

  const fetchAllLogos = async () => {
    setIsLoadingAdmin(true);
    try {
      const response = await getAllLogos();
      if (response.error) {
        toast.error(response.error);
      } else if (response.data) {
        // Handle new API response format: { adminLogo: "...", shelterLogo: null }
        if (response.data.adminLogo) {
          setAdminLogo(response.data.adminLogo);
        } else if (response.data.admin?.logo) {
          setAdminLogo(response.data.admin.logo);
        } else if (response.data.admin?.file) {
          setAdminLogo(response.data.admin.file);
        }
        // Note: Shelter logo is not shown for admin users anymore
      }
    } catch (error) {
      toast.error('Failed to fetch logos');
    } finally {
      setIsLoadingAdmin(false);
    }
  };

  const fetchAdminLogo = async () => {
    setIsLoadingAdmin(true);
    try {
      const response = await getAdminLogo();
      if (response.error) {
        // If no logo exists, that's okay
        if (!response.error.includes('404') && !response.error.includes('not found')) {
          toast.error(response.error);
        }
      } else if (response.data) {
        // Handle URL or base64 format
        if (response.data.logo) {
          setAdminLogo(response.data.logo);
        } else if (response.data.file) {
          setAdminLogo(response.data.file);
        }
      }
    } catch (error) {
      console.error('Failed to fetch admin logo:', error);
    } finally {
      setIsLoadingAdmin(false);
    }
  };

  const fetchShelterLogo = async (shelterId?: string) => {
    setIsLoadingShelter(true);
    try {
      const shelterIdToUse = shelterId || selectedShelterId;

      // First, check if the shelter data already has a logo
      const shelter = shelters.find(s => s._id === shelterIdToUse);
      if (shelter?.logo) {
        setShelterLogo(shelter.logo);
        setIsLoadingShelter(false);
        return;
      }

      // If not in shelter data, try fetching from the API
      const response = await getShelterLogo(shelterIdToUse);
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

    // Validate file size (max 2MB for shelter)
    const maxSize = type === 'shelter' ? 2 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxSize) {
      const sizeLimit = type === 'shelter' ? '2MB' : '5MB';
      toast.error(`File size exceeds ${sizeLimit} limit. Please upload a smaller image.`);
      return;
    }

    // Check image dimensions for shelter (max 250x250px)
    if (type === 'shelter') {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(objectUrl);

        if (img.width > 250 || img.height > 250) {
          toast.error('Image dimensions exceed 250x250 pixels. Please upload a smaller image.');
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

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        toast.error('Failed to load image for validation');
      };

      img.src = objectUrl;
    } else {
      // For admin logo, no dimension check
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
    }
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
      // For shelter logo, use shelterId from user object or selectedShelterId
      const shelterIdToUse = user?.shelterId || selectedShelterId;

      if (!shelterIdToUse) {
        if (isAdmin) {
          toast.error('Please select a shelter first');
        } else {
          toast.error('Shelter ID is required. Please refresh the page or contact support.');
        }
        return;
      }

      setIsUploadingShelter(true);
      try {
        const response = await uploadShelterLogo(base64String, shelterIdToUse);
        if (response.error) {
          toast.error(response.error);
        } else {
          toast.success('Shelter logo uploaded successfully');
          setShelterLogo(base64String);
          // Update selectedShelterId if it wasn't set
          if (!selectedShelterId && shelterIdToUse) {
            setSelectedShelterId(shelterIdToUse);
          }
          // Update the shelter in the list if it exists
          setShelters(prev => prev.map(s =>
            s._id === shelterIdToUse ? { ...s, logo: base64String } : s
          ));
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


      <div className={`grid gap-6 ${isAdmin ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 md:grid-cols-2'}`}>
        {/* Admin Logo Section - For Admin and Shelter Users */}
        {/* {(isAdmin || isShelter) && (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
              Admin Report Logo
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
        )} */}

        {/* Facility Logo Section - For Admin Only (Shelter users manage logo from Profile page) */}
        {isAdmin && (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
              Facility Logo
            </h2>

            {/* Shelter Dropdown for Admin */}
            {isAdmin && (
              <>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Select Facility <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={selectedShelterId}
                    onChange={(e) => {
                      setSelectedShelterId(e.target.value);
                      setShelterLogo(null); // Clear logo when changing selection
                    }}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  >
                    <option value="">-- Select a shelter --</option>
                    {shelters.map((shelter) => (
                      <option key={shelter._id} value={shelter._id}>
                        {shelter.name} {shelter.code ? `(${shelter.code})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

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
                      alt="Facility Logo"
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
                    disabled={isUploadingShelter || (!selectedShelterId && !user?.shelterId)}
                    className="block w-full text-sm text-gray-500 dark:text-gray-400
                      file:mr-4 file:py-2 file:px-4
                      file:rounded-md file:border-0
                      file:text-sm file:font-semibold
                      file:bg-blue-50 file:text-blue-700
                      hover:file:bg-blue-100
                      dark:file:bg-blue-900 dark:file:text-blue-300
                      cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                    Upload a logo image (Max 2MB, Max 250x250 pixels). Supported formats: JPG, PNG, GIF
                  </p>
                </label>
                {!selectedShelterId && !user?.shelterId && (
                  <p className="mt-2 text-sm text-yellow-600 dark:text-yellow-400">
                    {isAdmin ? 'Please select a shelter first' : 'Please wait while your shelter is being loaded...'}
                  </p>
                )}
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
