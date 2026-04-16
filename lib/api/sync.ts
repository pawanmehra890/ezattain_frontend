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
  departments: '/departments/sync',
  users: '/users/sync',
  'day-reports': '/day-reports/sync',
  'month-reports': '/month-reports/sync',
  'leave-records': '/leave-records/sync',
};

export async function triggerSync(module: SyncModule): Promise<SyncResult> {
  const startedAt = new Date().toISOString();
  try {
    const res = await axiosInstance.post(SYNC_ENDPOINTS[module]);
    return {
      module,
      status: 'success',
      message: res.data?.message || 'Sync completed successfully',
      synced: res.data?.synced ?? res.data?.totalSynced ?? undefined,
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
