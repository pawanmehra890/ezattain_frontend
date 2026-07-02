'use client';

import { useState, useEffect, useCallback, useMemo, Fragment } from 'react';
import toast from 'react-hot-toast';
import Modal from '@/components/Modal';
import {
  getRoles,
  createRole,
  updateRole,
  deleteRole,
  type Role,
  type RolePermissions,
} from '@/lib/api/roles';
import {
  buildDefaultPermissions,
  buildPermissionPagesFromMenus,
  type PermissionPage,
} from '@/lib/permissions-config';
import { getPrivateMenus } from '@/lib/api/menus';
import { useAuth } from '@/contexts/AuthContext';
import { getPermissions } from '@/lib/permissions';
import { Plus, Pencil, Trash2, Shield, Search, Users, KeyRound } from 'lucide-react';

type Action = 'view' | 'add' | 'edit' | 'delete';

const ACTIONS: { key: Action; label: string; short: string }[] = [
  { key: 'view', label: 'View', short: 'V' },
  { key: 'add', label: 'Create', short: 'C' },
  { key: 'edit', label: 'Edit', short: 'E' },
  { key: 'delete', label: 'Delete', short: 'D' },
];

const ACTION_COLORS: Record<Action, string> = {
  view: 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:ring-blue-800',
  add: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800',
  edit: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:ring-amber-800',
  delete: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/50 dark:text-red-300 dark:ring-red-800',
};

function countGrantedPermissions(role: Role, permissionPages: PermissionPage[]) {
  let modules = 0;
  let actions = 0;
  permissionPages.forEach((page) => {
    const perms = role.permissions[page.key];
    if (!perms) return;
    const granted = ACTIONS.filter((a) => perms[a.key]).length;
    if (granted > 0) {
      modules += 1;
      actions += granted;
    }
  });
  return { modules, actions };
}

