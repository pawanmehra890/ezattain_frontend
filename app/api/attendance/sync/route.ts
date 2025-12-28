import { NextRequest, NextResponse } from 'next/server';
import {
    getCurrentDateAttendanceFromLiveServer,
    syncAttendanceBulk,
} from '@/lib/api/attendance';

/**
 * API Route to sync attendance data from live server to database
 * This endpoint is called every 5 minutes to sync current date data
 * 
 * POST /api/attendance/sync
 */
export async function POST(request: NextRequest) {
    console.log('========================================');
    console.log('[Sync API Route] POST /api/attendance/sync called');
    console.log('[Sync API Route] Timestamp:', new Date().toISOString());
    console.log('========================================');

    try {
        // Get access token from Authorization header
        const authHeader = request.headers.get('authorization');
        const token = authHeader?.replace('Bearer ', '') || null;

        console.log('[Sync API] Starting sync process...');
        console.log('[Sync API] Token present:', !!token);
        console.log('[Sync API] Request headers:', {
            authorization: authHeader ? 'Present' : 'Missing',
            contentType: request.headers.get('content-type'),
        });

        // Get current date attendance records from live server (Yunatt)
        console.log('[Sync API] Fetching data from live server (Yunatt API)...');
        const liveDataResponse = await getCurrentDateAttendanceFromLiveServer();

        if (liveDataResponse.error || !liveDataResponse.data) {
            console.error('[Sync API] Failed to fetch from live server:', liveDataResponse.error);
            return NextResponse.json(
                {
                    success: false,
                    error: liveDataResponse.error || 'Failed to fetch data from live server',
                },
                { status: 500 }
            );
        }

        const records = liveDataResponse.data.data.rows;
        console.log(`[Sync API] Fetched ${records.length} records from live server`);

        if (records.length === 0) {
            console.log('[Sync API] No records to sync');
            return NextResponse.json({
                success: true,
                message: 'No attendance records to sync for current date',
                syncedCount: 0,
            });
        }

        // Log first record for debugging
        if (records.length > 0) {
            console.log('[Sync API] Sample record:', JSON.stringify(records[0], null, 2));
        }

        // Sync records to database via bulk API (pass token for server-side auth)
        console.log('[Sync API] Syncing records to database via bulk API...');
        const syncResponse = await syncAttendanceBulk(records, token || undefined);

        if (syncResponse.error) {
            return NextResponse.json(
                {
                    success: false,
                    error: syncResponse.error,
                },
                { status: 500 }
            );
        }

        return NextResponse.json({
            success: true,
            message: `Successfully synced ${records.length} attendance records`,
            syncedCount: records.length,
            timestamp: new Date().toISOString(),
        });
    } catch (error) {
        console.error('Error syncing attendance data:', error);
        return NextResponse.json(
            {
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error occurred',
            },
            { status: 500 }
        );
    }
}

