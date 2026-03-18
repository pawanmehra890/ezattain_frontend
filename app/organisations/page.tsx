'use client';

import React, { useState, useEffect } from 'react';
import { getOrganisations, createOrganisation, updateOrganisation, deleteOrganisation, uploadOrganisationLogo, type Organisation } from '@/lib/api/organisations';
import { useAuth } from '@/contexts/AuthContext';
import { getPermissions } from '@/lib/permissions';
import toast from 'react-hot-toast';
import Modal from '@/components/Modal';

export default function OrganisationsPage() {
  const { user } = useAuth();
  const permissions = getPermissions(user);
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

  const fetchOrganisations = async () => {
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

  useEffect(() => {
    if (isAdmin) {
      fetchOrganisations();
    }
  }, [isAdmin]);

  const validateLogoDimensions = (base64String: string): Promise<boolean> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img.width <= 250 && img.height <= 250);
      img.onerror = () => resolve(false);
      img.src = base64String;
    });
  };

  const handleUploadLogo = async (base64String: string, organisationId: string) => {
    setIsUploadingOrganisation(true);
    try {
      const response = await uploadOrganisationLogo(base64String, organisationId);
      if (response.error) {
        toast.error(response.error);
      } else {
        toast.success('Organisation logo uploaded successfully');
        await fetchOrganisations();
      }
    } catch (error) {
      toast.error('Failed to upload organisation logo');
    } finally {
      setIsUploadingOrganisation(false);
    }
  };

  const handleCreateOrganisation = async () => {
    if (!newOrganisation.name.trim()) {
      toast.error('Organisation name is required');
      return;
    }
    if (newOrganisation.logo?.trim()) {
      const isValid = await validateLogoDimensions(newOrganisation.logo);
      if (!isValid) {
        toast.error('Logo dimensions exceed 250x250 pixels.');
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
        const createdOrgId = response.data?._id;
        if (createdOrgId && newOrganisation.logo.trim()) {
          await uploadOrganisationLogo(newOrganisation.logo, createdOrgId).catch(console.error);
        }
        setIsOrganisationModalOpen(false);
        setNewOrganisation({ name: '', country: '', state: '', logo: '' });
        await fetchOrganisations();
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
    if (newOrganisation.logo?.trim()) {
      const isValid = await validateLogoDimensions(newOrganisation.logo);
      if (!isValid) {
        toast.error('Logo dimensions exceed 250x250 pixels.');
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
        if (newOrganisation.logo.trim() && newOrganisation.logo !== editingOrganisation.logo) {
          await uploadOrganisationLogo(newOrganisation.logo, editingOrganisation._id).catch(console.error);
        }
        toast.success('Organisation updated successfully');
        setIsOrganisationModalOpen(false);
        setEditingOrganisation(null);
        setNewOrganisation({ name: '', country: '', state: '', logo: '' });
        await fetchOrganisations();
      }
    } catch (error) {
      toast.error('Failed to update organisation');
    } finally {
      setIsSubmittingOrganisation(false);
    }
  };

  const handleDeleteOrganisation = async (orgId: string) => {
    if (!confirm('Are you sure you want to delete this organisation? This action cannot be undone.')) return;
    setIsDeletingOrganisation(orgId);
    try {
      const response = await deleteOrganisation(orgId);
      if (response.error) {
        toast.error(response.error);
      } else {
        toast.success('Organisation deleted successfully');
        await fetchOrganisations();
      }
    } catch (error) {
      toast.error('Failed to delete organisation');
    } finally {
      setIsDeletingOrganisation(null);
    }
  };

  const handleEditOrganisation = (org: Organisation) => {
    setEditingOrganisation(org);
    setNewOrganisation({ name: org.name, country: org.country || '', state: org.state || '', logo: org.logo || '' });
    setIsOrganisationModalOpen(true);
  };

  const handleOrgLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>, orgId: string) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
    if (file.size > 2 * 1024 * 1024) { toast.error('File size exceeds 2MB limit.'); return; }
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      if (img.width > 250 || img.height > 250) { toast.error('Image dimensions exceed 250x250 pixels.'); return; }
      const reader = new FileReader();
      reader.onload = (ev) => {
        const base64 = ev.target?.result as string;
        if (base64) handleUploadLogo(base64, orgId);
      };
      reader.onerror = () => toast.error('Failed to read file');
      reader.readAsDataURL(file);
    };
    img.onerror = () => { URL.revokeObjectURL(objectUrl); toast.error('Failed to load image'); };
    img.src = objectUrl;
  };

  const handleModalLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please select an image file'); return; }
    if (file.size > 2 * 1024 * 1024) { toast.error('File size exceeds 2MB limit.'); return; }
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    const input = e.target;
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      if (img.width > 250 || img.height > 250) { toast.error('Image dimensions exceed 250x250 pixels.'); input.value = ''; return; }
      const reader = new FileReader();
      reader.onload = (ev) => {
        const base64 = ev.target?.result as string;
        if (base64) setNewOrganisation(prev => ({ ...prev, logo: base64 }));
      };
      reader.onerror = () => toast.error('Failed to read file');
      reader.readAsDataURL(file);
    };
    img.onerror = () => { URL.revokeObjectURL(objectUrl); toast.error('Failed to load image'); };
    img.src = objectUrl;
  };

  if (!isAdmin) {
    return (
      <div className="p-6">
        <p className="text-gray-500 dark:text-gray-400">You do not have permission to view this page.</p>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Organisations</h1>
        <p className="text-gray-600 dark:text-gray-400 mt-1">Manage organisations and their logos</p>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white">All Organisations</h2>
          {permissions.canManageLogos && (
            <button
              onClick={() => setIsOrganisationModalOpen(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
            >
              + Add Organisation
            </button>
          )}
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
                  {['S. No', 'Logo', 'Name', 'Country', 'State', 'Status', 'Actions'].map((h) => (
                    <th key={h} className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {organisations.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-4 text-center text-sm text-gray-500 dark:text-gray-400">
                      No organisations found. Click &quot;Add Organisation&quot; to create one.
                    </td>
                  </tr>
                ) : (
                  organisations.map((org, index) => (
                    <tr key={org._id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">{index + 1}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="h-12 w-12 flex items-center justify-center bg-gray-100 dark:bg-gray-700 rounded">
                          {org.logo ? (
                            <img src={org.logo} alt={org.name} className="h-full w-full object-contain rounded" />
                          ) : (
                            <svg className="h-6 w-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">{org.name}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">{org.country || '-'}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">{org.state || '-'}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${org.isActive ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200' : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'}`}>
                          {org.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <div className="flex items-center gap-3">
                          <label className="cursor-pointer" title="Upload Logo">
                            <input type="file" accept="image/*" onChange={(e) => handleOrgLogoFileChange(e, org._id)} className="hidden" />
                            <svg className="w-5 h-5 text-blue-600 hover:text-blue-800 dark:text-blue-400 dark:hover:text-blue-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                            </svg>
                          </label>
                          {permissions.canManageLogos && (
                            <button onClick={() => handleEditOrganisation(org)} className="text-green-600 hover:text-green-800 dark:text-green-400 cursor-pointer" title="Edit">
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                              </svg>
                            </button>
                          )}
                          {permissions.canManageLogos && (
                            <button onClick={() => handleDeleteOrganisation(org._id)} disabled={isDeletingOrganisation === org._id} className="text-red-600 hover:text-red-800 dark:text-red-400 cursor-pointer disabled:opacity-50" title="Delete">
                              {isDeletingOrganisation === org._id ? (
                                <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                </svg>
                              ) : (
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              )}
                            </button>
                          )}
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

      {/* Create/Edit Modal */}
      <Modal
        isOpen={isOrganisationModalOpen}
        onClose={() => { setIsOrganisationModalOpen(false); setEditingOrganisation(null); setNewOrganisation({ name: '', country: '', state: '', logo: '' }); }}
        title={editingOrganisation ? 'Update Organisation' : 'Create Organisation'}
        maxWidth="md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Organisation Name <span className="text-red-500">*</span></label>
            <input type="text" value={newOrganisation.name} onChange={(e) => setNewOrganisation({ ...newOrganisation, name: e.target.value })} placeholder="Enter organisation name" className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Country <span className="text-red-500">*</span></label>
            <input type="text" value={newOrganisation.country} onChange={(e) => setNewOrganisation({ ...newOrganisation, country: e.target.value })} placeholder="Enter country" className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">State <span className="text-red-500">*</span></label>
            <input type="text" value={newOrganisation.state} onChange={(e) => setNewOrganisation({ ...newOrganisation, state: e.target.value })} placeholder="Enter state" className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Logo</label>
            <input type="file" accept="image/*" onChange={handleModalLogoFileChange} className="block w-full text-sm text-gray-500 dark:text-gray-400 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-900 dark:file:text-blue-300 cursor-pointer" />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Max 2MB, 250×250px. JPG, PNG, GIF</p>
            {newOrganisation.logo && (
              <div className="mt-3 flex items-center gap-4">
                <div className="h-20 w-20 flex items-center justify-center bg-gray-100 dark:bg-gray-700 rounded border">
                  <img src={newOrganisation.logo} alt="Preview" className="h-full w-full object-contain rounded" />
                </div>
                <button type="button" onClick={() => setNewOrganisation({ ...newOrganisation, logo: '' })} className="text-sm text-red-600 hover:text-red-800 dark:text-red-400">Remove Logo</button>
              </div>
            )}
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={() => { setIsOrganisationModalOpen(false); setEditingOrganisation(null); setNewOrganisation({ name: '', country: '', state: '', logo: '' }); }} className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors font-medium">Cancel</button>
            <button type="button" onClick={editingOrganisation ? handleUpdateOrganisation : handleCreateOrganisation} disabled={isSubmittingOrganisation} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 flex items-center gap-2">
              {isSubmittingOrganisation && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>}
              {editingOrganisation ? 'Update Organisation' : 'Create Organisation'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
