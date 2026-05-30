'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import {
  getTeamMembers,
  createTeamMember,
  updateTeamMember,
  deleteTeamMember,
  type TeamMember,
} from '@/lib/api/team-members';
import { getRoles, type Role } from '@/lib/api/roles';
import { generateSecurePassword, validatePasswordStrength } from '@/lib/utils/password';
import Modal from '@/components/Modal';
import { useAuth } from '@/contexts/AuthContext';
import SearchablePhoneDropdown from '@/components/SearchablePhoneDropdown';
import { parsePhoneWithCountryCode } from '@/lib/constants/countryCodes';
import { formatPhoneNumber, removePhoneFormatting } from '@/lib/utils/phone';

// ─── Icons ────────────────────────────────────────────────────────────────────
const PlusIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
  </svg>
);
const EditIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
  </svg>
);
const TrashIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
  </svg>
);

export default function TeamMembersPage() {
  const { user } = useAuth();

  const [members, setMembers] = useState<TeamMember[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Modal state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [selected, setSelected] = useState<TeamMember | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Add form
  const [addForm, setAddForm] = useState({
    firstName: '', lastName: '', email: '', mobileNumber: '', customRole: '', password: '',
  });
  const [addPwdValidation, setAddPwdValidation] = useState<ReturnType<typeof validatePasswordStrength> | null>(null);

  // Edit form
  const [editForm, setEditForm] = useState({
    firstName: '', lastName: '', mobileNumber: '', customRole: '', isActive: true, password: '',
  });

  const [addPhoneCode, setAddPhoneCode] = useState('+1');
  const [editPhoneCode, setEditPhoneCode] = useState('+1');

  // Search filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');

  const filteredMembers = useMemo(() => {
    const query = appliedQuery.trim().toLowerCase();
    if (!query) return members;

    return members.filter((m) => {
      const fullName = [m.firstName, m.lastName].filter(Boolean).join(' ').toLowerCase();
      const email = (m.email || '').toLowerCase();
      const phone = (m.mobileNumber || '').replace(/\D/g, '');
      const queryPhone = query.replace(/\D/g, '');

      const matchName = fullName.includes(query);
      const matchEmail = email.includes(query);
      const matchPhone = queryPhone !== '' && phone.includes(queryPhone);

      return matchName || matchEmail || matchPhone;
    });
  }, [members, appliedQuery]);

  // ── Fetch ──────────────────────────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    setIsLoading(true);
    // Fetch members and roles independently so one failure doesn't block the other
    try {
      const membersData = await getTeamMembers();
      setMembers(Array.isArray(membersData) ? membersData : []);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load team members');
    }
    try {
      const rolesData = await getRoles();
      const list = Array.isArray(rolesData) ? rolesData : [];
      setRoles(list);
    } catch (err: any) {
      console.error('Failed to load roles:', err.message);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // ── Helpers ────────────────────────────────────────────────────────────────
  const getFullName = (m: TeamMember) =>
    [m.firstName, m.lastName].filter(Boolean).join(' ') || '—';

  const resetAddForm = () => {
    setAddForm({ firstName: '', lastName: '', email: '', mobileNumber: '', customRole: '', password: '' });
    setAddPhoneCode('+1');
    setAddPwdValidation(null);
  };

  // ── Open handlers ──────────────────────────────────────────────────────────
  const openAdd = () => { resetAddForm(); setIsAddOpen(true); };
  const openEdit = (m: TeamMember) => {
    setSelected(m);
    const parsed = parsePhoneWithCountryCode(m.mobileNumber || '');
    setEditPhoneCode(parsed.code);
    setEditForm({
      firstName: m.firstName ?? '',
      lastName: m.lastName ?? '',
      mobileNumber: parsed.number ? formatPhoneNumber(parsed.number) : '',
      customRole: m.customRole,
      isActive: m.isActive,
      password: '',
    });
    setIsEditOpen(true);
  };
  const openDelete = (m: TeamMember) => { setSelected(m); setIsDeleteOpen(true); };

  // ── Submit handlers ────────────────────────────────────────────────────────
  const handleAdd = async () => {
    if (!addForm.email.trim()) { toast.error('Email is required'); return; }
    if (!addForm.customRole) { toast.error('Role is required'); return; }
    if (!addForm.password) { toast.error('Password is required'); return; }
    const v = validatePasswordStrength(addForm.password);
    if (!v.isValid) { toast.error(v.message); return; }
    const phoneDigits = removePhoneFormatting(addForm.mobileNumber);
    if (addForm.mobileNumber.trim() && phoneDigits.length !== 10) {
      toast.error('Mobile number must contain exactly 10 digits');
      return;
    }
    setIsSubmitting(true);
    try {
      await createTeamMember({
        email: addForm.email.trim(),
        password: addForm.password,
        firstName: addForm.firstName.trim() || undefined,
        lastName: addForm.lastName.trim() || undefined,
        mobileNumber: addForm.mobileNumber.trim() ? `${addPhoneCode}${phoneDigits}` : undefined,
        customRole: addForm.customRole,
      });
      toast.success('Team member added');
      setIsAddOpen(false);
      resetAddForm();
      fetchAll();
    } catch (err: any) {
      toast.error(err.message || 'Failed to add member');
    } finally { setIsSubmitting(false); }
  };

  const handleEdit = async () => {
    if (!selected) return;
    if (!editForm.customRole) { toast.error('Role is required'); return; }
    if (editForm.password) {
      const v = validatePasswordStrength(editForm.password);
      if (!v.isValid) { toast.error(v.message); return; }
    }
    const phoneDigits = removePhoneFormatting(editForm.mobileNumber);
    if (editForm.mobileNumber.trim() && phoneDigits.length !== 10) {
      toast.error('Mobile number must contain exactly 10 digits');
      return;
    }
    setIsSubmitting(true);
    try {
      await updateTeamMember(selected.id, {
        firstName: editForm.firstName.trim() || undefined,
        lastName: editForm.lastName.trim() || undefined,
        mobileNumber: editForm.mobileNumber.trim() ? `${editPhoneCode}${phoneDigits}` : undefined,
        customRole: editForm.customRole,
        isActive: editForm.isActive,
        password: editForm.password || undefined,
      });
      toast.success('Team member updated');
      setIsEditOpen(false);
      fetchAll();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update member');
    } finally { setIsSubmitting(false); }
  };

  const handleDelete = async () => {
    if (!selected) return;
    setIsSubmitting(true);
    try {
      await deleteTeamMember(selected.id);
      toast.success('Team member deleted');
      setIsDeleteOpen(false);
      fetchAll();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete member');
    } finally { setIsSubmitting(false); }
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  if (user?.role !== 'admin') {
    return (
      <div className="text-center py-8">
        <p className="text-gray-600 dark:text-gray-400">You don&apos;t have permission to access this page.</p>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Team Members</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage admin team members and their roles</p>
        </div>
        <button
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
        >
          <PlusIcon /> Add Member
        </button>
      </div>

      {/* Search Filters */}
      <div className="bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 mb-6">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-[300px]">
            <label htmlFor="searchQuery" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Search (Name, Email, Phone Number)
            </label>
            <input
              id="searchQuery"
              type="text"
              placeholder="Enter search term..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setAppliedQuery(searchQuery);
                }
              }}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-[#ff2d78] focus:border-transparent outline-none transition"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setAppliedQuery(searchQuery)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff2d78] hover:bg-[#e0266a] text-white font-medium rounded-md transition-colors"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              Search
            </button>
            {(searchQuery || appliedQuery) && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setAppliedQuery('');
                }}
                className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Team Members</h2>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Showing {filteredMembers.length} of {members.length} records
              </p>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead>
              <tr>
                {['S.No', 'Name', 'Email', 'Mobile', 'Role', 'Status', 'Actions'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {isLoading ? (
                <tr><td colSpan={7} className="px-6 py-10 text-center text-gray-500 dark:text-gray-400">
                  <svg className="animate-spin h-7 w-7 mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Loading...
                </td></tr>
              ) : filteredMembers.length === 0 ? (
                <tr><td colSpan={7} className="px-6 py-10 text-center text-gray-500 dark:text-gray-400">
                  {members.length === 0 ? 'No team members yet. Click "Add Member" to get started.' : 'No team members match your search criteria.'}
                </td></tr>
              ) : filteredMembers.map((m, idx) => (
                <tr key={m.id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">{idx + 1}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">{getFullName(m)}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">{m.email}</td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                    {(() => {
                      if (!m.mobileNumber) return '—';
                      const parsed = parsePhoneWithCountryCode(m.mobileNumber);
                      return `${parsed.code} ${formatPhoneNumber(parsed.number)}`;
                    })()}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm">
                    <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300">
                      {m.customRole}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-sm">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${m.isActive ? 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300' : 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300'}`}>
                      {m.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <button onClick={() => openEdit(m)} className="text-gray-500 hover:text-yellow-600 dark:text-gray-400 dark:hover:text-yellow-400 transition-colors" title="Edit"><EditIcon /></button>
                      <button onClick={() => openDelete(m)} className="text-gray-500 hover:text-red-600 dark:text-gray-400 dark:hover:text-red-400 transition-colors" title="Delete"><TrashIcon /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── ADD MODAL ─────────────────────────────────────────────── */}
      <Modal
        isOpen={isAddOpen}
        onClose={() => { setIsAddOpen(false); resetAddForm(); }}
        title="Add Team Member"
        description="Create a new admin team member and assign a role"
        maxWidth="xl"
        accent="blue"
        footer={
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => { setIsAddOpen(false); resetAddForm(); }} disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50">
              Cancel
            </button>
            <button type="submit" form="add-member-form" disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 shadow-sm">
              {isSubmitting && <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>}
              {isSubmitting ? 'Creating…' : 'Create Member'}
            </button>
          </div>
        }
      >
        <form id="add-member-form" onSubmit={(e) => { e.preventDefault(); handleAdd(); }}>
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Personal Info</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 mb-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">First Name</label>
              <input type="text" value={addForm.firstName} onChange={(e) => setAddForm((p) => ({ ...p, firstName: e.target.value }))}
                placeholder="John"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 outline-none transition" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Last Name</label>
              <input type="text" value={addForm.lastName} onChange={(e) => setAddForm((p) => ({ ...p, lastName: e.target.value }))}
                placeholder="Doe"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 outline-none transition" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Email <span className="text-red-500">*</span></label>
              <input type="email" required value={addForm.email} onChange={(e) => setAddForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="john@example.com"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 outline-none transition" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Mobile</label>
              <div className="flex gap-2">
                <SearchablePhoneDropdown
                  value={addPhoneCode}
                  onChange={(code) => setAddPhoneCode(code)}
                />
                <input
                  type="tel"
                  value={addForm.mobileNumber}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setAddForm((p) => ({ ...p, mobileNumber: formatPhoneNumber(digits) }));
                  }}
                  placeholder="Enter mobile number"
                  className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 outline-none transition"
                />
              </div>
            </div>
          </div>

          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Assignment</p>
          <div className="mb-5">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Role <span className="text-red-500">*</span></label>
            <select required value={addForm.customRole} onChange={(e) => setAddForm((p) => ({ ...p, customRole: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none transition">
              <option value="" disabled>Select a role</option>
              {roles.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}
            </select>
            {roles.length === 0 && (
              <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">No active roles found. Create roles in Roles &amp; Permissions first.</p>
            )}
          </div>

          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Security</p>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Password <span className="text-red-500">*</span></label>
              <button type="button" onClick={() => {
                const pwd = generateSecurePassword(16);
                setAddForm((p) => ({ ...p, password: pwd }));
                setAddPwdValidation(validatePasswordStrength(pwd));
                toast.success('Secure password generated!');
              }} className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 font-medium flex items-center gap-1">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Generate
              </button>
            </div>
            <input type="text" required value={addForm.password}
              onChange={(e) => { setAddForm((p) => ({ ...p, password: e.target.value })); setAddPwdValidation(e.target.value ? validatePasswordStrength(e.target.value) : null); }}
              placeholder="Enter or generate a secure password"
              className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:border-transparent outline-none transition ${addPwdValidation && !addPwdValidation.isValid ? 'border-red-500 focus:ring-red-500' : addPwdValidation?.isValid ? 'border-green-500 focus:ring-green-500' : 'border-gray-300 dark:border-gray-600 focus:ring-blue-500'}`} />
            {addPwdValidation && !addPwdValidation.isValid && (
              <ul className="mt-1 space-y-0.5">
                {addPwdValidation.errors.map((e, i) => <li key={i} className="text-xs text-red-600 dark:text-red-400">{e}</li>)}
              </ul>
            )}
          </div>
        </form>
      </Modal>

      {/* ── EDIT MODAL ─────────────────────────────────────────────── */}
      <Modal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        title={`Edit: ${selected ? getFullName(selected) || selected.email : ''}`}
        maxWidth="xl"
        accent="blue"
        footer={
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setIsEditOpen(false)} disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50">
              Cancel
            </button>
            <button type="submit" form="edit-member-form" disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 shadow-sm">
              {isSubmitting && <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>}
              {isSubmitting ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        }
      >
        <form id="edit-member-form" onSubmit={(e) => { e.preventDefault(); handleEdit(); }}>
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Personal Info</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 mb-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">First Name</label>
              <input type="text" value={editForm.firstName} onChange={(e) => setEditForm((p) => ({ ...p, firstName: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none transition" />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Last Name</label>
              <input type="text" value={editForm.lastName} onChange={(e) => setEditForm((p) => ({ ...p, lastName: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none transition" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Mobile</label>
              <div className="flex gap-2">
                <SearchablePhoneDropdown
                  value={editPhoneCode}
                  onChange={(code) => setEditPhoneCode(code)}
                />
                <input
                  type="tel"
                  value={editForm.mobileNumber}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setEditForm((p) => ({ ...p, mobileNumber: formatPhoneNumber(digits) }));
                  }}
                  className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none transition"
                />
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Status</label>
              <select value={editForm.isActive ? 'active' : 'inactive'} onChange={(e) => setEditForm((p) => ({ ...p, isActive: e.target.value === 'active' }))}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none transition">
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Assignment</p>
          <div className="mb-5">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Role <span className="text-red-500">*</span></label>
            <select required value={editForm.customRole} onChange={(e) => setEditForm((p) => ({ ...p, customRole: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none transition">
              <option value="" disabled>Select a role</option>
              {roles.map((r) => <option key={r.id} value={r.name}>{r.name}</option>)}
            </select>
          </div>
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Change Password <span className="font-normal normal-case text-gray-400">(optional)</span></p>
          <div>
            <input type="text" value={editForm.password} onChange={(e) => setEditForm((p) => ({ ...p, password: e.target.value }))}
              placeholder="Leave blank to keep current password"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 outline-none transition" />
          </div>
        </form>
      </Modal>

      {/* ── DELETE MODAL ─────────────────────────────────────────────── */}
      <Modal isOpen={isDeleteOpen} onClose={() => setIsDeleteOpen(false)} title="Delete Team Member">
        accent="blue"
        <div className="space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Are you sure you want to delete <span className="font-semibold text-gray-900 dark:text-white">{selected ? getFullName(selected) || selected.email : ''}</span>? This cannot be undone.
          </p>
          <div className="flex justify-end gap-3">
            <button onClick={() => setIsDeleteOpen(false)} disabled={isSubmitting}
              className="px-4 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50">Cancel</button>
            <button onClick={handleDelete} disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors disabled:opacity-50">
              {isSubmitting && <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></svg>}
              {isSubmitting ? 'Deleting…' : 'Delete'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