function PermissionTable({
  permissions,
  permissionPages,
  onChange,
}: {
  permissions: RolePermissions;
  permissionPages: PermissionPage[];
  onChange: (pageKey: string, action: Action, value: boolean) => void;
}) {
  const permissionGroups = [...new Set(permissionPages.map((p) => p.group))];

  const isAllChecked = (action: Action) =>
    permissionPages.every((p) => permissions[p.key]?.[action] ?? false);

  const handleSelectAll = (action: Action, checked: boolean) => {
    permissionPages.forEach((p) => onChange(p.key, action, checked));
  };

  return (
    <div className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden max-h-[min(60vh,520px)] overflow-y-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 z-10 bg-gray-50 dark:bg-gray-900 shadow-sm">
          <tr className="border-b border-gray-200 dark:border-gray-700">
            <th className="text-left px-4 py-3 font-semibold text-gray-900 dark:text-white min-w-[180px]">
              Module
            </th>
            {ACTIONS.map((a) => (
              <th key={a.key} className="px-3 py-3 text-center font-semibold text-gray-900 dark:text-white w-[72px]">
                <div className="flex flex-col items-center gap-1.5">
                  <span className="text-xs uppercase tracking-wide">{a.label}</span>
                  <input
                    type="checkbox"
                    title={`Select all ${a.label}`}
                    checked={isAllChecked(a.key)}
                    onChange={(e) => handleSelectAll(a.key, e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
                  />
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {permissionGroups.map((group) => (
            <Fragment key={group}>
              <tr className="bg-primary/5 dark:bg-primary/10">
                <td colSpan={5} className="px-4 py-2 text-xs font-bold uppercase tracking-wider text-primary">
                  {group}
                </td>
              </tr>
              {permissionPages.filter((p) => p.group === group).map((page) => (
                <tr
                  key={page.key}
                  className="border-b border-gray-100 dark:border-gray-800 hover:bg-gray-50/80 dark:hover:bg-gray-800/50 transition-colors"
                >
                  <td className="px-4 py-2.5 text-gray-800 dark:text-gray-200">{page.label}</td>
                  {ACTIONS.map((a) => (
                    <td key={a.key} className="px-3 py-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={permissions[page.key]?.[a.key] ?? false}
                        onChange={(e) => onChange(page.key, a.key, e.target.checked)}
                        className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary cursor-pointer"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RoleModal({
  mode,
  role,
  permissionPages,
  onClose,
  onSaved,
}: {
  mode: 'create' | 'edit';
  role: Role | null;
  permissionPages: PermissionPage[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(role?.name ?? '');
  const [permissions, setPermissions] = useState<RolePermissions>(() => {
    const defaults = buildDefaultPermissions(permissionPages);
    if (role) Object.entries(role.permissions).forEach(([k, v]) => { defaults[k] = v; });
    return defaults;
  });
  const [submitting, setSubmitting] = useState(false);

  // Re-sync defaults when permissionPages loads (if modal opened before pages fetched)
  useEffect(() => {
    setPermissions((prev) => {
      const defaults = buildDefaultPermissions(permissionPages);
      // Keep existing values, but ensure all keys from permissionPages are present
      return { ...defaults, ...prev };
    });
  }, [permissionPages]);

  const handlePermChange = (pageKey: string, action: Action, value: boolean) => {
    setPermissions((prev) => ({
      ...prev,
      [pageKey]: {
        ...(prev[pageKey] ?? { add: false, view: false, edit: false, delete: false }),
        [action]: value,
      },
    }));
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      toast.error('Role name is required');
      return;
    }
    setSubmitting(true);
    try {
      if (mode === 'create') {
        await createRole({ name: name.trim(), permissions });
        toast.success('Role created successfully');
      } else if (role) {
        await updateRole(role.id, { name: name.trim(), permissions });
        toast.success('Role updated successfully');
      }
      onSaved();
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={mode === 'create' ? 'Create New Role' : 'Edit Role'}
      description={
        mode === 'create'
          ? 'Define a role name and set granular permissions by module'
          : 'Update the role name and permission matrix'
      }
      maxWidth="2xl"
      accent="blue"
      footer={
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-primary hover:bg-primary/90 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          >
            {submitting ? (mode === 'create' ? 'Creating…' : 'Saving…') : mode === 'create' ? 'Create Role' : 'Save Changes'}
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
            Role Name <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Facility Manager"
            className="w-full px-3 py-2.5 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition"
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Permission Matrix</label>
            <span className="text-xs text-gray-500 dark:text-gray-400">{permissionPages.length} modules</span>
          </div>
          <PermissionTable permissions={permissions} permissionPages={permissionPages} onChange={handlePermChange} />
        </div>
      </div>
    </Modal>
  );
}

function DeleteModal({
  role,
  onClose,
  onDeleted,
}: {
  role: Role;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const [submitting, setSubmitting] = useState(false);

  const handleDelete = async () => {
    setSubmitting(true);
    try {
      await deleteRole(role.id);
      toast.success('Role deleted');
      onDeleted();
      onClose();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete role');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="Delete Role"
      description={`Are you sure you want to delete "${role.name}"? This action cannot be undone.`}
      maxWidth="sm"
      accent="blue"
      footer={
        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDelete}
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          >
            {submitting ? 'Deleting…' : 'Delete Role'}
          </button>
        </div>
      }
    >
      <p className="text-sm text-gray-600 dark:text-gray-400">
        All permissions associated with{' '}
        <span className="font-semibold text-gray-900 dark:text-white">&ldquo;{role.name}&rdquo;</span>{' '}
        will be permanently removed.
      </p>
    </Modal>
  );
}

function RoleCard({
  role,
  permissionPages,
  onEdit,
  onDelete,
  canEdit = true,
  canDelete = true,
}: {
  role: Role;
  permissionPages: PermissionPage[];
  onEdit: () => void;
  onDelete: () => void;
  canEdit?: boolean;
  canDelete?: boolean;
}) {
  const stats = countGrantedPermissions(role, permissionPages);

  const groupedModules = useMemo(() => {
    const groups: Record<string, { label: string; actions: Action[] }[]> = {};
    permissionPages.forEach((page) => {
      const perms = role.permissions[page.key];
      if (!perms) return;
      const granted = ACTIONS.filter((a) => perms[a.key]).map((a) => a.key);
      if (granted.length === 0) return;
      if (!groups[page.group]) groups[page.group] = [];
      groups[page.group].push({ label: page.label, actions: granted });
    });
    return groups;
  }, [role, permissionPages]);

  const groupNames = Object.keys(groupedModules);

  return (
    <div className="group bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-sm hover:shadow-md hover:border-primary/30 dark:hover:border-primary/40 transition-all duration-200 overflow-hidden flex flex-col">
      <div className="p-5 border-b border-gray-100 dark:border-gray-700/80 bg-gradient-to-br from-gray-50/80 to-white dark:from-gray-800 dark:to-gray-800/50">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="flex-shrink-0 w-10 h-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-semibold text-gray-900 dark:text-white capitalize truncate">{role.name}</h3>
              <div className="flex flex-wrap gap-2 mt-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300">
                  <KeyRound className="w-3 h-3" />
                  {stats.modules} modules
                </span>
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                  {stats.actions} permissions
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100">
            {canEdit && (
              <button
                type="button"
                onClick={onEdit}
                className="p-2 rounded-lg text-gray-500 hover:text-primary hover:bg-primary/10 transition-colors"
                title="Edit role"
              >
                <Pencil className="w-4 h-4" />
              </button>
            )}
            {canDelete && (
              <button
                type="button"
                onClick={onDelete}
                className="p-2 rounded-lg text-gray-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                title="Delete role"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="p-4 flex-1 max-h-[280px] overflow-y-auto">
        {groupNames.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            <KeyRound className="w-8 h-8 text-gray-300 dark:text-gray-600 mb-2" />
            <p className="text-sm text-gray-500 dark:text-gray-400">No permissions assigned yet</p>
          </div>
        ) : (
          <div className="space-y-4">
            {groupNames.map((groupName) => (
              <div key={groupName}>
                <p className="text-[10px] font-bold uppercase tracking-wider text-primary mb-2">{groupName}</p>
                <div className="space-y-2">
                  {groupedModules[groupName].map((mod) => (
                    <div
                      key={mod.label}
                      className="flex items-center justify-between gap-2 py-1.5 px-2 rounded-lg bg-gray-50 dark:bg-gray-900/40"
                    >
                      <span className="text-xs text-gray-700 dark:text-gray-300 truncate flex-1" title={mod.label}>
                        {mod.label}
                      </span>
                      <div className="flex flex-wrap gap-1 justify-end shrink-0">
                        {mod.actions.map((action) => (
                          <span
                            key={action}
                            className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold ring-1 ring-inset ${ACTION_COLORS[action as Action]}`}
                          >
                            {ACTIONS.find((a) => a.key === action)?.label ?? action}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-5 animate-pulse">
          <div className="flex gap-3 mb-4">
            <div className="w-10 h-10 rounded-lg bg-gray-200 dark:bg-gray-700" />
            <div className="flex-1 space-y-2">
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2" />
              <div className="h-3 bg-gray-100 dark:bg-gray-700/80 rounded w-2/3" />
            </div>
          </div>
          <div className="space-y-2">
            <div className="h-8 bg-gray-100 dark:bg-gray-700/60 rounded-lg" />
            <div className="h-8 bg-gray-100 dark:bg-gray-700/60 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default function RolesPermissionsPage() {
  const { user } = useAuth();
  const permissions = getPermissions(user);

  const [roles, setRoles] = useState<Role[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [permissionPages, setPermissionPages] = useState<PermissionPage[]>([]);
  const [menusLoading, setMenusLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [deleteRole_, setDeleteRole] = useState<Role | null>(null);

  // Fetch dynamic permission pages from Private menus
  const fetchPermissionPages = useCallback(async () => {
    setMenusLoading(true);
    try {
      const menus = await getPrivateMenus();
      const pages = buildPermissionPagesFromMenus(menus);
      setPermissionPages(pages);
    } catch {
      // If menus API fails, page will show empty state gracefully
      setPermissionPages([]);
    } finally {
      setMenusLoading(false);
    }
  }, []);

  const fetchRoles = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getRoles();
      setRoles(Array.isArray(data) ? data : []);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to load roles');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPermissionPages();
    fetchRoles();
  }, [fetchPermissionPages, fetchRoles]);

  const filteredRoles = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter((r) => r.name.toLowerCase().includes(q));
  }, [roles, search]);

  const totalPermissions = useMemo(
    () => roles.reduce((sum, r) => sum + countGrantedPermissions(r, permissionPages).actions, 0),
    [roles, permissionPages],
  );

  const openCreate = () => {
    setSelectedRole(null);
    setModalMode('create');
  };
  const openEdit = (r: Role) => {
    setSelectedRole(r);
    setModalMode('edit');
  };
  const closeModal = () => {
    setModalMode(null);
    setSelectedRole(null);
  };

  const pageLoading = isLoading || menusLoading;

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Shield className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white">Roles &amp; Permissions</h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                Control what each role can view, create, edit, and delete
              </p>
            </div>
          </div>
        </div>
        {permissions.canAddRole && (
          <button
            type="button"
            onClick={openCreate}
            disabled={menusLoading}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-white rounded-lg text-sm font-semibold hover:bg-primary/90 shadow-sm transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            Add Role
          </button>
        )}
      </div>

      {/* Stats */}
      {!pageLoading && roles.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{roles.length}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Total roles</p>
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{totalPermissions}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Permissions granted</p>
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 flex items-center gap-4">
            <div className="w-10 h-10 rounded-lg bg-violet-50 dark:bg-violet-950/40 text-violet-600 dark:text-violet-400 flex items-center justify-center">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900 dark:text-white">{permissionPages.length}</p>
              <p className="text-xs text-gray-500 dark:text-gray-400">Available modules</p>
            </div>
          </div>
        </div>
      )}

      {/* Toolbar */}
      {!pageLoading && roles.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search roles…"
              className="w-full pl-10 pr-4 py-2.5 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none text-sm"
            />
          </div>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Showing {filteredRoles.length} of {roles.length} roles
          </p>
        </div>
      )}

      {/* Content */}
      {pageLoading ? (
        <LoadingSkeleton />
      ) : roles.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 px-6 border border-dashed border-gray-300 dark:border-gray-600 rounded-2xl bg-white dark:bg-gray-800/50">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
            <Shield className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">No roles yet</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1 text-center max-w-sm">
            Create custom roles and assign module-level permissions for your team members.
          </p>
          {permissions.canAddRole && (
            <button
              type="button"
              onClick={openCreate}
              className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-lg text-sm font-semibold hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Create your first role
            </button>
          )}
        </div>
      ) : filteredRoles.length === 0 ? (
        <div className="text-center py-12 text-gray-500 dark:text-gray-400 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
          No roles match &ldquo;{search}&rdquo;
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredRoles.map((role) => (
            <RoleCard
              key={role.id}
              role={role}
              permissionPages={permissionPages}
              onEdit={() => openEdit(role)}
              onDelete={() => setDeleteRole(role)}
              canEdit={permissions.canEditRole}
              canDelete={permissions.canDeleteRole}
            />
          ))}
        </div>
      )}

      {modalMode && (
        <RoleModal
          mode={modalMode}
          role={selectedRole}
          permissionPages={permissionPages}
          onClose={closeModal}
          onSaved={fetchRoles}
        />
      )}
      {deleteRole_ && (
        <DeleteModal role={deleteRole_} onClose={() => setDeleteRole(null)} onDeleted={fetchRoles} />
      )}
    </div>
  );
}
