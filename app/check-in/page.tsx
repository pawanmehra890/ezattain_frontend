'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { getRooms, type Room } from '@/lib/api/rooms';
import { getRoomBeds, getBedUser, checkIn, checkOut, type BedUser } from '@/lib/api/checkInOut';
import ConfirmationModal from '@/components/ConfirmationModal';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { getTodayISOInTimezone, getNowTimeInTimezone } from '@/lib/utils/timezone';
import { getPermissions } from '@/lib/permissions';

export default function CheckInPage() {
  const { user } = useAuth();
  const timezone = useTimezone();
  const permissions = getPermissions(user);
  const [actionType, setActionType] = useState<'check-in' | 'check-out'>('check-in'); // Keep internal as check-in/check-out for API
  const [rooms, setRooms] = useState<Room[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<string>('');
  const [selectedBed, setSelectedBed] = useState<string>('');
  const [beds, setBeds] = useState<BedUser[]>([]);
  const [bedUserDetails, setBedUserDetails] = useState<BedUser | null>(null);
  const [isLoadingRooms, setIsLoadingRooms] = useState(false);
  const [isLoadingBeds, setIsLoadingBeds] = useState(false);
  const [isLoadingBedUser, setIsLoadingBedUser] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [attendanceDate, setAttendanceDate] = useState<string>('');
  const [attendanceTime, setAttendanceTime] = useState<string>('');
  const [roomSearch, setRoomSearch] = useState<string>('');
  const [bedSearch, setBedSearch] = useState<string>('');
  const [showRoomDropdown, setShowRoomDropdown] = useState(false);
  const [showBedDropdown, setShowBedDropdown] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);

  // Helper function to format date as YYYY-MM-DD
  const formatDate = (date: Date | string): string => {
    if (typeof date === 'string') {
      // If already a string, validate and return if valid format
      if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return date;
      }
      // Try to parse and format
      const parsed = new Date(date);
      if (!isNaN(parsed.getTime())) {
        const year = parsed.getFullYear();
        const month = String(parsed.getMonth() + 1).padStart(2, '0');
        const day = String(parsed.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      }
      return '';
    }
    // If Date object, format it
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Fetch rooms on mount
  useEffect(() => {
    fetchRooms();
    // Set default date and time to current
    setAttendanceDate(getTodayISOInTimezone(timezone));
    setAttendanceTime(getNowTimeInTimezone(timezone));
  }, []);

  // Fetch beds when room is selected
  useEffect(() => {
    if (selectedRoom) {
      fetchBeds(selectedRoom);
      setSelectedBed('');
      setBedUserDetails(null);
      setBedSearch('');
    } else {
      setBeds([]);
      setSelectedBed('');
      setBedUserDetails(null);
      setBedSearch('');
    }
  }, [selectedRoom]);

  // Fetch bed user details when bed is selected
  useEffect(() => {
    if (selectedRoom && selectedBed) {
      fetchBedUser(selectedRoom, selectedBed);
    } else {
      setBedUserDetails(null);
    }
  }, [selectedRoom, selectedBed]);

  const fetchRooms = async () => {
    setIsLoadingRooms(true);
    try {
      const response = await getRooms({ noPagination: true });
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


  const fetchBeds = async (roomNumber: string) => {
    setIsLoadingBeds(true);
    try {
      const response = await getRoomBeds(roomNumber, user?.shelterId || undefined);
      if (response.error) {
        toast.error(response.error);
        setBeds([]);
      } else if (response.data) {
        // Ensure beds is always an array
        const bedsData = Array.isArray(response.data) ? response.data : [response.data];
        // Show all beds in dropdown
        setBeds(bedsData);
      } else {
        setBeds([]);
      }
    } catch (error) {
      toast.error('Failed to fetch beds');
      setBeds([]);
    } finally {
      setIsLoadingBeds(false);
    }
  };

  const fetchBedUser = async (roomNumber: string, bedNumber: string) => {
    setIsLoadingBedUser(true);
    try {
      const response = await getBedUser(roomNumber, bedNumber, user?.shelterId || undefined);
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


  const handleSubmit = async () => {
    // Close confirmation modal once user confirms
    setIsConfirmOpen(false);

    if (!selectedRoom || !selectedBed) {
      toast.error('Please select a room and bed');
      return;
    }

    if (actionType === 'check-in') {
      if (!bedUserDetails || !bedUserDetails.assignedUser) {
        toast.error('Bed is not assigned to any user. Please assign a user to the bed first.');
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
        // Generate attendance time in ISO 8601 format from selected date and time
        const attendanceDateTime = attendanceDate && attendanceTime
          ? new Date(`${attendanceDate}T${attendanceTime}:00`).toISOString()
          : new Date().toISOString();

        const response = await checkIn({
          roomNumber: selectedRoom,
          bedNumber: selectedBed,
          enrollId: enrollId,
          attendanceTime: attendanceDateTime,
        });

        if (response.error) {
          toast.error(response.error);
        } else {
          toast.success('Arrive successful!');
          // Reset form
          setSelectedBed('');
          setBedUserDetails(null);
          // Refresh data
          await fetchBeds(selectedRoom);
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
        // Generate attendance time in ISO 8601 format from selected date and time
        const attendanceDateTime = attendanceDate && attendanceTime
          ? new Date(`${attendanceDate}T${attendanceTime}:00`).toISOString()
          : new Date().toISOString();

        const response = await checkOut({
          roomNumber: selectedRoom,
          bedNumber: selectedBed,
          enrollId: enrollId,
          attendanceTime: attendanceDateTime,
        });

        if (response.error) {
          toast.error(response.error);
        } else {
          toast.success('Departure successful!');
          // Reset form
          setSelectedBed('');
          setBedUserDetails(null);
          // Refresh data
          await fetchBeds(selectedRoom);
        }
      } catch (error) {
        toast.error('Failed to check out');
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  if (!permissions.canCheckInOut) {
    return (
      <div className="text-center py-8">
        <p className="text-gray-600 dark:text-gray-400">You don&apos;t have permission to access this page.</p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Arrive / Departure</h1>
        <p className="text-gray-600 dark:text-gray-400">Manage client arrivals and departures</p>
      </div>

      {/* Action Type Selection - 2 Columns */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-6 mb-6">
        <div className="mb-4 w-1/2">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Action Type <span className="text-red-500">*</span>
          </label>
          <select
            value={actionType}
            onChange={(e) => {
              const newActionType = e.target.value as 'check-in' | 'check-out';
              setActionType(newActionType);
              setSelectedBed('');
              setBedUserDetails(null);
            }}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
          >
            <option value="check-in">Arrive</option>
            <option value="check-out">Departure</option>
          </select>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setIsConfirmOpen(true);
          }}
          className="space-y-4"
        >
          {/* Room and Bed Selection - 2 Columns in One Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Room Selection - Searchable */}
            <div className="relative">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Room Number <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={roomSearch !== '' ? roomSearch : (selectedRoom ? rooms.find(r => r.roomNumber === selectedRoom)?.roomNumber || '' : '')}
                  onChange={(e) => {
                    setRoomSearch(e.target.value);
                    setShowRoomDropdown(true);
                    if (!e.target.value) {
                      setSelectedRoom('');
                    }
                  }}
                  onFocus={(e) => {
                    if (selectedRoom && !roomSearch) {
                      setRoomSearch(selectedRoom);
                    }
                    setShowRoomDropdown(true);
                  }}
                  onBlur={() => setTimeout(() => setShowRoomDropdown(false), 200)}
                  placeholder="Search or select a room"
                  disabled={isLoadingRooms}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50"
                />
                {showRoomDropdown && (
                  <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-60 overflow-auto">
                    {rooms
                      .filter((room) =>
                        room.roomNumber.toLowerCase().includes(roomSearch.toLowerCase()) ||
                        room.floor.toString().includes(roomSearch)
                      )
                      .map((room) => (
                        <div
                          key={room.id}
                          onClick={() => {
                            setSelectedRoom(room.roomNumber);
                            setRoomSearch('');
                            setShowRoomDropdown(false);
                          }}
                          className="px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer text-gray-900 dark:text-white"
                        >
                          {room.roomNumber} (Floor {room.floor})
                        </div>
                      ))}
                    {rooms.filter((room) =>
                      room.roomNumber.toLowerCase().includes(roomSearch.toLowerCase()) ||
                      room.floor.toString().includes(roomSearch)
                    ).length === 0 && (
                        <div className="px-4 py-2 text-gray-500 dark:text-gray-400 text-sm">
                          No rooms found
                        </div>
                      )}
                  </div>
                )}
              </div>
            </div>

            {/* Bed Selection - Searchable */}
            <div className="relative">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Bed Number <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={bedSearch !== '' ? bedSearch : (selectedBed ? beds.find(b => b.bedNumber === selectedBed)?.bedNumber || '' : '')}
                  onChange={(e) => {
                    setBedSearch(e.target.value);
                    setShowBedDropdown(true);
                    if (!e.target.value) {
                      setSelectedBed('');
                      setBedUserDetails(null);
                    }
                  }}
                  onFocus={(e) => {
                    if (selectedBed && !bedSearch) {
                      setBedSearch(selectedBed);
                    }
                    if (selectedRoom) {
                      setShowBedDropdown(true);
                    }
                  }}
                  onBlur={() => setTimeout(() => setShowBedDropdown(false), 200)}
                  placeholder={selectedRoom ? "Search or select a bed" : "Select a room first"}
                  disabled={!selectedRoom || isLoadingBeds}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50"
                />
                {showBedDropdown && selectedRoom && (
                  <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg max-h-60 overflow-auto">
                    {beds
                      .filter((bed) =>
                        bed.bedNumber.toLowerCase().includes(bedSearch.toLowerCase())
                      )
                      .map((bed) => (
                        <div
                          key={bed.bedNumber}
                          onClick={() => {
                            setSelectedBed(bed.bedNumber);
                            setBedSearch('');
                            setShowBedDropdown(false);
                          }}
                          className="px-4 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 cursor-pointer text-gray-900 dark:text-white"
                        >
                          {bed.bedNumber}
                        </div>
                      ))}
                    {beds.filter((bed) =>
                      bed.bedNumber.toLowerCase().includes(bedSearch.toLowerCase())
                    ).length === 0 && (
                        <div className="px-4 py-2 text-gray-500 dark:text-gray-400 text-sm">
                          No beds found
                        </div>
                      )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Attendance Date and Time */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Attendance Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={attendanceDate}
                disabled
                readOnly
                required
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Attendance Time <span className="text-red-500">*</span>
              </label>
              <input
                type="time"
                value={attendanceTime}
                onChange={(e) => setAttendanceTime(e.target.value)}
                required
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>
          </div>

          {/* Bed User Details Preview */}
          {selectedBed && (
            <div className="bg-gray-50 dark:bg-gray-900 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Bed Details Preview</h3>
              {isLoadingBedUser ? (
                <div className="text-center py-4 text-gray-500 dark:text-gray-400">Loading bed details...</div>
              ) : bedUserDetails && bedUserDetails.assignedUser ? (
                <div className="space-y-3">


                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                      Client Name
                    </label>
                    <input
                      type="text"
                      value={bedUserDetails.assignedUser.name}
                      disabled
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed"
                    />
                  </div>




                </div>
              ) : (
                <div>
                  <span className="px-2 py-1 text-xs rounded-full bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200">
                    Available - No user assigned
                  </span>
                </div>
              )}
            </div>
          )}


          {/* Submit Button */}
          <div className="flex justify-end gap-3 pt-4">
            <button
              type="submit"
              disabled={isSubmitting || !selectedRoom || !selectedBed}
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
                'Arrive'
              ) : (
                'Departure'
              )}
            </button>
          </div>
        </form>
      </div>
      <ConfirmationModal
        isOpen={isConfirmOpen}
        onClose={() => {
          if (!isSubmitting) setIsConfirmOpen(false);
        }}
        onConfirm={() => {
          if (!isSubmitting) {
            void handleSubmit();
          }
        }}
        title={actionType === 'check-in' ? 'Confirm Arrive' : 'Confirm Departure'}
        message="Submission is final and cannot be edited or deleted. Proceed?"
        confirmText={'Submit'}
        cancelText="No, Go Back"
        confirmButtonColor={'blue'}
        isLoading={isSubmitting}
      />
    </div>
  );
}
