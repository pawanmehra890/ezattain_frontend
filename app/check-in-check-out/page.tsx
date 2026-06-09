'use client';

import { useState, useEffect } from 'react';
import { useTimezone } from '@/hooks/useTimezone';
import { toLocaleStringInTimezone } from '@/lib/utils/timezone';
import toast from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import { getRooms, type Room } from '@/lib/api/rooms';
import { getAllClients, type ExtendedClient } from '@/lib/api/clients';
import { getShelters, type Shelter } from '@/lib/api/shelters';
import { getRoomBeds, getBedUser, checkIn, checkOut, getCheckInOutHistory, type BedUser, type CheckInOutHistory } from '@/lib/api/checkInOut';

export default function CheckInCheckOutPage() {
  const timezone = useTimezone();
  const [actionType, setActionType] = useState<'check-in' | 'check-out'>('check-in');
  const { user } = useAuth();
  const [rooms, setRooms] = useState<Room[]>([]);
  const [clients, setClients] = useState<ExtendedClient[]>([]);
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [selectedShelterId, setSelectedShelterId] = useState<string>('');
  const [selectedRoom, setSelectedRoom] = useState<string>('');
  const [selectedBed, setSelectedBed] = useState<string>('');
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [beds, setBeds] = useState<BedUser[]>([]);
  const [bedUserDetails, setBedUserDetails] = useState<BedUser | null>(null);
  const [history, setHistory] = useState<CheckInOutHistory[]>([]);
  const [isLoadingShelters, setIsLoadingShelters] = useState(false);
  const [isLoadingRooms, setIsLoadingRooms] = useState(false);
  const [isLoadingBeds, setIsLoadingBeds] = useState(false);
  const [isLoadingBedUser, setIsLoadingBedUser] = useState(false);
  const [isLoadingClients, setIsLoadingClients] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  // Fetch rooms and shelters on mount
  useEffect(() => {
    fetchClients();
    fetchHistory();
  }, []);

  useEffect(() => {
    if (user?.role === 'shelter' || user?.role === 'staff') {
      if (user.shelterId) {
        setSelectedShelterId(user.shelterId);
      }
    } else if (user?.role === 'admin' || user?.role === 'company') {
      fetchShelters();
    }
  }, [user?.role, user?.shelterId]);

  const effectiveShelterId = selectedShelterId || user?.shelterId;

  // Fetch beds when room is selected
  useEffect(() => {
    if (selectedRoom) {
      fetchBeds(selectedRoom, effectiveShelterId);
      setSelectedBed('');
      setBedUserDetails(null);
    } else {
      setBeds([]);
      setSelectedBed('');
      setBedUserDetails(null);
    }
  }, [selectedRoom, effectiveShelterId]);

  // Refresh rooms when selected shelter changes
  useEffect(() => {
    if (effectiveShelterId) {
      fetchRooms(effectiveShelterId);
      setSelectedRoom('');
      setSelectedBed('');
      setBeds([]);
      setBedUserDetails(null);
    } else {
      setRooms([]);
      setSelectedRoom('');
      setSelectedBed('');
      setBeds([]);
      setBedUserDetails(null);
    }
  }, [effectiveShelterId]);

  // Fetch bed user details when bed is selected
  useEffect(() => {
    if (selectedRoom && selectedBed) {
      fetchBedUser(selectedRoom, selectedBed, effectiveShelterId);
    } else {
      setBedUserDetails(null);
    }
  }, [selectedRoom, selectedBed, effectiveShelterId]);

  const fetchShelters = async () => {
    setIsLoadingShelters(true);
    try {
      const response = await getShelters({ noPagination: true, requireCredentials: true });
      if (response.error) {
        toast.error(response.error);
      } else if (response.data?.data) {
        const rawShelters = Array.isArray(response.data.data)
          ? response.data.data
          : Array.isArray((response.data.data as any).data)
            ? (response.data.data as any).data
            : [];
        setShelters(rawShelters);
      }
    } catch (error) {
      toast.error('Failed to fetch facilities');
    } finally {
      setIsLoadingShelters(false);
    }
  };

  const fetchRooms = async (shelterId?: string) => {
    setIsLoadingRooms(true);
    try {
      const response = await getRooms({ shelterId, noPagination: true });
      if (response.error) {
        toast.error(response.error);
      } else if (response.data) {
        setRooms(response.data.data);
      }
    } catch (error) {
      toast.error('Failed to fetch rooms');
    } finally {
      setIsLoadingRooms(false);
    }
  };

  const fetchClients = async () => {
    setIsLoadingClients(true);
    try {
      const response = await getAllClients();
      if (response.error) {
        toast.error(response.error);
      } else if (response.data) {
        setClients(response.data);
      }
    } catch (error) {
      toast.error('Failed to fetch clients');
    } finally {
      setIsLoadingClients(false);
    }
  };

  const fetchBeds = async (roomNumber: string, shelterId?: string) => {
    setIsLoadingBeds(true);
    try {
      const response = await getRoomBeds(roomNumber, shelterId);
      if (response.error) {
        toast.error(response.error);
        setBeds([]);
      } else if (response.data) {
        setBeds(response.data);
      }
    } catch (error) {
      toast.error('Failed to fetch beds');
      setBeds([]);
    } finally {
      setIsLoadingBeds(false);
    }
  };

  const fetchBedUser = async (roomNumber: string, bedNumber: string, shelterId?: string) => {
    setIsLoadingBedUser(true);
    try {
      const response = await getBedUser(roomNumber, bedNumber, shelterId);
      if (response.error) {
        // Bed might not have a user, that's okay
        setBedUserDetails(null);
      } else if (response.data) {
        setBedUserDetails(response.data);
      }
    } catch (error) {
      setBedUserDetails(null);
    } finally {
      setIsLoadingBedUser(false);
    }
  };

  const fetchHistory = async () => {
    setIsLoadingHistory(true);
    try {
      const response = await getCheckInOutHistory();
      if (response.error) {
        toast.error(response.error);
      } else if (response.data) {
        setHistory(response.data.records || []);
      }
    } catch (error) {
      toast.error('Failed to fetch history');
    } finally {
      setIsLoadingHistory(false);
    }
  };

  const getProfileTzOffsetMinutes = (tz: string): number => {
    try {
      const now = new Date();
      const parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit',
        hour12: false,
      }).formatToParts(now);
      const g = (type: string) => parts.find((p) => p.type === type)?.value ?? '0';
      const localMs = Date.UTC(
        parseInt(g('year')),
        parseInt(g('month')) - 1,
        parseInt(g('day')),
        parseInt(g('hour') === '24' ? '0' : g('hour')),
        parseInt(g('minute')),
        parseInt(g('second'))
      );
      return Math.round((localMs - now.getTime()) / 60000);
    } catch {
      return -new Date().getTimezoneOffset();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedRoom || !selectedBed) {
      toast.error('Please select a room and bed');
      return;
    }

    if (actionType === 'check-in') {
      if (!selectedUserId) {
        toast.error('Please select a client');
        return;
      }

      const selectedClient = clients.find(
        c => c._id === selectedUserId || c.enrollId?.toString() === selectedUserId
      );

      if (!selectedClient || !selectedClient.enrollId) {
        toast.error('Invalid client selected');
        return;
      }

      const enrollId = typeof selectedClient.enrollId === 'string'
        ? parseInt(selectedClient.enrollId, 10)
        : selectedClient.enrollId;

      if (isNaN(enrollId)) {
        toast.error('Invalid client enroll ID');
        return;
      }

      setIsSubmitting(true);
      try {
        // Generate attendance time in ISO 8601 format for the user profile timezone.
        const attendanceTime = new Date().toISOString();
        const tzOffsetMinutes = getProfileTzOffsetMinutes(timezone);

        const response = await checkIn({
          roomNumber: selectedRoom,
          bedNumber: selectedBed,
          enrollId: enrollId,
          shelterId: effectiveShelterId,
          attendanceTime: attendanceTime,
          tzOffsetMinutes,
        });

        if (response.error) {
          toast.error(response.error);
        } else {
          toast.success('Check-in successful!');
          // Reset form
          setSelectedBed('');
          setSelectedUserId('');
          setBedUserDetails(null);
          // Refresh data
          await fetchBeds(selectedRoom, effectiveShelterId);
          await fetchHistory();
        }
      } catch (error) {
        toast.error('Failed to check in');
      } finally {
        setIsSubmitting(false);
      }
    } else {
      // Check-out
      if (!bedUserDetails || !bedUserDetails.assignedUser) {
        toast.error('Bed is not assigned to any user');
        return;
      }

      const enrollId = typeof bedUserDetails.assignedUser.enrollId === 'string'
        ? parseInt(bedUserDetails.assignedUser.enrollId, 10)
        : parseInt(bedUserDetails.assignedUser.enrollId || '0', 10);

      if (isNaN(enrollId)) {
        toast.error('Invalid user enroll ID');
        return;
      }

      setIsSubmitting(true);
      try {
        // Generate attendance time in ISO 8601 format for the user profile timezone.
        const attendanceTime = new Date().toISOString();
        const tzOffsetMinutes = getProfileTzOffsetMinutes(timezone);

        const response = await checkOut({
          roomNumber: selectedRoom,
          bedNumber: selectedBed,
          enrollId: enrollId,
          shelterId: effectiveShelterId,
          attendanceTime: attendanceTime,
          tzOffsetMinutes,
        });

        if (response.error) {
          toast.error(response.error);
        } else {
          toast.success('Check-out successful!');
          // Reset form
          setSelectedBed('');
          setBedUserDetails(null);
          // Refresh data
          await fetchBeds(selectedRoom, effectiveShelterId);
          await fetchHistory();
        }
      } catch (error) {
        toast.error('Failed to check out');
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const formatDate = (dateString: string) => {
    try {
      return toLocaleStringInTimezone(dateString, timezone);
    } catch {
      return dateString;
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Check In / Check Out</h1>
        <p className="text-gray-600 dark:text-gray-400">Manage client check-ins and check-outs</p>
      </div>

      {/* Action Type Selection */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-6">
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Action Type <span className="text-red-500">*</span>
          </label>
          <select
            value={actionType}
            onChange={(e) => {
              setActionType(e.target.value as 'check-in' | 'check-out');
              setSelectedBed('');
              setSelectedUserId('');
              setBedUserDetails(null);
            }}
            className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          >
            <option value="check-in">Check In</option>
            <option value="check-out">Check Out</option>
          </select>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Room Selection */}
          {(user?.role === 'admin' || user?.role === 'company') && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Facility <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedShelterId}
                onChange={(e) => {
                  setSelectedShelterId(e.target.value);
                  setSelectedRoom('');
                  setSelectedBed('');
                  setBeds([]);
                  setBedUserDetails(null);
                }}
                required
                disabled={isLoadingShelters}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50"
              >
                <option value="">Select a facility</option>
                {shelters.map((shelter) => (
                  <option key={shelter._id} value={shelter._id}>
                    {shelter.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Room Number <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedRoom}
              onChange={(e) => setSelectedRoom(e.target.value)}
              required
              disabled={isLoadingRooms}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50"
            >
              <option value="">Select a room</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.roomNumber}>
                  Room {room.roomNumber} (Floor {room.floor})
                </option>
              ))}
            </select>
          </div>

          {/* Bed Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Bed Number <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedBed}
              onChange={(e) => setSelectedBed(e.target.value)}
              required
              disabled={!selectedRoom || isLoadingBeds}
              className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50"
            >
              <option value="">Select a bed</option>
              {beds.map((bed) => (
                <option key={bed.bedNumber} value={bed.bedNumber}>
                  {bed.bedNumber} {bed.status === 'occupied' ? '(Occupied)' : '(Available)'}
                </option>
              ))}
            </select>
          </div>

          {/* Bed User Details Preview */}
          {selectedBed && bedUserDetails && (
            <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Bed Details</h3>
              {bedUserDetails.assignedUser ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Status:</span>
                    <span className="px-2 py-1 text-xs rounded-full bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200">
                      Occupied
                    </span>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Assigned User: </span>
                    <span className="text-sm text-gray-900 dark:text-white">{bedUserDetails.assignedUser.name}</span>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Enroll ID: </span>
                    <span className="text-sm text-gray-900 dark:text-white">{bedUserDetails.assignedUser.enrollId}</span>
                  </div>
                  {bedUserDetails.assignedUser.email && (
                    <div>
                      <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Email: </span>
                      <span className="text-sm text-gray-900 dark:text-white">{bedUserDetails.assignedUser.email}</span>
                    </div>
                  )}
                  {bedUserDetails.assignedUser.phone && (
                    <div>
                      <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Phone: </span>
                      <span className="text-sm text-gray-900 dark:text-white">{bedUserDetails.assignedUser.phone}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div>
                  <span className="px-2 py-1 text-xs rounded-full bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200">
                    Available
                  </span>
                </div>
              )}
            </div>
          )}

          {/* User Selection (only for check-in) */}
          {actionType === 'check-in' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Select Client <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                required
                disabled={isLoadingClients}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50"
              >
                <option value="">Select a client</option>
                {clients.map((client) => (
                  <option
                    key={client._id || client.enrollId}
                    value={client._id || client.enrollId?.toString() || ''}
                  >
                    {client.firstName} {client.lastName} {client.enrollId ? `(ID: ${client.enrollId})` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Submit Button */}
          <div className="flex justify-end gap-3 pt-4">
            <button
              type="submit"
              disabled={isSubmitting || !selectedRoom || !selectedBed || (actionType === 'check-in' && !selectedUserId)}
              className={`px-6 py-2 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${actionType === 'check-in'
                ? 'bg-blue-600 hover:bg-blue-700'
                : 'bg-red-600 hover:bg-red-700'
                }`}
            >
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <svg
                    className="animate-spin h-4 w-4 text-white"
                    xmlns="http://www.w3.org/2000/svg"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    ></circle>
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    ></path>
                  </svg>
                  Processing...
                </span>
              ) : actionType === 'check-in' ? (
                'Check In'
              ) : (
                'Check Out'
              )}
            </button>
          </div>
        </form>
      </div>

      {/* History Section */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">Check-In/Check-Out History</h2>
        </div>
        <div className="overflow-x-auto">
          {isLoadingHistory ? (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">Loading history...</div>
          ) : history.length === 0 ? (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">No history found</div>
          ) : (
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    S.No.
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Date & Time
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Action
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Room
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Bed
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Client Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Enroll ID
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {history.map((record, index) => (
                  <tr key={record.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                      {index + 1}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                      {formatDate(record.attendanceTime)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-1 text-xs rounded-full ${record.action === 'check-in'
                          ? 'bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200'
                          : 'bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200'
                          }`}
                      >
                        {record.action === 'check-in' ? 'Check In' : 'Check Out'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                      {record.roomNumber}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                      {record.bedNumber}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                      {record.userName}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                      {record.enrollId}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

