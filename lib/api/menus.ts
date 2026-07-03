import axiosInstance from './interceptor';
import { extractApiErrorMessage } from './errorHandler';

/** Roles that can be assigned as access types on a menu */
export const MENU_ROLES = ['admin', 'team_member', 'company', 'staff'] as const;
export type MenuRole = typeof MENU_ROLES[number];

export interface Menu {
  id: string;
  menuCode: string;
  menuLabel: string;
  menuSlug: string;
  menuIcon?: string;
  /** Comma-separated roles, e.g. "admin,company,staff" */
  accessType: string;
  parentId: string;
  isActive: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
  planFeature?: {
    id: string;
    name: string;
    description?: string;
  };
}

export interface CreateMenuRequest {
  menuCode: string;
  menuLabel: string;
  menuSlug: string;
  menuIcon?: string;
  accessType?: string;
  parentId?: string;
  isActive?: boolean;
  afterMenuId?: string;
}

export interface UpdateMenuRequest {
  menuCode?: string;
  menuLabel?: string;
  menuSlug?: string;
  menuIcon?: string;
  accessType?: string;
  parentId?: string;
  isActive?: boolean;
  afterMenuId?: string;
}

export async function getMenus(status?: string): Promise<Menu[]> {
  try {
    const params = status ? { status } : {};
    const res = await axiosInstance.get('/menus', { params });
    const payload = res.data;
    if (Array.isArray(payload)) return payload;
    if (payload && Array.isArray(payload.data)) return payload.data;
    return [];
  } catch (err) {
    throw new Error(extractApiErrorMessage(err));
  }
}

export async function getPrivateMenus(): Promise<Menu[]> {
  try {
    const res = await axiosInstance.get('/menus/private');
    const payload = res.data;
    if (Array.isArray(payload)) return payload;
    if (payload && Array.isArray(payload.data)) return payload.data;
    return [];
  } catch (err) {
    throw new Error(extractApiErrorMessage(err));
  }
}

export async function getNavigationMenus(): Promise<Menu[]> {
  try {
    const res = await axiosInstance.get('/menus/navigation');
    const payload = res.data;
    if (Array.isArray(payload)) return payload;
    if (payload && Array.isArray(payload.data)) return payload.data;
    return [];
  } catch (err) {
    throw new Error(extractApiErrorMessage(err));
  }
}


export async function getMenuById(id: string): Promise<Menu> {
  try {
    const res = await axiosInstance.get(`/menus/${id}`);
    return res.data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err));
  }
}

export async function createMenu(data: CreateMenuRequest): Promise<Menu> {
  try {
    const res = await axiosInstance.post('/menus', data);
    return res.data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err));
  }
}

export async function updateMenu(id: string, data: UpdateMenuRequest): Promise<Menu> {
  try {
    const res = await axiosInstance.patch(`/menus/${id}`, data);
    return res.data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err));
  }
}

export async function deleteMenu(id: string): Promise<{ message: string }> {
  try {
    const res = await axiosInstance.delete(`/menus/${id}`);
    return res.data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err));
  }
}

export async function reorderMenus(items: { id: string; order: number }[]): Promise<void> {
  try {
    await axiosInstance.patch('/menus/reorder', { items });
  } catch (err) {
    throw new Error(extractApiErrorMessage(err));
  }
}

export async function upsertMenuFeature(menuId: string, name: string, description?: string): Promise<any> {
  try {
    const res = await axiosInstance.post(`/menus/${menuId}/feature`, { name, description });
    return res.data;
  } catch (err) {
    throw new Error(extractApiErrorMessage(err));
  }
}
