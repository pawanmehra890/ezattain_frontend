'use client';

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  getMenus, createMenu, updateMenu, deleteMenu, upsertMenuFeature, reorderMenus,
  Menu, MENU_ROLES,
} from '@/lib/api/menus';
import Modal from '@/components/Modal';
import ConfirmationModal from '@/components/ConfirmationModal';
import IconPicker from '@/components/IconPicker';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import { refreshNavigationMenus } from '@/hooks/useNavigationMenus';
import * as LucideIcons from 'lucide-react';
import { ChevronDown, ChevronRight, Plus, Edit, Search, Star, GripVertical } from 'lucide-react';

interface MenuNode extends Menu {
  children: MenuNode[];
}

export default function MenusPage() {
  const { user } = useAuth();
  const [menus, setMenus] = useState<Menu[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});

  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isFeatureModalOpen, setIsFeatureModalOpen] = useState(false);

  const [selectedMenu, setSelectedMenu] = useState<Menu | null>(null);
  const [selectedFeatureMenu, setSelectedFeatureMenu] = useState<Menu | null>(null);

  const [formData, setFormData] = useState({
    menuCode: '',
    menuLabel: '',
    menuSlug: '',
    menuIcon: '',
    accessType: 'admin',
    parentId: '0',
    isActive: true,
    afterMenuId: '',
  });

  const [featureFormData, setFeatureFormData] = useState({ name: '', description: '' });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [menuToDelete, setMenuToDelete] = useState<Menu | null>(null);

  // Drag & Drop state
  const dragItem = useRef<{ id: string; parentId: string } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [isSavingOrder, setIsSavingOrder] = useState(false);

  useEffect(() => { fetchMenus(); }, []);

  const fetchMenus = async () => {
    setIsLoading(true);
    try {
      const data = await getMenus();
      setMenus(data);
    } catch (error: any) {
      toast.error(error.message || 'Failed to fetch menus');
    } finally {
      setIsLoading(false);
    }
  };

  const menuTree = useMemo(() => {
    const buildTree = (parentId: string): MenuNode[] =>
      menus
        .filter(m => m.parentId === parentId)
        .filter(m => {
          if (!searchTerm) return true;
          return (
            m.menuLabel.toLowerCase().includes(searchTerm.toLowerCase()) ||
            m.menuCode.toLowerCase().includes(searchTerm.toLowerCase())
          );
        })
        .map(m => ({ ...m, children: buildTree(m.id) }))
        .sort((a, b) => a.order - b.order);
    return buildTree('0');
  }, [menus, searchTerm]);

  // All top-level menus available as parent options, excluding the menu being edited
  const parentMenuOptions = useMemo(
    () => menus
      .filter(m => m.parentId === '0' && m.id !== selectedMenu?.id)
      .sort((a, b) => a.order - b.order),
    [menus, selectedMenu],
  );

  // Siblings within the chosen parent, for the "Display After" dropdown
  const displayAfterOptions = useMemo(() => {
    const siblings = menus
      .filter(m => m.parentId === formData.parentId && m.id !== selectedMenu?.id)
      .sort((a, b) => a.order - b.order);
    return siblings;
  }, [menus, formData.parentId, selectedMenu]);

  const toggleRow = (id: string) =>
    setExpandedRows(prev => ({ ...prev, [id]: !prev[id] }));

  /* ── Drag & Drop ── */
  const handleDragStart = (e: React.DragEvent, id: string, parentId: string) => {
    dragItem.current = { id, parentId };
    setIsDragging(true);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnter = (e: React.DragEvent, id: string, parentId: string) => {
    e.preventDefault();
    if (!dragItem.current) return;
    if (dragItem.current.parentId !== parentId) return;
    setDragOverId(id);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = useCallback(
    async (e: React.DragEvent, dropTargetId: string, parentId: string) => {
      e.preventDefault();
      if (!dragItem.current) return;
      if (dragItem.current.parentId !== parentId) return;
      const fromId = dragItem.current.id;
      if (fromId === dropTargetId) return;

      // Reorder in local state
      let reorderedItems: { id: string; order: number }[] = [];
      setMenus(prev => {
        const siblings = [...prev]
          .filter(m => m.parentId === parentId)
          .sort((a, b) => a.order - b.order);
        const fromIdx = siblings.findIndex(m => m.id === fromId);
        const toIdx = siblings.findIndex(m => m.id === dropTargetId);
        if (fromIdx === -1 || toIdx === -1) return prev;
        const [moved] = siblings.splice(fromIdx, 1);
        siblings.splice(toIdx, 0, moved);
        const reordered = siblings.map((m, i) => ({ ...m, order: i }));
        reorderedItems = reordered.map(m => ({ id: m.id, order: m.order }));
        const others = prev.filter(m => m.parentId !== parentId);
        return [...others, ...reordered];
      });

      dragItem.current = null;
      setDragOverId(null);
      setIsDragging(false);

      // Persist order
      if (reorderedItems.length) {
        setIsSavingOrder(true);
        try {
          await reorderMenus(reorderedItems);
          toast.success('Order saved');
          refreshNavigationMenus();
        } catch (err: any) {
          toast.error(err.message || 'Failed to save order');
          fetchMenus();
        } finally {
          setIsSavingOrder(false);
        }
      }
    },
    [],
  );

  const handleDragEnd = () => {
    dragItem.current = null;
    setIsDragging(false);
    setDragOverId(null);
  };

  /* ── Form helpers ── */
  const handleLabelChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const label = e.target.value;
    const generatedCode = label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    setFormData(prev => ({
      ...prev,
      menuLabel: label,
      menuCode: selectedMenu ? prev.menuCode : generatedCode,
    }));
  };

  const openAddModal = (parentId = '0') => {
    setSelectedMenu(null);
    setFormData({ menuCode: '', menuLabel: '', menuSlug: '', menuIcon: '', accessType: 'admin', parentId, isActive: true, afterMenuId: '' });
    setIsFormModalOpen(true);
  };

  const openEditModal = (menu: Menu) => {
    setSelectedMenu(menu);
    setFormData({
      menuCode: menu.menuCode,
      menuLabel: menu.menuLabel,
      menuSlug: menu.menuSlug,
      menuIcon: menu.menuIcon || '',
      accessType: menu.accessType,
      parentId: menu.parentId,
      isActive: menu.isActive,
      afterMenuId: '',
    });
    setIsFormModalOpen(true);
  };

  const openFeatureModal = (menu: Menu) => {
    setSelectedFeatureMenu(menu);
    setFeatureFormData({ name: menu.planFeature?.name || '', description: menu.planFeature?.description || '' });
    setIsFeatureModalOpen(true);
  };

  const handleFeatureSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFeatureMenu) return;
    setIsSubmitting(true);
    try {
      await upsertMenuFeature(selectedFeatureMenu.id, featureFormData.name, featureFormData.description);
      toast.success('Feature saved successfully');
      refreshNavigationMenus();
      setIsFeatureModalOpen(false);
      fetchMenus();
    } catch (error: any) {
      toast.error(error.message || 'Failed to save feature');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload: any = { ...formData };
      if (!payload.afterMenuId) delete payload.afterMenuId;
      if (selectedMenu) {
        await updateMenu(selectedMenu.id, payload);
        toast.success('Menu updated successfully');
      } else {
        await createMenu(payload);
        toast.success('Menu created successfully');
      }
      refreshNavigationMenus();
      setIsFormModalOpen(false);
      fetchMenus();
    } catch (error: any) {
      toast.error(error.message || 'Failed to save menu');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!menuToDelete) return;
    setIsSubmitting(true);
    try {
      await deleteMenu(menuToDelete.id);
      toast.success('Menu deleted successfully');
      refreshNavigationMenus();
      setIsDeleteModalOpen(false);
      setMenuToDelete(null);
      fetchMenus();
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete menu');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderIcon = (iconName?: string) => {
    if (!iconName) return null;
    const IconComponent = (LucideIcons as any)[iconName];
    return IconComponent ? <IconComponent className="w-5 h-5 text-gray-500" /> : null;
  };

  /* ── Table rows ── */
  const renderTree = (nodes: MenuNode[], depth = 0) =>
    nodes.map(node => {
      const isDragTarget = dragOverId === node.id && dragItem.current?.id !== node.id;
      const isBeingDragged = dragItem.current?.id === node.id && isDragging;

      return (
        <React.Fragment key={node.id}>
          <tr
            draggable
            onDragStart={e => handleDragStart(e, node.id, node.parentId)}
            onDragEnter={e => handleDragEnter(e, node.id, node.parentId)}
            onDragOver={handleDragOver}
            onDrop={e => handleDrop(e, node.id, node.parentId)}
            onDragEnd={handleDragEnd}
            className={[
              'border-b dark:border-gray-700 transition-all duration-150 select-none cursor-grab active:cursor-grabbing',
              depth > 0 ? 'bg-gray-50/50 dark:bg-gray-800/50' : '',
              isBeingDragged ? 'opacity-40 cursor-grabbing' : 'hover:bg-gray-50 dark:hover:bg-gray-800',
              isDragTarget ? 'ring-2 ring-inset ring-blue-400 dark:ring-blue-500 bg-blue-50/30 dark:bg-blue-900/20' : '',
            ].filter(Boolean).join(' ')}
          >
            {/* Drag handle + label */}
            <td className="px-4 py-3 whitespace-nowrap">
              <div className="flex items-center gap-2" style={{ paddingLeft: `${depth * 2}rem` }}>
                <span
                  className="text-gray-400 hover:text-gray-600 dark:text-gray-500 dark:hover:text-gray-300 shrink-0 transition-colors"
                  title="Drag to reorder (same level only)"
                >
                  <GripVertical className="w-4 h-4" />
                </span>
                {node.children.length > 0 ? (
                  <button onClick={() => toggleRow(node.id)} className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded">
                    {expandedRows[node.id] ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                  </button>
                ) : (
                  <div className="w-6" />
                )}
                {renderIcon(node.menuIcon)}
                <span className="font-medium text-gray-900 dark:text-gray-100">{node.menuLabel}</span>
              </div>
            </td>

            {/* Order number */}
            <td className="px-4 py-3 whitespace-nowrap text-center">
              <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gray-100 dark:bg-gray-700 text-xs font-semibold text-gray-500 dark:text-gray-400">
                {node.order + 1}
              </span>
            </td>

            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">{node.menuCode}</td>
            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">{node.menuSlug}</td>

            {/* Access Type */}
            <td className="px-4 py-3 whitespace-nowrap text-sm">
              <div className="flex flex-wrap gap-1">
                {node.accessType
                  ? node.accessType.split(',').map(r => r.trim()).filter(Boolean).map(r => (
                    <span key={r} className={`px-1.5 inline-flex text-[10px] leading-5 font-semibold rounded-full ${
                      r === 'admin'      ? 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300'
                      : r === 'company' ? 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300'
                      : r === 'staff'   ? 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300'
                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                    }`}>{r}</span>
                  ))
                  : <span className="text-gray-400 text-xs">—</span>
                }
              </div>
            </td>

            {/* Featured */}
            <td className="px-4 py-3 whitespace-nowrap text-sm">
              {node.planFeature ? (
                <span className="px-2 inline-flex items-center gap-1 text-xs leading-5 font-semibold rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                  <Star className="w-3 h-3 fill-current" /> Yes
                </span>
              ) : (
                <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400">No</span>
              )}
            </td>

            {/* Status */}
            <td className="px-4 py-3 whitespace-nowrap text-sm">
              <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${node.isActive ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                {node.isActive ? 'Active' : 'Inactive'}
              </span>
            </td>

            {/* Actions */}
            <td className="px-4 py-3 whitespace-nowrap text-right text-sm font-medium">
              <div className="flex items-center justify-end gap-2">
                {node.accessType.split(',').some(r => ['company', 'staff', 'team_member'].includes(r.trim())) && (
                  <button
                    onClick={() => openFeatureModal(node)}
                    className="text-yellow-600 hover:text-yellow-900 dark:text-yellow-400 dark:hover:text-yellow-300"
                    title={node.planFeature ? 'Edit Feature' : 'Add Feature'}
                  >
                    <Star className={`w-4 h-4 ${node.planFeature ? 'fill-current' : ''}`} />
                  </button>
                )}
                {depth === 0 && (
                  <button
                    onClick={() => openAddModal(node.id)}
                    className="text-blue-600 hover:text-blue-900 dark:text-blue-400 dark:hover:text-blue-300"
                    title="Add Submenu"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => openEditModal(node)}
                  className="text-indigo-600 hover:text-indigo-900 dark:text-indigo-400 dark:hover:text-indigo-300"
                  title="Edit"
                >
                  <Edit className="w-4 h-4" />
                </button>
              </div>
            </td>
          </tr>
          {expandedRows[node.id] && node.children.length > 0 && renderTree(node.children, depth + 1)}
        </React.Fragment>
      );
    });

  /* ── Access guard ── */
  if (user?.role !== 'admin') {
    return (
      <div className="p-6 text-center">
        <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-200">Access Denied</h2>
        <p className="mt-2 text-gray-600 dark:text-gray-400">You do not have permission to access this page.</p>
      </div>
    );
  }

  return (
    <div className="p-6">
      {/* Header */}
      <div className="mb-6 flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-200">Menu Management</h1>
          <p className="text-gray-600 dark:text-gray-400 text-sm mt-1">Drag rows to reorder · create and organise application menus</p>
        </div>
        <div className="flex items-center gap-3">
          {isSavingOrder && (
            <span className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
              <div className="animate-spin rounded-full h-3 w-3 border-b-2 border-current" />
              Saving order…
            </span>
          )}
          <button
            onClick={() => openAddModal('0')}
            className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add Top Level Menu
          </button>
        </div>
      </div>

      {/* Table card */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow border dark:border-gray-700 overflow-hidden">
        <div className="p-4 border-b dark:border-gray-700 flex justify-between items-center">
          <div className="relative w-64">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search menus…"
              className="w-full pl-9 pr-4 py-2 text-sm border dark:border-gray-700 rounded-md bg-gray-50 dark:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
            />
          </div>
          <p className="text-xs text-gray-400 dark:text-gray-500 flex items-center gap-1">
            <GripVertical className="w-3.5 h-3.5" />
            Drag to reorder within the same level
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50 dark:bg-gray-900/50">
              <tr>
                <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Menu Label</th>
                <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider text-center">#</th>
                <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Code</th>
                <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Slug</th>
                <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Access Type</th>
                <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Featured</th>
                <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-gray-500">
                    <div className="flex justify-center items-center gap-2">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-gray-900 dark:border-white" />
                      Loading menus…
                    </div>
                  </td>
                </tr>
              ) : menuTree.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-8 text-center text-gray-500">No menus found.</td>
                </tr>
              ) : (
                renderTree(menuTree)
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Feature Modal */}
      <Modal isOpen={isFeatureModalOpen} onClose={() => setIsFeatureModalOpen(false)} title={selectedFeatureMenu?.planFeature ? 'Edit Feature' : 'Add Feature'}>
        <form onSubmit={handleFeatureSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Feature Name <span className="text-red-500">*</span></label>
            <input type="text" required className="w-full p-2 border dark:border-gray-700 rounded bg-white dark:bg-gray-800" value={featureFormData.name} onChange={e => setFeatureFormData(prev => ({ ...prev, name: e.target.value }))} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
            <textarea className="w-full p-2 border dark:border-gray-700 rounded bg-white dark:bg-gray-800 h-24 resize-none" value={featureFormData.description} onChange={e => setFeatureFormData(prev => ({ ...prev, description: e.target.value }))} />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t dark:border-gray-700 mt-6">
            <button type="button" className="px-4 py-2 border dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors" onClick={() => setIsFeatureModalOpen(false)}>Cancel</button>
            <button type="submit" disabled={isSubmitting} className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50">{isSubmitting ? 'Saving…' : 'Save Feature'}</button>
          </div>
        </form>
      </Modal>

      {/* Menu Form Modal */}
      <Modal isOpen={isFormModalOpen} onClose={() => setIsFormModalOpen(false)} title={selectedMenu ? 'Edit Menu' : 'Add Menu'}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Menu Label <span className="text-red-500">*</span></label>
              <input type="text" required className="w-full p-2 border dark:border-gray-700 rounded bg-white dark:bg-gray-800" value={formData.menuLabel} onChange={handleLabelChange} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Menu Code <span className="text-red-500">*</span></label>
              <input type="text" required readOnly={!!selectedMenu} className={`w-full p-2 border dark:border-gray-700 rounded ${selectedMenu ? 'bg-gray-100 dark:bg-gray-900 cursor-not-allowed' : 'bg-white dark:bg-gray-800'}`} value={formData.menuCode} onChange={e => setFormData(prev => ({ ...prev, menuCode: e.target.value }))} />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Menu Slug <span className="text-red-500">*</span></label>
              <input type="text" required readOnly={!!selectedMenu} className="w-full p-2 border dark:border-gray-700 rounded bg-white dark:bg-gray-800" value={formData.menuSlug} onChange={e => setFormData(prev => ({ ...prev, menuSlug: e.target.value }))} />
            </div>
          </div>

          {/* Parent Menu (edit only) + Display After */}
          <div className="grid grid-cols-2 gap-4">
            {selectedMenu && (
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Parent Menu</label>
                <select
                  className="w-full p-2 border dark:border-gray-700 rounded bg-white dark:bg-gray-800 text-sm"
                  value={formData.parentId}
                  onChange={e => setFormData(prev => ({ ...prev, parentId: e.target.value, afterMenuId: '' }))}
                >
                  <option value="0">— None (top level) —</option>
                  {parentMenuOptions.map(opt => (
                    <option key={opt.id} value={opt.id}>{opt.menuLabel}</option>
                  ))}
                </select>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Leave as "None" to make this a top-level menu</p>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Display After</label>
              <select
                className="w-full p-2 border dark:border-gray-700 rounded bg-white dark:bg-gray-800 text-sm"
                value={formData.afterMenuId}
                onChange={e => setFormData(prev => ({ ...prev, afterMenuId: e.target.value }))}
              >
                <option value="">(First position)</option>
                {displayAfterOptions.map(opt => (
                  <option key={opt.id} value={opt.id}>{opt.menuLabel}</option>
                ))}
              </select>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Where to place this menu among its siblings</p>
            </div>
          </div>


          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Access Type <span className="text-red-500">*</span></label>
            <div className="grid grid-cols-4 gap-2">
              {MENU_ROLES.map(role => {
                const checked = formData.accessType.split(',').map(r => r.trim()).includes(role);
                return (
                  <label key={role} className={`flex items-center gap-2 px-3 py-2 border rounded-lg cursor-pointer transition-colors select-none ${checked ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/30' : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800'}`}>
                    <input type="checkbox" className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500" checked={checked} onChange={e => {
                      const current = formData.accessType.split(',').map(r => r.trim()).filter(Boolean);
                      const updated = e.target.checked ? [...current, role] : current.filter(r => r !== role);
                      setFormData(prev => ({ ...prev, accessType: updated.join(',') }));
                    }} />
                    <span className="text-sm font-medium text-gray-700 dark:text-gray-300 capitalize">{role.replace('_', ' ')}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Menu Icon</label>
              <IconPicker value={formData.menuIcon} onChange={iconName => setFormData(prev => ({ ...prev, menuIcon: iconName }))} />
            </div>
          </div>

          <div className="flex items-center pt-2">
            <label className="relative flex items-center cursor-pointer">
              <input type="checkbox" className="sr-only peer" checked={formData.isActive} onChange={e => setFormData(prev => ({ ...prev, isActive: e.target.checked }))} />
              <div className="relative w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 dark:peer-focus:ring-blue-800 rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-blue-600" />
              <span className="ml-3 text-sm font-medium text-gray-700 dark:text-gray-300">{formData.isActive ? 'Active' : 'Inactive'}</span>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t dark:border-gray-700 mt-6">
            <button type="button" className="px-4 py-2 border dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors" onClick={() => setIsFormModalOpen(false)}>Cancel</button>
            <button type="submit" disabled={isSubmitting} className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors disabled:opacity-50">{isSubmitting ? 'Saving…' : 'Save Menu'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleDelete}
        title="Delete Menu"
        message={`Are you sure you want to delete "${menuToDelete?.menuLabel}"? This action cannot be undone and may affect submenus.`}
        confirmText="Delete"
        confirmButtonColor="red"
        isLoading={isSubmitting}
      />
    </div>
  );
}
