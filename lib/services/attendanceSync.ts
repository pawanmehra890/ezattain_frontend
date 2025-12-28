import axiosInstance from '../api/interceptor';

/**
 * Attendance Sync Service
 * 
 * This service syncs attendance data from the live server (Yunatt API) 
 * to the local database every 5 minutes.
 * 
 * It only syncs current date data to avoid duplicate entries.
 */

let syncInterval: NodeJS.Timeout | null = null;
let isSyncing = false;

/**
 * Sync attendance data from live server to database
 */
async function performSync(): Promise<void> {
    if (isSyncing) {
        console.log('[Attendance Sync] Sync already in progress, skipping...');
        return;
    }

    isSyncing = true;
    const startTime = Date.now();

    try {
        console.log('[Attendance Sync] Starting sync...');

        // Call the sync API endpoint using POST request with axios
        const response = await axiosInstance.post<{
            success: boolean;
            message: string;
            syncedCount?: number;
            error?: string;
        }>('/attendance/sync');

        const result = response.data;

        if (result.success) {
            const duration = Date.now() - startTime;
            console.log(
                `[Attendance Sync] Success: ${result.message} (${result.syncedCount || 0} records) - ${duration}ms`
            );
        } else {
            console.error('[Attendance Sync] Failed:', result.error);
        }
    } catch (error) {
        console.error('[Attendance Sync] Error:', error);
    } finally {
        isSyncing = false;
    }
}

/**
 * Start the attendance sync service
 * Syncs data every 5 minutes (300,000 milliseconds)
 */
export function startAttendanceSync(): void {
    if (syncInterval) {
        console.log('[Attendance Sync] Service already running');
        return;
    }

    console.log('[Attendance Sync] Starting attendance sync service (5-minute interval)');

    // Perform initial sync
    performSync();

    // Set up interval for subsequent syncs (5 minutes = 300,000 ms)
    syncInterval = setInterval(() => {
        performSync();
    }, 5 * 60 * 1000);
}

/**
 * Stop the attendance sync service
 */
export function stopAttendanceSync(): void {
    if (syncInterval) {
        clearInterval(syncInterval);
        syncInterval = null;
        console.log('[Attendance Sync] Service stopped');
    }
}

/**
 * Manually trigger a sync (useful for testing or manual refresh)
 */
export async function triggerManualSync(): Promise<void> {
    await performSync();
}

