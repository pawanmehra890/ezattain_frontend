'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import Pagination from '@/components/Pagination';
import CompanyFacilityFilters from '@/components/CompanyFacilityFilters';
import { getAnnouncementHistory, type AnnouncementHistoryEntry } from '@/lib/api/announcements';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { formatDateTimeMMDDYYYYHHmmInTimezone } from '@/lib/utils/timezone';
import { getPermissions } from '@/lib/permissions';
import type { Company } from '@/lib/api/companies';
import { Mail, Phone } from 'lucide-react';

const WhatsappIcon = ({ className }: { className?: string }) => (
  <svg className={`${className ?? ''} fill-current`} viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden>
    <path d="M12.011 2c-5.502 0-9.982 4.48-9.982 9.982 0 1.911.537 3.707 1.478 5.247L2 22l4.909-1.291c1.512.825 3.228 1.29 5.099 1.29 5.502 0 9.981-4.48 9.981-9.982 0-2.671-1.04-5.183-2.926-7.071C17.185 3.061 14.673 2 12.011 2zM17.75 16.2c-.25.7-.95 1.25-1.45 1.35-.45.1-1.05.1-3.05-.75-2.55-1.05-4.15-3.65-4.3-3.8-.15-.15-1.05-1.4-1.05-2.65 0-1.25.65-1.85.9-2.1.25-.25.5-.3.65-.3h.45c.15 0 .35-.05.55.45.2.5.7 1.7.75 1.8.05.1.1.25 0 .4-.1.15-.15.25-.25.4-.1.15-.25.25-.35.35-.1.1-.2.25-.1.5.15.25.65 1.05 1.4 1.7.95.85 1.75 1.1 2 1.2.25.1.4.1.55-.05.15-.15.65-.75.8-1 .15-.25.3-.2.55-.1.25.1 1.5.7 1.75.8.25.1.4.2.45.3.05.1.05.65-.2 1.35z" />
  </svg>
);

