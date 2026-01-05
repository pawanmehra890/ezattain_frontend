'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { getRooms, type Room } from '@/lib/api/rooms';
import { getRoomBeds, getBedUser, checkIn, checkOut, type BedUser } from '@/lib/api/checkInOut';

export default function CheckInPage() {
  const [actionType, setActionType] = useState<'check-in' | 'check-out'>('check-in');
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

  // Fetch rooms on mount
  useEffect(() => {
    fetchRooms();
    // Set default date and time to current
    const now = new Date();
    setAttendanceDate(now.toISOString().split('T')[0]);
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    setAttendanceTime(`${hours}:${minutes}`);
  }, []);

  // Fetch beds when room is selected
  useEffect(() => {
    if (selectedRoom) {
      fetchBeds(selectedRoom);
      setSelectedBed('');
      setBedUserDetails(null);
    } else {
      setBeds([]);
      setSelectedBed('');
      setBedUserDetails(null);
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
      const response = await getRooms();
      if (response.error) {
        toast.error(response.error);
      } else if (response.data) {
        setRooms(response.data);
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
      const response = await getRoomBeds(roomNumber);
      if (response.error) {
        toast.error(response.error);
        setBeds([]);
      } else if (response.data) {
        // Ensure beds is always an array
        const bedsData = Array.isArray(response.data) ? response.data : [response.data];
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
      const response = await getBedUser(roomNumber, bedNumber);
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


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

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
          toast.success('Check-in successful!');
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
          toast.success('Check-out successful!');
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
                <option key={room._id} value={room.roomNumber}>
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

          {/* Attendance Date and Time */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Attendance Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={attendanceDate}
                onChange={(e) => setAttendanceDate(e.target.value)}
                required
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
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
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Status:</span>
                    <span className="px-2 py-1 text-xs rounded-full bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200">
                      Occupied
                    </span>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                      Bed Number
                    </label>
                    <input
                      type="text"
                      value={bedUserDetails.bedNumber}
                      disabled
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed"
                    />
                  </div>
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
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                      Enroll ID
                    </label>
                    <input
                      type="text"
                      value={bedUserDetails.assignedUser.enrollId}
                      disabled
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                      Staff Number
                    </label>
                    <input
                      type="text"
                      value={bedUserDetails.assignedUser.staffNumber}
                      disabled
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed"
                    />
                  </div>
                  {bedUserDetails.assignedUser.email && (
                    <div>
                      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                        Email
                      </label>
                      <input
                        type="email"
                        value={bedUserDetails.assignedUser.email}
                        disabled
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed"
                      />
                    </div>
                  )}
                  {bedUserDetails.assignedUser.phone && (
                    <div>
                      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                        Phone
                      </label>
                      <input
                        type="tel"
                        value={bedUserDetails.assignedUser.phone}
                        disabled
                        className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                      Department ID
                    </label>
                    <input
                      type="text"
                      value={bedUserDetails.assignedUser.departmentId}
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
                'Check In'
              ) : (
                'Check Out'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
