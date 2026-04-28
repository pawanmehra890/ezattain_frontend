'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { getBedHistory, type BedHistoryEntry } from '@/lib/api/clients';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { formatFullDateTimeInTimezone } from '@/lib/utils/timezone';
import { getPermissions } from '@/lib/permissions';
import moment from 'moment';

export default function BedHistoryPage() {
  const params = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const timezone = useTimezone();
  const permissions = getPermissions(user);
  const enrollId = params?.clientId as string; // Using clientId from URL but it's actually enrollId
  const [bedHistory, setBedHistory] = useState<BedHistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (enrollId) {
      fetchBedHistory();
    }
  }, [enrollId]);

  const fetchBedHistory = async () => {
    if (!enrollId) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await getBedHistory(enrollId);
      if (response.error) {
        setError(response.error);
        toast.error(response.error);
      } else if (response.data) {
        // Handle new API structure: data.bedHistory or data.data.bedHistory
        let historyData: BedHistoryEntry[] = [];

        if (response.data.bedHistory && Array.isArray(response.data.bedHistory)) {
          historyData = response.data.bedHistory;
        } else if (response.data.data) {
          if (Array.isArray(response.data.data)) {
            historyData = response.data.data;
          } else if (response.data.data.bedHistory && Array.isArray(response.data.data.bedHistory)) {
            historyData = response.data.data.bedHistory;
          }
        }

        setBedHistory(historyData);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch bed history';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  if (!permissions.canViewClients) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-600 dark:text-gray-400">You don&apos;t have permission to access this page.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Bed History</h1>
          <p className="text-gray-600 dark:text-gray-400">View bed assignment history for client</p>
        </div>
        <button
          onClick={() => router.back()}
          className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors cursor-pointer"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back
        </button>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
          <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
        </div>
      )}

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Bed Assignment History</h2>
        </div>

        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
              <svg
                className="animate-spin h-8 w-8 mx-auto mb-2"
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
              Loading bed history...
            </div>
          ) : bedHistory.length === 0 ? (
            <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
              No bed history found for this client.
            </div>
          ) : (
            <table className="w-full min-w-full">
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">
                    S. No
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">
                    Room Number
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">
                    Bed Number
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">
                    Floor
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">
                    Action
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">
                    Date & Time
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider whitespace-nowrap">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {bedHistory.map((entry, index) => {
                  // Get room number, bed number, and floor from new structure or legacy structure
                  const roomNumber = entry.roomNumber || entry.bed?.roomNumber || '-';
                  const bedNumber = entry.bedNumber || entry.bed?.bedNumber || '-';
                  const floor = entry.floor || entry.bed?.floor || '-';

                  // Get action type
                  const action = entry.action || (entry.unassignedAt ? 'unassigned' : 'assigned');

                  // Get date/time - prefer attendanceTime, then assignedAt/unassignedAt
                  const dateTime = entry.attendanceTime || entry.assignedAt || entry.unassignedAt;

                  // Determine status
                  const isActive = entry.isCurrent || (!entry.unassignedAt && entry.assignedAt);

                  return (
                    <tr key={entry._id || index} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {index + 1}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {roomNumber}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {bedNumber}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {floor}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${action === 'assigned'
                          ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                          : 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200'
                          }`}>
                          {action === 'assigned' ? 'Assigned' : 'Unassigned'}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {dateTime ? formatFullDateTimeInTimezone(dateTime, timezone) : '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${isActive
                            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                            : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
                            }`}
                        >
                          {isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
