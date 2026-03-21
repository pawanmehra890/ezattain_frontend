'use client';

import { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { getRoomsWithAssignments, unassignBed, getAllBedAssignments, type RoomWithAssignments } from '@/lib/api/rooms';
import ConfirmationModal from '@/components/ConfirmationModal';
import { useAuth } from '@/contexts/AuthContext';
import { getPermissions } from '@/lib/permissions';

export default function BedAssignmentsPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = useAuth();
  const permissions = getPermissions(user);
  const roomId = searchParams.get('roomId');
  const [rooms, setRooms] = useState<RoomWithAssignments[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterFloor, setFilterFloor] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [isUnassignModalOpen, setIsUnassignModalOpen] = useState(false);
  const [bedToUnassign, setBedToUnassign] = useState<{ roomId: string; bedNumber: string } | null>(null);
  const [isUnassigning, setIsUnassigning] = useState(false);

  useEffect(() => {
    fetchRooms();
  }, []);

  const fetchRooms = async () => {
    setIsLoading(true);
    try {
      // Try to use getAllBedAssignments first, fallback to getRoomsWithAssignments
      let response = await getAllBedAssignments();
      if (response.error) {
        // Fallback to getRoomsWithAssignments
        response = await getRoomsWithAssignments();
      }

      if (response.error) {
        toast.error(response.error);
      } else if (response.data) {
        let roomsData = response.data.rooms;

        // Filter by roomId if provided
        if (roomId) {
          roomsData = roomsData.filter(room => room.roomId === roomId);
        }

        setRooms(roomsData);
      }
    } catch (error) {
      toast.error('Failed to fetch bed assignments');
    } finally {
      setIsLoading(false);
    }
  };

  const handleUnassignBedClick = (roomId: string, bedNumber: string) => {
    setBedToUnassign({ roomId, bedNumber });
    setIsUnassignModalOpen(true);
  };

  const handleUnassignBedConfirm = async () => {
    if (!bedToUnassign) {
      toast.error('Invalid bed selected');
      return;
    }

    setIsUnassigning(true);
    try {
      const response = await unassignBed(bedToUnassign.roomId, bedToUnassign.bedNumber);

      if (response.error) {
        toast.error(response.error);
      } else {
        toast.success('Bed unassigned successfully!');
        setIsUnassignModalOpen(false);
        setBedToUnassign(null);
        await fetchRooms();
      }
    } catch (error) {
      toast.error('Failed to unassign bed');
    } finally {
      setIsUnassigning(false);
    }
  };

  // Get all unique floors
  const floors = Array.from(new Set(rooms.map(room => room.floor))).sort((a, b) => a - b);

  // Filter rooms
  const filteredRooms = rooms.filter((room) => {
    const matchesSearch =
      room.roomNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
      room.beds.some(bed =>
        bed.bedNumber.toLowerCase().includes(searchQuery.toLowerCase()) ||
        bed.assignedUser?.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        bed.assignedUser?.enrollId.toLowerCase().includes(searchQuery.toLowerCase())
      );

    const matchesFloor = filterFloor === 'all' || room.floor.toString() === filterFloor;

    const matchesStatus = filterStatus === 'all' ||
      (filterStatus === 'assigned' && room.assignedBeds > 0) ||
      (filterStatus === 'unassigned' && room.assignedBeds === 0);

    return matchesSearch && matchesFloor && matchesStatus;
  });

  // Flatten beds for table display
  const allBeds = filteredRooms.flatMap(room =>
    room.beds.map(bed => ({
      ...bed,
      roomNumber: room.roomNumber,
      roomId: room.roomId,
      floor: room.floor,
    }))
  );

  const getStatusBadge = (bed: RoomWithAssignments['beds'][0]) => {
    if (bed.assignedUser) {
      return (
        <span className="px-2 py-1 text-xs rounded-full bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200">
          Assigned
        </span>
      );
    }
    return (
      <span className="px-2 py-1 text-xs rounded-full bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300">
        Unassigned
      </span>
    );
  };

  const getActiveBadge = (isActive: boolean) => {
    if (isActive) {
      return (
        <span className="px-2 py-1 text-xs rounded-full bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200">
          Active
        </span>
      );
    }
    return (
      <span className="px-2 py-1 text-xs rounded-full bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200">
        Inactive
      </span>
    );
  };

  if (!permissions.canViewRooms) {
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
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Bed Assignments</h1>
          <p className="text-gray-600 dark:text-gray-400">View all bed assignments across rooms</p>
        </div>
        <button
          onClick={() => router.push('/rooms-beds')}
          className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors cursor-pointer"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
          Back to Rooms
        </button>
      </div>

      {/* Filters */}
      <div className="mb-6 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Search
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg
                  className="w-5 h-5 text-gray-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Search by room, bed, or client name..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Floor
            </label>
            <select
              value={filterFloor}
              onChange={(e) => setFilterFloor(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            >
              <option value="all">All Floors</option>
              {floors.map((floor) => (
                <option key={floor} value={floor.toString()}>
                  Floor {floor}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Status
            </label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            >
              <option value="all">All Status</option>
              <option value="assigned">Assigned</option>
              <option value="unassigned">Unassigned</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 overflow-hidden">
        {isLoading ? (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">Loading bed assignments...</div>
        ) : allBeds.length === 0 ? (
          <div className="text-center py-8 text-gray-500 dark:text-gray-400">No bed assignments found</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    S.No.
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Room Number
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Floor
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Bed Number
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Active
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Assigned To
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Enroll ID
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Contact
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {allBeds.map((bed, index) => (
                  <tr key={`${bed.roomId}-${bed.bedNumber}-${index}`} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                      {index + 1}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                      {bed.roomNumber}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                      {bed.floor}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                      {bed.bedNumber}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getStatusBadge(bed)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getActiveBadge(bed.isActive)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                      {bed.assignedUser?.name || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                      {bed.assignedUser?.enrollId || '-'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                      <div className="flex flex-col">
                        {bed.assignedUser?.email && (
                          <span>{bed.assignedUser.email}</span>
                        )}
                        {bed.assignedUser?.phone && (
                          <span className="text-xs text-gray-500 dark:text-gray-400">{bed.assignedUser.phone}</span>
                        )}
                        {!bed.assignedUser?.email && !bed.assignedUser?.phone && '-'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      {(bed.assignedUserId || bed.status === 'occupied') && permissions.canManageRooms ? (
                        <button
                          onClick={() => handleUnassignBedClick(bed.roomId, bed.bedNumber)}
                          className="text-orange-600 dark:text-orange-400 hover:text-orange-800 dark:hover:text-orange-600"
                          title="Unassign Bed"
                        >
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
                            />
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth={2}
                              d="M6 6l12 12M6 18L18 6"
                            />
                          </svg>
                        </button>
                      ) : (
                        '-'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Summary */}
      {!isLoading && filteredRooms.length > 0 && (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
            <div className="text-sm text-gray-600 dark:text-gray-400">Total Rooms</div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white">{filteredRooms.length}</div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
            <div className="text-sm text-gray-600 dark:text-gray-400">Total Beds</div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white">
              {filteredRooms.reduce((sum, room) => sum + room.totalBeds, 0)}
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
            <div className="text-sm text-gray-600 dark:text-gray-400">Assigned Beds</div>
            <div className="text-2xl font-bold text-green-600 dark:text-green-400">
              {filteredRooms.reduce((sum, room) => sum + room.assignedBeds, 0)}
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
            <div className="text-sm text-gray-600 dark:text-gray-400">Unassigned Beds</div>
            <div className="text-2xl font-bold text-gray-600 dark:text-gray-400">
              {filteredRooms.reduce((sum, room) => sum + (room.totalBeds - room.assignedBeds), 0)}
            </div>
          </div>
        </div>
      )}

      {/* Unassign Bed Confirmation Modal */}
      <ConfirmationModal
        isOpen={isUnassignModalOpen}
        onClose={() => {
          setIsUnassignModalOpen(false);
          setBedToUnassign(null);
        }}
        onConfirm={handleUnassignBedConfirm}
        title="Unassign Bed"
        message={
          bedToUnassign
            ? `Are you sure you want to unassign bed ${bedToUnassign.bedNumber}?`
            : 'Are you sure you want to unassign this bed?'
        }
        confirmText="Unassign"
        cancelText="Cancel"
        confirmButtonColor="red"
        isLoading={isUnassigning}
      />
    </div>
  );
}

