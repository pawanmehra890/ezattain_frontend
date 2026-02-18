'use client';

import React, { useState, useEffect } from 'react';
import { getAdminLogo, uploadAdminLogo, getFacilityLogo, uploadFacilityLogo, getAllLogos, type LogoResponse } from '@/lib/api/logos';
import { getFacilities, type Facility } from '@/lib/api/facilities';
import { getOrganisations, createOrganisation, updateOrganisation, deleteOrganisation, uploadOrganisationLogo, type Organisation } from '@/lib/api/organisations';
import { useAuth } from '@/contexts/AuthContext';
import toast from 'react-hot-toast';
import Modal from '@/components/Modal';

export default function LogosPage() {
  const { user } = useAuth();
  const [adminLogo, setAdminLogo] = useState<string | null>(null);
  const [facilityLogo, setFacilityLogo] = useState<string | null>(null);
  const [isLoadingAdmin, setIsLoadingAdmin] = useState(false);
  const [isLoadingFacility, setIsLoadingFacility] = useState(false);
  const [isUploadingAdmin, setIsUploadingAdmin] = useState(false);
  const [isUploadingFacility, setIsUploadingFacility] = useState(false);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [selectedFacilityId, setSelectedFacilityId] = useState<string>('');
  const [organisations, setOrganisations] = useState<Organisation[]>([]);
  const [isLoadingOrganisations, setIsLoadingOrganisations] = useState(false);
  const [isUploadingOrganisation, setIsUploadingOrganisation] = useState(false);
  const [isOrganisationModalOpen, setIsOrganisationModalOpen] = useState(false);
  const [isSubmittingOrganisation, setIsSubmittingOrganisation] = useState(false);
  const [editingOrganisation, setEditingOrganisation] = useState<Organisation | null>(null);
  const [isDeletingOrganisation, setIsDeletingOrganisation] = useState<string | null>(null);
  const [newOrganisation, setNewOrganisation] = useState({
    name: '',
    country: '',
    state: '',
    logo: '',
  });

  const isAdmin = user?.role === 'admin';
  const isFacility = user?.role === 'facility';

  // Set facilityId immediately from user object if available
  useEffect(() => {
    if (isFacility && user?.facilityId && !selectedFacilityId) {
      setSelectedFacilityId(user.facilityId);
    }
  }, [isFacility, user?.facilityId]);

  // Fetch organisations on mount (for admin only)
  useEffect(() => {
    const fetchOrganisations = async () => {
      if (!isAdmin) return;
      setIsLoadingOrganisations(true);
      try {
        const response = await getOrganisations();
        if (response.error) {
          console.error('Failed to fetch organisations:', response.error);
        } else if (response.data?.data) {
          setOrganisations(response.data.data);
        }
      } catch (error) {
        console.error('Error fetching organisations:', error);
      } finally {
        setIsLoadingOrganisations(false);
      }
    };

    if (isAdmin) {
      fetchOrganisations();
    }
  }, [isAdmin]);

  // Fetch facilities on mount (for admin and facility users)
  useEffect(() => {
    const fetchFacilities = async () => {
      try {
        // First, try to use facilityId directly from user object
        if (isFacility && user?.facilityId) {
          setSelectedFacilityId(user.facilityId);
        }

        const response = await getFacilities();
        if (response.error) {
          console.error('Failed to fetch facilities:', response.error);
          // If we have facilityId from user, we can still proceed
          if (isFacility && user?.facilityId) {
            // Try to fetch logo directly
            fetchFacilityLogo(user.facilityId);
          }
        } else if (response.data?.data) {
          const facilitiesData = Array.isArray(response.data.data) ? response.data.data : [response.data.data];
          setFacilities(facilitiesData);

          // For facility users, prioritize facilityId from user object
          if (isFacility) {
            let facilityToUse: Facility | undefined;

            // First, try to find by facilityId from user object
            if (user?.facilityId) {
              facilityToUse = facilitiesData.find(s => s._id === user.facilityId);
              if (facilityToUse) {
                setSelectedFacilityId(facilityToUse._id);
                if (facilityToUse.logo) {
                  setFacilityLogo(facilityToUse.logo);
                }
              }
            }

            // If not found by ID, try matching by name
            if (!facilityToUse && user?.name) {
              const userFacility = facilitiesData.find(
                (facility) => facility.name.toLowerCase() === user.name.toLowerCase()
              );

              if (userFacility?._id) {
                setSelectedFacilityId(userFacility._id);
                if (userFacility.logo) {
                  setFacilityLogo(userFacility.logo);
                }
              } else {
                console.warn('Could not find matching facility for user:', user.name);
              }
            }
          }
        }
      } catch (error) {
        console.error('Error fetching facilities:', error);
        // If we have facilityId from user, we can still proceed
        if (isFacility && user?.facilityId) {
          fetchFacilityLogo(user.facilityId);
        }
      }
    };

    if (isAdmin || isFacility) {
      fetchFacilities();
    }
  }, [isAdmin, isFacility, user?.name, user?.facilityId]);

  // Fetch logos on mount
  useEffect(() => {
    if (isAdmin) {
      fetchAllLogos();
    } else if (isFacility) {
      // Fetch admin logo for facility users
      fetchAdminLogo();

      // Use facilityId from user object or selectedFacilityId
      const facilityIdToUse = user?.facilityId || selectedFacilityId;
      if (facilityIdToUse) {
        // First check if facility data has logo
        const facility = facilities.find(s => s._id === facilityIdToUse);
        if (facility?.logo) {
          setFacilityLogo(facility.logo);
        } else {
          // If not in facility data, fetch from API
          fetchFacilityLogo(facilityIdToUse);
        }
      }
    }
  }, [isAdmin, isFacility, selectedFacilityId, facilities, user?.facilityId]);

  // Fetch facility logo when admin selects a facility
  useEffect(() => {
    if (isAdmin && selectedFacilityId) {
      fetchFacilityLogo(selectedFacilityId);
    } else if (isAdmin && !selectedFacilityId) {
      // Clear facility logo when no facility is selected
      setFacilityLogo(null);
    }
  }, [isAdmin, selectedFacilityId]);

  const fetchAllLogos = async () => {
    setIsLoadingAdmin(true);
    try {
      const response = await getAllLogos();
      if (response.error) {
        toast.error(response.error);
      } else if (response.data) {
        // Handle new API response format: { adminLogo: "...", facilityLogo: null }
        if (response.data.adminLogo) {
          setAdminLogo(response.data.adminLogo);
        } else if (response.data.admin?.logo) {
          setAdminLogo(response.data.admin.logo);
        } else if (response.data.admin?.file) {
          setAdminLogo(response.data.admin.file);
        }
        // Note: Facility logo is not shown for admin users anymore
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

  const fetchFacilityLogo = async (facilityId?: string) => {
    setIsLoadingFacility(true);
    try {
      const facilityIdToUse = facilityId || selectedFacilityId;

      // First, check if the facility data already has a logo
      const facility = facilities.find(s => s._id === facilityIdToUse);
      if (facility?.logo) {
        setFacilityLogo(facility.logo);
        setIsLoadingFacility(false);
        return;
      }

      // If not in facility data, try fetching from the API
      const response = await getFacilityLogo(facilityIdToUse);
      if (response.error) {
        // If no logo exists, that's okay
        if (response.error.includes('404') || response.error.includes('not found')) {
          setFacilityLogo(null);
        } else {
          toast.error(response.error);
        }
      } else if (response.data) {
        // Handle URL or base64 format
        if (response.data.logo) {
          setFacilityLogo(response.data.logo);
        } else if (response.data.file) {
          setFacilityLogo(response.data.file);
        }
      }
    } catch (error) {
      setFacilityLogo(null);
    } finally {
      setIsLoadingFacility(false);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>, type: 'admin' | 'facility' | 'organisation') => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file');
      return;
    }

    // Validate file size (max 2MB for facility and organisation)
    const maxSize = (type === 'facility' || type === 'organisation') ? 2 * 1024 * 1024 : 5 * 1024 * 1024;
    if (file.size > maxSize) {
      const sizeLimit = (type === 'facility' || type === 'organisation') ? '2MB' : '5MB';
      toast.error(`File size exceeds ${sizeLimit} limit. Please upload a smaller image.`);
      return;
    }

    // Check image dimensions for facility and organisation (max 250x250px)
    if (type === 'facility' || type === 'organisation') {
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

  const handleUpload = async (base64String: string, type: 'admin' | 'facility' | 'organisation', organisationId?: string) => {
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
    } else if (type === 'organisation') {
      if (!organisationId) {
        toast.error('Organisation ID is required');
        return;
      }
      setIsUploadingOrganisation(true);
      try {
        const response = await uploadOrganisationLogo(base64String, organisationId);
        if (response.error) {
          toast.error(response.error);
        } else {
          toast.success('Organisation logo uploaded successfully');
          // Refresh organisations list
          const orgResponse = await getOrganisations();
          if (orgResponse.data?.data) {
            setOrganisations(orgResponse.data.data);
          }
        }
      } catch (error) {
        toast.error('Failed to upload organisation logo');
      } finally {
        setIsUploadingOrganisation(false);
      }
    } else {
      // For facility logo, use facilityId from user object or selectedFacilityId
      const facilityIdToUse = user?.facilityId || selectedFacilityId;

      if (!facilityIdToUse) {
        if (isAdmin) {
          toast.error('Please select a facility first');
        } else {
          toast.error('Facility ID is required. Please refresh the page or contact support.');
        }
        return;
      }

      setIsUploadingFacility(true);
      try {
        const response = await uploadFacilityLogo(base64String, facilityIdToUse);
        if (response.error) {
          toast.error(response.error);
        } else {
          toast.success('Facility logo uploaded successfully');
          setFacilityLogo(base64String);
          // Update selectedFacilityId if it wasn't set
          if (!selectedFacilityId && facilityIdToUse) {
            setSelectedFacilityId(facilityIdToUse);
          }
          // Update the facility in the list if it exists
          setFacilities(prev => prev.map(s =>
            s._id === facilityIdToUse ? { ...s, logo: base64String } : s
          ));
        }
      } catch (error) {
        toast.error('Failed to upload facility logo');
      } finally {
        setIsUploadingFacility(false);
      }
    }
  };

  const validateLogoDimensions = (base64String: string): Promise<boolean> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        if (img.width > 250 || img.height > 250) {
          resolve(false);
        } else {
          resolve(true);
        }
      };
      img.onerror = () => {
        resolve(false);
      };
      img.src = base64String;
    });
  };

  const handleCreateOrganisation = async () => {
    if (!newOrganisation.name.trim()) {
      toast.error('Organisation name is required');
      return;
    }

    if (newOrganisation.logo && newOrganisation.logo.trim()) {
      const isValid = await validateLogoDimensions(newOrganisation.logo);
      if (!isValid) {
        toast.error('Logo width exceeds 250px limit. Please upload a smaller image.');
        return;
      }
    }

    setIsSubmittingOrganisation(true);
    try {
      const response = await createOrganisation({
        name: newOrganisation.name,
        country: newOrganisation.country || undefined,
        state: newOrganisation.state || undefined,
        logo: newOrganisation.logo.trim() || undefined,
        isActive: true,
      });

      if (response.error) {
        toast.error(response.error);
      } else {
        toast.success('Organisation created successfully');
        setIsOrganisationModalOpen(false);
        const createdOrgId = response.data?._id;
        setNewOrganisation({ name: '', country: '', state: '', logo: '' });

        // If logo was provided, upload it
        if (createdOrgId && newOrganisation.logo.trim()) {
          try {
            await uploadOrganisationLogo(newOrganisation.logo, createdOrgId);
          } catch (error) {
            console.error('Failed to upload logo:', error);
          }
        }

        // Refresh organisations list
        const orgResponse = await getOrganisations();
        if (orgResponse.data?.data) {
          setOrganisations(orgResponse.data.data);
        }
      }
    } catch (error) {
      toast.error('Failed to create organisation');
    } finally {
      setIsSubmittingOrganisation(false);
    }
  };

  const handleUpdateOrganisation = async () => {
    if (!editingOrganisation) return;
    if (!newOrganisation.name.trim()) {
      toast.error('Organisation name is required');
      return;
    }

    if (newOrganisation.logo && newOrganisation.logo.trim()) {
      const isValid = await validateLogoDimensions(newOrganisation.logo);
      if (!isValid) {
        toast.error('Logo width exceeds 250px limit. Please upload a smaller image.');
        return;
      }
    }

    setIsSubmittingOrganisation(true);
    try {
      const response = await updateOrganisation(editingOrganisation._id, {
        name: newOrganisation.name,
        country: newOrganisation.country || undefined,
        state: newOrganisation.state || undefined,
        logo: newOrganisation.logo.trim() || undefined,
        isActive: true,
      });

      if (response.error) {
        toast.error(response.error);
      } else {
        toast.success('Organisation updated successfully');
        setIsOrganisationModalOpen(false);
        setEditingOrganisation(null);
        setNewOrganisation({ name: '', country: '', state: '', logo: '' });

        // If logo was changed, upload it
        if (newOrganisation.logo.trim() && newOrganisation.logo !== editingOrganisation.logo) {
          try {
            await uploadOrganisationLogo(newOrganisation.logo, editingOrganisation._id);
          } catch (error) {
            console.error('Failed to upload logo:', error);
          }
        }

        // Refresh organisations list
        const orgResponse = await getOrganisations();
        if (orgResponse.data?.data) {
          setOrganisations(orgResponse.data.data);
        }
      }
    } catch (error) {
      toast.error('Failed to update organisation');
    } finally {
      setIsSubmittingOrganisation(false);
    }
  };

  const handleDeleteOrganisation = async (orgId: string) => {
    if (!confirm('Are you sure you want to delete this organisation? This action cannot be undone.')) {
      return;
    }

    setIsDeletingOrganisation(orgId);
    try {
      const response = await deleteOrganisation(orgId);
      if (response.error) {
        toast.error(response.error);
      } else {
        toast.success('Organisation deleted successfully');
        // Refresh organisations list
        const orgResponse = await getOrganisations();
        if (orgResponse.data?.data) {
          setOrganisations(orgResponse.data.data);
        }
      }
    } catch (error) {
      toast.error('Failed to delete organisation');
    } finally {
      setIsDeletingOrganisation(null);
    }
  };

  const handleEditOrganisation = (org: Organisation) => {
    setEditingOrganisation(org);
    setNewOrganisation({
      name: org.name,
      country: org.country || '',
      state: org.state || '',
      logo: org.logo || '',
    });
    setIsOrganisationModalOpen(true);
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
        {/* Admin Logo Section - For Admin and Facility Users */}
        {/* {(isAdmin || isFacility) && (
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

        {/* Facility Logo Section - For Admin Only (Facility users manage logo from Profile page) */}
        {isAdmin && (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
              Facility Logo
            </h2>

            {/* Facility Dropdown for Admin */}
            {isAdmin && (
              <>
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Select Facility <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={selectedFacilityId}
                    onChange={(e) => {
                      setSelectedFacilityId(e.target.value);
                      setFacilityLogo(null); // Clear logo when changing selection
                    }}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  >
                    <option value="">-- Select a facility --</option>
                    {facilities.map((facility) => (
                      <option key={facility._id} value={facility._id}>
                        {facility.name} {facility.code ? `(${facility.code})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

            {isLoadingFacility ? (
              <div className="flex items-center justify-center h-48">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
              </div>
            ) : (
              <>
                <div className="mb-4 flex items-center justify-center h-48 bg-gray-100 dark:bg-gray-700 rounded-lg">
                  {facilityLogo ? (
                    <img
                      src={facilityLogo}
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
                  <span className="sr-only">Choose facility logo file</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleFileSelect(e, 'facility')}
                    disabled={isUploadingFacility || (!selectedFacilityId && !user?.facilityId)}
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
                {!selectedFacilityId && !user?.facilityId && (
                  <p className="mt-2 text-sm text-yellow-600 dark:text-yellow-400">
                    {isAdmin ? 'Please select a facility first' : 'Please wait while your facility is being loaded...'}
                  </p>
                )}
                {isUploadingFacility && (
                  <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
                    Uploading...
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>
      {/* Organisations Section - Admin Only */}
      {isAdmin && (
        <div className="mt-6 bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
              Organisations
            </h2>
            <button
              onClick={() => setIsOrganisationModalOpen(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
            >
              + Add Organisation
            </button>
          </div>

          {isLoadingOrganisations ? (
            <div className="flex items-center justify-center h-32">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                <thead className="bg-gray-50 dark:bg-gray-700">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300  tracking-wider">
                      S. No
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300  tracking-wider">
                      Logo
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300  tracking-wider">
                      Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300  tracking-wider">
                      Country
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300  tracking-wider">
                      State
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300  tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300  tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                  {organisations.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-4 text-center text-sm text-gray-500 dark:text-gray-400">
                        No organisations found. Click "Add Organisation" to create one.
                      </td>
                    </tr>
                  ) : (
                    organisations.map((org, index) => (
                      <tr key={org._id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                          {index + 1}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="h-12 w-12 flex items-center justify-center bg-gray-100 dark:bg-gray-700 rounded">
                            {org.logo ? (
                              <img
                                src={org.logo}
                                alt={org.name}
                                className="h-full w-full object-contain rounded"
                              />
                            ) : (
                              <svg className="h-6 w-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                          {org.name}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                          {org.country || '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                          {org.state || '-'}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${org.isActive
                            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                            : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                            }`}>
                            {org.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <div className="flex items-center gap-3">
                            <label className="cursor-pointer">
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (file) {
                                    if (!file.type.startsWith('image/')) {
                                      toast.error('Please select an image file');
                                      return;
                                    }
                                    // Validate file size (max 2MB)
                                    if (file.size > 2 * 1024 * 1024) {
                                      toast.error('File size exceeds 2MB limit. Please upload a smaller image.');
                                      return;
                                    }
                                    // Check image dimensions (max 250x250px)
                                    const img = new Image();
                                    const objectUrl = URL.createObjectURL(file);

                                    img.onload = () => {
                                      URL.revokeObjectURL(objectUrl);

                                      if (img.width > 250 || img.height > 250) {
                                        toast.error('Image dimensions exceed 250x250 pixels. Please upload a smaller image.');
                                        return;
                                      }

                                      const reader = new FileReader();
                                      reader.onload = (event) => {
                                        const base64String = event.target?.result as string;
                                        if (base64String) {
                                          handleUpload(base64String, 'organisation', org._id);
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
                                  }
                                }}
                                className="hidden"
                              />
                              <svg
                                className="w-5 h-5 text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <title>Upload Logo</title>
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                                />
                              </svg>
                            </label>
                            <button
                              onClick={() => handleEditOrganisation(org)}
                              className="text-green-600 hover:text-green-800 dark:text-green-400 dark:hover:text-green-300 cursor-pointer"
                              title="Update"
                            >
                              <svg
                                className="w-5 h-5"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                />
                              </svg>
                            </button>
                            <button
                              onClick={() => handleDeleteOrganisation(org._id)}
                              disabled={isDeletingOrganisation === org._id}
                              className="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                              title="Delete"
                            >
                              {isDeletingOrganisation === org._id ? (
                                <svg
                                  className="animate-spin w-5 h-5"
                                  fill="none"
                                  viewBox="0 0 24 24"
                                >
                                  <circle
                                    className="opacity-25"
                                    cx="12"
                                    cy="12"
                                    r="10"
                                    stroke="currentColor"
                                    strokeWidth="4"
                                  />
                                  <path
                                    className="opacity-75"
                                    fill="currentColor"
                                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                                  />
                                </svg>
                              ) : (
                                <svg
                                  className="w-5 h-5"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                  />
                                </svg>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Create/Edit Organisation Modal */}
      <Modal
        isOpen={isOrganisationModalOpen}
        onClose={() => {
          setIsOrganisationModalOpen(false);
          setEditingOrganisation(null);
          setNewOrganisation({ name: '', country: '', state: '', logo: '' });
        }}
        title={editingOrganisation ? 'Update Organisation' : 'Create Organisation'}
        maxWidth="md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Organisation Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={newOrganisation.name}
              onChange={(e) => setNewOrganisation({ ...newOrganisation, name: e.target.value })}
              placeholder="Enter organisation name"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Country  <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={newOrganisation.country}
              onChange={(e) => setNewOrganisation({ ...newOrganisation, country: e.target.value })}
              placeholder="Enter country"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              State  <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={newOrganisation.state}
              onChange={(e) => setNewOrganisation({ ...newOrganisation, state: e.target.value })}
              placeholder="Enter state"
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Logo  <span className="text-red-500">*</span>
            </label>
            <label className="block">
              <span className="sr-only">Choose organisation logo file</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    // Validate file type
                    if (!file.type.startsWith('image/')) {
                      toast.error('Please select an image file');
                      return;
                    }

                    // Validate file size (max 2MB)
                    if (file.size > 2 * 1024 * 1024) {
                      toast.error('File size exceeds 2MB limit. Please upload a smaller image.');
                      return;
                    }

                    // Check image dimensions (max 250x250px)
                    const img = new Image();
                    const objectUrl = URL.createObjectURL(file);
                    const input = e.target; // Capture input element

                    img.onload = () => {
                      URL.revokeObjectURL(objectUrl);

                      if (img.width > 250 || img.height > 250) {
                        toast.error('Image dimensions exceed 250x250 pixels. Please upload a smaller image.');
                        input.value = ''; // Clear file input
                        return;
                      }

                      // Convert to base64
                      const reader = new FileReader();
                      reader.onload = (event) => {
                        const base64String = event.target?.result as string;
                        if (base64String) {
                          setNewOrganisation({ ...newOrganisation, logo: base64String });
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
                  }
                }}
                className="block w-full text-sm text-gray-500 dark:text-gray-400
                  file:mr-4 file:py-2 file:px-4
                  file:rounded-md file:border-0
                  file:text-sm file:font-semibold
                  file:bg-blue-50 file:text-blue-700
                  hover:file:bg-blue-100
                  dark:file:bg-blue-900 dark:file:text-blue-300
                  cursor-pointer"
              />
              <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                Upload a logo image (Max 2MB, Max 250x250 pixels). Supported formats: JPG, PNG, GIF
              </p>
            </label>
            {newOrganisation.logo && (
              <div className="mt-4 flex items-center gap-4">
                <div className="h-24 w-24 flex items-center justify-center bg-gray-100 dark:bg-gray-700 rounded border">
                  <img
                    src={newOrganisation.logo}
                    alt="Logo preview"
                    className="h-full w-full object-contain rounded"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                      const parent = e.currentTarget.parentElement;
                      if (parent) {
                        parent.innerHTML = '<svg class="h-6 w-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>';
                      }
                    }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setNewOrganisation({ ...newOrganisation, logo: '' })}
                  className="text-sm text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300"
                >
                  Remove Logo
                </button>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={() => {
                setIsOrganisationModalOpen(false);
                setNewOrganisation({ name: '', country: '', state: '', logo: '' });
              }}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={editingOrganisation ? handleUpdateOrganisation : handleCreateOrganisation}
              disabled={isSubmittingOrganisation}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isSubmittingOrganisation && (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              )}
              {editingOrganisation ? 'Update Organisation' : 'Create Organisation'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
