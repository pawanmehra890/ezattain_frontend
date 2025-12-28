'use client';

import { useEffect } from 'react';
import axios from 'axios';
import axiosInstance from '@/lib/api/interceptor';
import { ATTENDANCE_API_CONFIG } from '@/lib/config';

/**
 * Client component that starts the attendance sync service
 * This component runs the sync service in the browser
 * 
 * Note: For production, consider using a server-side cron job
 * or a background worker service instead of client-side intervals
 */
export default function AttendanceSyncProvider() {
    useEffect(() => {
        // Only run on client side
        if (typeof window === 'undefined') {
            return;
        }

        let syncInterval: NodeJS.Timeout | null = null;
        let isSyncing = false;

        const performSync = async (): Promise<void> => {
            if (isSyncing) {
                console.log('[Attendance Sync] Sync already in progress, skipping...');
                return;
            }

            isSyncing = true;
            const startTime = Date.now();

            try {
                console.log('[Attendance Sync] Starting sync...');
                console.log('[Attendance Sync] Step 1: Calling Yunatt API directly...');

                // Step 1: Call Yunatt API directly (live URL)
                const today = new Date();
                const month = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`; // YYYY-MM
                const queryParams = new URLSearchParams({
                    apiToken: ATTENDANCE_API_CONFIG.API_TOKEN,
                    cusId: ATTENDANCE_API_CONFIG.CUSTOMER_ID.toString(),
                    month, // Use month parameter format
                    pageNum: '1',
                    limit: '2000',
                });

                // Call Yunatt API directly (live URL)
                const yunattApiUrl = `${ATTENDANCE_API_CONFIG.BASE_URL}${ATTENDANCE_API_CONFIG.ENDPOINTS.GET_CARD_RECORD}?${queryParams.toString()}`;
                console.log('[Attendance Sync] Yunatt API URL:', yunattApiUrl);
                console.log('[Attendance Sync] Month:', month);

                // Use plain axios to call external Yunatt API (no auth token needed)
                const yunattResponse = await axios.get(yunattApiUrl);

                if (yunattResponse.data.result === 500) {
                    throw new Error(yunattResponse.data.msg || 'Failed to fetch from Yunatt API');
                }

                const records = yunattResponse.data.data?.rows || [];
                console.log(`[Attendance Sync] Fetched ${records.length} records from Yunatt API`);

                if (records.length === 0) {
                    console.log('[Attendance Sync] No records to sync');
                    return;
                }

                // Log sample record to verify data structure
                if (records.length > 0) {
                    console.log('[Attendance Sync] Sample record structure:', JSON.stringify(records[0], null, 2));
                }

                // Step 2: POST data to bulk API
                console.log('[Attendance Sync] Step 2: Posting data to bulk API...');
                console.log('[Attendance Sync] Bulk API URL:', axiosInstance.defaults.baseURL + '/attendance/bulk');
                console.log('[Attendance Sync] Payload format: { rows: [...] }');
                console.log('[Attendance Sync] Records count:', records.length);

                // Prepare payload in the exact format: { rows: [...] }
                const payload = { rows: records };

                // Log first record to verify structure
                if (records.length > 0) {
                    console.log('[Attendance Sync] First record in payload:', JSON.stringify(payload.rows[0], null, 2));
                }

                const bulkResponse = await axiosInstance.post<{
                    success: boolean;
                    message: string;
                }>('/attendance/bulk', payload);

                const result = bulkResponse.data;

                if (result.success) {
                    const duration = Date.now() - startTime;
                    console.log(
                        `[Attendance Sync] Success: ${result.message} (${records.length} records) - ${duration}ms`
                    );
                } else {
                    console.error('[Attendance Sync] Failed:', result);
                }
            } catch (error) {
                console.error('[Attendance Sync] Error:', error);
            } finally {
                isSyncing = false;
            }
        };

        // Perform initial sync immediately (for testing, can change to 10 seconds if needed)
        console.log('[Attendance Sync] Starting sync service - will sync every 5 minutes');
        performSync();

        // Set up interval for subsequent syncs (5 minutes = 300,000 ms)
        syncInterval = setInterval(() => {
            console.log('[Attendance Sync] 5-minute interval triggered - syncing...');
            performSync();
        }, 5 * 60 * 1000);

        // Cleanup on unmount
        return () => {
            if (syncInterval) {
                clearInterval(syncInterval);
            }
        };
    }, []);

    // This component doesn't render anything
    return null;
}

