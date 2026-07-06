import axiosInstance from './interceptor';

export type SyncModule =
  | 'attendance'
  | 'departments'
  | 'users'
  | 'day-reports'
  | 'month-reports'
  | 'leave-records';

export interface SyncResult {
  module: SyncModule;
  status: 'success' | 'error' | 'idle' | 'running';
  message?: string;
  synced?: number;
  startedAt?: string;
  finishedAt?: string;
}

const SYNC_ENDPOINTS: Record<SyncModule, string> = {
  attendance: '/attendance/sync-now',
  departments: '/departments/sync-now',
  users: '/clients/sync-now',
  'day-reports': '/day-reports/sync-now',
  'month-reports': '/month-reports/sync-now',
  'leave-records': '/leave-records/sync-now',
};

export async function triggerSync(module: SyncModule, formData?: any): Promise<SyncResult> {
  const startedAt = new Date().toISOString();
  try {
    const res = await axiosInstance.post(SYNC_ENDPOINTS[module], formData);
    const payload = res?.data?.data ?? res?.data;
    const accepted = payload?.status === 'accepted';
    return {
      module,
      status: 'success',
      message: payload?.message || (accepted ? 'Sync started in the background' : 'Sync completed'),
      startedAt,
      finishedAt: new Date().toISOString(),
    };
  } catch (err: any) {
    return {
      module,
      status: 'error',
      message: err?.response?.data?.message || err?.message || 'Sync failed',
      startedAt,
      finishedAt: new Date().toISOString(),
    };
  }
}

export async function triggerAllSync(): Promise<SyncResult[]> {
  const modules: SyncModule[] = [
    'attendance', 'departments', 'users',
    'day-reports', 'month-reports', 'leave-records',
  ];
  // Run all in parallel
  return Promise.all(modules.map(m => triggerSync(m)));
}
