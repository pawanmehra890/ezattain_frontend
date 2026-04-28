'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { formatDateInTimezone } from '@/lib/utils/timezone';
import { getPermissions } from '@/lib/permissions';
import { getAllClients, type ExtendedClient } from '@/lib/api/clients';
import { getPassesByClient, type PassRecord } from '@/lib/api/passes';
import moment from 'moment';

type FilterStatus = 'all' | 'active' | 'expired';

export default function PassHistoryPage() {
  const { user } = useAuth();
  const timezone = useTimezone();
  const permissions = getPermissions(user);
  const [clients, setClients] = useState<ExtendedClient[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [passes, setPasses] = useState<PassRecord[]>([]);
  const [isLoadingClients, setIsLoadingClients] = useState(true);
  const [isLoadingPasses, setIsLoadingPasses] = useState(false);
  const [filter, setFilter] = useState<FilterStatus>('all');

  useEffect(() => {
    const load = async () => {
      setIsLoadingClients(true);
      try {
        const res = await getAllClients({ pageNum: 1, limit: 500 });
        if (res.error) {
          toast.error(res.error);
          return;
        }
        if (res.data) setClients(Array.isArray(res.data) ? res.data : [res.data]);
      } catch (e) {
        toast.error(e instanceof Error ? e.message : 'Failed to load clients');
      } finally {
        setIsLoadingClients(false);
      }
    };
    load();
  }, []);

  useEffect(() => {
    if (!selectedClientId) {
      setPasses([]);
      return;
    }
    const client = clients.find((c) => c._id === selectedClientId);
    const enrollId = client?.enrollId != null ? client.enrollId : null;
    if (enrollId == null) {
      setPasses([]);
      return;
    }
    setIsLoadingPasses(true);
    getPassesByClient(enrollId)
      .then((res) => {
        if (res.error) {
          toast.error(res.error);
          setPasses([]);
          return;
        }
        setPasses(res.data ?? []);
      })
      .catch(() => setPasses([]))
      .finally(() => setIsLoadingPasses(false));
  }, [selectedClientId, clients]);

  const filteredPasses =
    filter === 'all'
      ? passes
      : filter === 'expired'
        ? passes.filter((p) => p.isExpired)
        : passes.filter((p) => !p.isExpired);

  const clientName = (p: PassRecord) =>
    typeof p.clientId === 'object' && p.clientId?.fullName
      ? p.clientId.fullName
      : typeof p.clientId === 'string'
        ? p.clientId
        : '—';

  const shelterName = (p: PassRecord) =>
    typeof p.shelterId === 'object' && p.shelterId?.name
      ? p.shelterId.name
      : typeof p.shelterId === 'string'
        ? p.shelterId
        : '—';

  const formatDate = (iso: string) =>
    iso ? formatDateInTimezone(iso, timezone) : '—';

  if (!permissions.canViewClients) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-600 dark:text-gray-400">You don&apos;t have permission to access this page.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Pass History</h1>
        <p className="text-gray-600 dark:text-gray-400">View and manage client passes (active and expired)</p>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4 mb-4">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Select client</label>
        <select
          value={selectedClientId}
          onChange={(e) => setSelectedClientId(e.target.value)}
          disabled={isLoadingClients}
          className="w-full max-w-md px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none"
        >
          <option value="">— Select client —</option>
          {clients.map((c) => (
            <option key={c._id} value={c._id}>
              {c.firstName} {c.lastName} {c.phone ? `(${c.phone})` : ''}
            </option>
          ))}
        </select>
      </div>

      {selectedClientId && (
        <>
          <div className="flex items-center gap-2 mb-4">
            <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Show:</span>
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${filter === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilter('active')}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${filter === 'active'
                ? 'bg-green-600 text-white'
                : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => setFilter('expired')}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${filter === 'expired'
                ? 'bg-amber-600 text-white'
                : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                }`}
            >
              Expired
            </button>
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
            {isLoadingPasses ? (
              <div className="p-8 text-center text-gray-500 dark:text-gray-400">Loading passes...</div>
            ) : filteredPasses.length === 0 ? (
              <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                {passes.length === 0 ? 'No passes for this client.' : `No ${filter} passes.`}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                  <thead className="bg-gray-50 dark:bg-gray-900">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Client</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Facility</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Start Date</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Start Time</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">End Date</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">End Time</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Created</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {filteredPasses.map((p) => (
                      <tr key={p._id} className="bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700/50">
                        <td className="px-4 py-3 text-sm text-gray-900 dark:text-white">{clientName(p)}</td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{shelterName(p)}</td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{formatDate(p.startDate)}</td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{p.startTime || '—'}</td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{formatDate(p.endDate)}</td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">{p.endTime || '—'}</td>
                        <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                          {p.createdAt ? formatDate(p.createdAt) : '—'}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${p.isExpired
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300'
                              : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
                              }`}
                          >
                            {p.isExpired ? 'Expired' : 'Active'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
