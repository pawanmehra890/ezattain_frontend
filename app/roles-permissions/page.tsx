'use client';

import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import {
  getRoles,
  createRole,
  updateRole,
  deleteRole,
  type Role,
  type RolePermissions,
} from '@/lib/api/roles';
import { PERMISSION_PAGES, buildDefaultPermissions } from '@/lib/permissions-config';
import { useAuth } from '@/contexts/AuthContext';
import { getPermissions } from '@/lib/permissions';

// ─── Types ────────────────────────────────────────────────────────────────────
type Action = 'view' | 'add' | 'edit' | 'delete';
const ACTIONS: { key: Action; label: string }[] = [
  { key: 'view',   label: 'View'   },
  { key: 'add',    label: 'Create' },
  { key: 'edit',   label: 'Edit'   },
  { key: 'delete', label: 'Delete' },
];

// Action badge color mapping
const ACTION_COLORS: Record<Action, string> = {
  view:   'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300',
  add:    'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  edit:   'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  delete: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
};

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
const ShieldIcon = () => (
  <svg className="w-12 h-12 text-muted-foreground/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
  </svg>
);
const XIcon = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
  </svg>
);

// ─── Permission Table (used inside modal) ─────────────────────────────────────
function PermissionTable({
  permissions,
  onChange,
}: {
  permissions: RolePermissions;
  onChange: (pageKey: string, action: Action, value: boolean) => void;
}) {
  const isAllChecked = (action: Action) =>
    PERMISSION_PAGES.every((p) => permissions[p.key]?.[action] ?? false);

  const handleSelectAll = (action: Action, checked: boolean) => {
    PERMISSION_PAGES.forEach((p) => onChange(p.key, action, checked));
  };

  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-muted/60 border-b border-border">
            <th className="text-left px-4 py-3 font-semibold text-foreground">Module</th>
            {ACTIONS.map((a) => (
              <th key={a.key} className="px-4 py-3 text-center font-semibold text-foreground w-20">
                <div className="flex flex-col items-center gap-1.5">
                  <span>{a.label}</span>
                  <input
                    type="checkbox"
                    title={`Select all ${a.label}`}
                    checked={isAllChecked(a.key)}
                    onChange={(e) => handleSelectAll(a.key, e.target.checked)}
                    className="w-4 h-4 rounded border-2 border-border text-primary cursor-pointer"
                  />
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {PERMISSION_PAGES.map((page, idx) => (
            <tr
              key={page.key}
              className={`border-b border-border/50 last:border-0 ${idx % 2 === 0 ? 'bg-background' : 'bg-muted/20'}`}
            >
              <td className="px-4 py-3 text-foreground">{page.label}</td>
              {ACTIONS.map((a) => (
                <td key={a.key} className="px-4 py-3 text-center">
                  <input
                    type="checkbox"
                    checked={permissions[page.key]?.[a.key] ?? false}
                    onChange={(e) => onChange(page.key, a.key, e.target.checked)}
                    className="w-4 h-4 rounded-full border-2 border-border text-primary cursor-pointer"
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Role Modal (create + edit) ───────────────────────────────────────────────
function RoleModal({
  mode, role, onClose, onSaved,
}: {
  mode: 'create' | 'edit';
  role: Role | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(role?.name ?? '');
  const [permissions, setPermissions] = useState<RolePermissions>(() => {
    const defaults = buildDefaultPermissions();
    if (role) Object.entries(role.permissions).forEach(([k, v]) => { defaults[k] = v; });
    return defaults;
  });
  const [submitting, setSubmitting] = useState(false);

  const handlePermChange = (pageKey: string, action: Action, value: boolean) => {
    setPermissions((prev) => ({
      ...prev,
      [pageKey]: { ...(prev[pageKey] ?? { add: false, view: false, edit: false, delete: false }), [action]: value },
    }));
  };

  const handleSubmit = async () => {
    if (!name.trim()) { toast.error('Role name is required'); return; }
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
    } catch (err: any) {
      toast.error(err.message || 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border shrink-0">
          <h2 className="text-lg font-semibold text-foreground">
            {mode === 'create' ? 'Create New Role' : 'Edit Role'}
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors text-muted-foreground">
            <XIcon />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              Role Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Shelter Manager"
              className="w-full px-3 py-2.5 border border-border rounded-lg bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/40 placeholder:text-muted-foreground"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">Permissions</label>
            <PermissionTable permissions={permissions} onChange={handlePermChange} />
          </div>
        </div>
        <div className="flex gap-3 px-6 py-4 border-t border-border shrink-0">
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="flex-1 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-60 transition-colors"
          >
            {submitting ? (mode === 'create' ? 'Creating...' : 'Saving...') : (mode === 'create' ? 'Create Role' : 'Save Changes')}
          </button>
          <button onClick={onClose} className="px-5 py-2.5 border border-border rounded-lg text-sm text-foreground hover:bg-muted transition-colors">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Delete Confirm Modal ─────────────────────────────────────────────────────
function DeleteModal({ role, onClose, onDeleted }: { role: Role; onClose: () => void; onDeleted: () => void; }) {
  const [submitting, setSubmitting] = useState(false);
  const handleDelete = async () => {
    setSubmitting(true);
    try {
      await deleteRole(role.id);
      toast.success('Role deleted');
      onDeleted();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'Failed to delete role');
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-card border border-border rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
        <h2 className="text-lg font-semibold text-foreground">Delete Role</h2>
        <p className="text-sm text-muted-foreground">
          Are you sure you want to delete <span className="font-semibold text-foreground">&ldquo;{role.name}&rdquo;</span>? This action cannot be undone.
        </p>
        <div className="flex gap-3 pt-2">
          <button onClick={handleDelete} disabled={submitting}
            className="flex-1 py-2.5 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-60 transition-colors">
            {submitting ? 'Deleting...' : 'Delete Role'}
          </button>
          <button onClick={onClose} className="px-5 py-2.5 border border-border rounded-lg text-sm text-foreground hover:bg-muted transition-colors">
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Role Card — compact permission preview ────────────────────────────────────
function RoleCard({ role, onEdit, onDelete, canEdit = true, canDelete = true }: { role: Role; onEdit: () => void; onDelete: () => void; canEdit?: boolean; canDelete?: boolean; }) {
  // Group pages that have at least one permission granted
  const activeModules = PERMISSION_PAGES.reduce<Record<string, Action[]>>((acc, page) => {
    const perms = role.permissions[page.key];
    if (!perms) return acc;
    const granted = ACTIONS.filter((a) => perms[a.key]).map((a) => a.key);
    if (granted.length > 0) acc[page.label] = granted;
    return acc;
  }, {});

  const moduleKeys = Object.keys(activeModules);

  return (
    <div className="bg-card border border-border rounded-xl p-4 space-y-3">
      {/* Card header */}
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-foreground capitalize">{role.name}</h3>
        <div className="flex items-center gap-1">
          {canEdit && (
          <button onClick={onEdit}
            className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors" title="Edit role">
            <EditIcon />
          </button>
          )}
          {canDelete && (
          <button onClick={onDelete}
            className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 text-muted-foreground hover:text-red-600 transition-colors" title="Delete role">
            <TrashIcon />
          </button>
          )}
        </div>
      </div>

      {/* Module permission rows */}
      {moduleKeys.length === 0 ? (
        <p className="text-xs text-muted-foreground italic">No permissions granted</p>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-2">
          {moduleKeys.map((moduleName) => (
            <div key={moduleName} className="flex items-start gap-2 min-w-0">
              <span className="text-xs text-muted-foreground mt-0.5 shrink-0 w-24 truncate" title={moduleName}>{moduleName}</span>
              <div className="flex flex-wrap gap-1">
                {activeModules[moduleName].map((action) => (
                  <span key={action} className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium leading-none ${ACTION_COLORS[action]}`}>
                    {ACTIONS.find(a => a.key === action)?.label ?? action}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function RolesPermissionsPage() {
  const { user } = useAuth();
  const permissions = getPermissions(user);

  const [roles, setRoles] = useState<Role[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [deleteRole_, setDeleteRole] = useState<Role | null>(null);

  const fetchRoles = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await getRoles();
      setRoles(Array.isArray(data) ? data : []);
    } catch (err: any) {
      toast.error(err.message || 'Failed to load roles');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { fetchRoles(); }, [fetchRoles]);

  const openCreate = () => { setSelectedRole(null); setModalMode('create'); };
  const openEdit   = (r: Role) => { setSelectedRole(r); setModalMode('edit'); };
  const closeModal = () => { setModalMode(null); setSelectedRole(null); };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Roles &amp; Permissions</h1>
          <p className="text-sm text-muted-foreground mt-1">Define roles with granular permissions for admin users</p>
        </div>
        {permissions.canAddRole && (
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <PlusIcon />
          Add Role
        </button>
        )}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      ) : roles.length === 0 ? (
        <div className="flex flex-col items-center justify-center h-64 border border-border rounded-xl bg-card gap-4">
          <ShieldIcon />
          <div className="text-center">
            <p className="font-semibold text-foreground text-base">No Roles Created</p>
            <p className="text-sm text-muted-foreground mt-1">Create roles with specific permissions for your employees</p>
          </div>
          {permissions.canAddRole && (
          <button onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors">
            <PlusIcon />
            Add Role
          </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {roles.map((role) => (
            <RoleCard
              key={role.id}
              role={role}
              onEdit={() => openEdit(role)}
              onDelete={() => setDeleteRole(role)}
              canEdit={permissions.canEditRole}
              canDelete={permissions.canDeleteRole}
            />
          ))}
        </div>
      )}

      {/* Modals */}
      {modalMode && (
        <RoleModal mode={modalMode} role={selectedRole} onClose={closeModal} onSaved={fetchRoles} />
      )}
      {deleteRole_ && (
        <DeleteModal role={deleteRole_} onClose={() => setDeleteRole(null)} onDeleted={fetchRoles} />
      )}
    </div>
  );
}