export default function AnnouncementHistoryPage() {
  const { user, isLoading: authLoading } = useAuth();
  const timezone = useTimezone();
  const permissions = getPermissions(user);

  const [history, setHistory] = useState<AnnouncementHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedShelterId, setSelectedShelterId] = useState('');
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });

  const isAdmin = user?.role === 'admin';
  const isCompany = user?.role === 'company';
  const isShelter = user?.role === 'shelter';
  const isStaff = user?.role === 'staff';
  const [shelterIdReady, setShelterIdReady] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (user) {
      if (isCompany && user.shelterId) {
        setSelectedShelterId(user.shelterId);
      } else if (!isAdmin && (isShelter || isStaff) && user.shelterId) {
        setSelectedShelterId(user.shelterId);
      }
    }
    setShelterIdReady(true);
  }, [authLoading, user?.role, user?.shelterId, isAdmin, isCompany, isShelter, isStaff]);

  useEffect(() => {
    if (!isCompany) return;
    setSelectedShelterId(user?.shelterId || '');
    setPagination((prev) => ({ ...prev, page: 1 }));
  }, [user?.shelterId, isCompany]);

  const getEffectiveShelterId = useCallback((): string => {
    if (isCompany) return user?.shelterId || '';
    return selectedShelterId;
  }, [isCompany, user?.shelterId, selectedShelterId]);

  const fetchHistory = useCallback(async (
    page = 1,
    filters?: { startDate?: string; endDate?: string },
  ) => {
    setLoading(true);
    try {
      const response = await getAnnouncementHistory({
        page,
        limit: pagination.limit,
        startDate: filters?.startDate ?? (startDate || undefined),
        endDate: filters?.endDate ?? (endDate || undefined),
        shelterId: getEffectiveShelterId() || undefined,
        sortOrder: 'DESC',
      });

      if (response.error) {
        toast.error(response.error);
        setHistory([]);
      } else if (response.data) {
        setHistory(response.data.data);
        setPagination((prev) => ({
          ...prev,
          page,
          total: response.data!.pagination.total,
          totalPages: response.data!.pagination.totalPages,
        }));
      } else {
        setHistory([]);
      }
    } catch {
      toast.error('Failed to load announcement history');
      setHistory([]);
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagination.limit, getEffectiveShelterId]);

  useEffect(() => {
    if (!shelterIdReady) return;

    const effectiveShelterId = isCompany ? (user?.shelterId || '') : selectedShelterId;
    if ((isAdmin || isCompany) && !effectiveShelterId) {
      setHistory([]);
      setLoading(false);
      return;
    }

    fetchHistory(1);
  }, [shelterIdReady, selectedShelterId, user?.shelterId, isAdmin, isCompany, fetchHistory]);

  const handleSearch = () => {
    setPagination((prev) => ({ ...prev, page: 1 }));
    fetchHistory(1);
  };

  const handleReset = () => {
    setStartDate('');
    setEndDate('');
    if (!isCompany && !isShelter && !isStaff) {
      setSelectedShelterId('');
      setSelectedCompany(null);
    }
    setPagination((prev) => ({ ...prev, page: 1 }));
    fetchHistory(1, { startDate: undefined, endDate: undefined });
  };

  const formatDate = (dateString: string) =>
    formatDateTimeMMDDYYYYHHmmInTimezone(dateString, timezone);

  const formatRecipientType = (type: string) =>
    type === 'client' ? 'Client' : type === 'employee' ? 'Employee' : type;

  if (!permissions.canViewAnnouncements) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-600 dark:text-gray-400">You don&apos;t have permission to access this page.</p>
      </div>
    );
  }

  const needsFacilitySelection = (isAdmin || isCompany) && !getEffectiveShelterId();

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <Link
            href="/announcements"
            className="inline-flex items-center gap-2 px-4 py-2 mb-4 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Back to Announcements
          </Link>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-1">Announcement History</h1>
          <p className="text-gray-600 dark:text-gray-400">View all sent announcements and recipient details</p>
        </div>
      </div>

      <div className="mb-6 bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 items-end">
          <CompanyFacilityFilters
            selectedCompanyId={selectedCompany?.id}
            onCompanyChange={(company) => {
              setSelectedCompany(company);
              setSelectedShelterId('');
              setPagination((prev) => ({ ...prev, page: 1 }));
            }}
            selectedShelterId={selectedShelterId}
            onShelterChange={(shelterId) => {
              setSelectedShelterId(shelterId);
              setPagination((prev) => ({ ...prev, page: 1 }));
            }}
          />

          <div className="w-full">
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white h-10 text-sm"
            />
          </div>

          <div className="w-full">
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">End Date</label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white h-10 text-sm"
            />
          </div>

          <div className="flex items-center gap-2 h-10">
            <button
              onClick={handleSearch}
              disabled={needsFacilitySelection}
              className="inline-flex items-center justify-center gap-2 px-4 bg-[#ff2d78] hover:bg-[#e0266a] text-white text-sm font-medium rounded-md h-10 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Search
            </button>
            <button
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-2 px-4 border border-gray-300 dark:border-gray-600 rounded-md text-sm font-medium text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 h-10 transition-colors cursor-pointer"
            >
              Reset
            </button>
          </div>
        </div>
      </div>

      {loading || authLoading || !shelterIdReady ? (
        <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">Loading announcement history...</div>
      ) : needsFacilitySelection ? (
        <div className="text-center py-8 text-gray-500 dark:text-gray-400">Please select a facility to view history.</div>
      ) : history.length === 0 ? (
        <div className="text-center py-8 text-gray-500 dark:text-gray-400">No announcement history found.</div>
      ) : (
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">S. No</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Subject</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Message</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Recipient Name</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Recipient Type</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Email</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Phone</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">WhatsApp</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Sent On</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Sent By</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {history.map((entry, index) => (
                  <tr key={entry.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50">
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      {(pagination.page - 1) * pagination.limit + index + 1}
                    </td>
                    <td className="px-4 py-3 text-sm font-medium text-gray-900 dark:text-white max-w-[160px]">
                      <div className="truncate" title={entry.subject}>{entry.subject}</div>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400 max-w-[200px]">
                      <div className="truncate" title={entry.message}>{entry.message}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white">{entry.recipientName || '—'}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-200">
                        {formatRecipientType(entry.recipientsType)}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                      {entry.email ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Mail className="w-4 h-4 text-blue-500 shrink-0" aria-hidden />
                          {entry.email}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                      {entry.phoneNumber ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Phone className="w-4 h-4 text-gray-500 dark:text-gray-400 shrink-0" aria-hidden />
                          {entry.phoneNumber}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                      {entry.whatsappNumber ? (
                        <span className="inline-flex items-center gap-1.5">
                          <WhatsappIcon className="w-4 h-4 text-green-500 shrink-0" />
                          {entry.whatsappNumber}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">{formatDate(entry.sentOn)}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white">{entry.sentByName || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            currentPage={pagination.page}
            total={pagination.total}
            totalPages={pagination.totalPages}
            pageSize={pagination.limit}
            onPageChange={(page) => fetchHistory(page)}
          />
        </div>
      )}
    </div>
  );
}
