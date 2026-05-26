'use client';

import { useState, useEffect } from 'react';
import { SortableHeader, SortOrder } from '@/components/SortableHeader';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import Modal from '@/components/Modal';
import { getRooms, createRoomWithBeds, updateRoomStatus, deleteRoom, type Room, type Bed, type GetRoomsFilters } from '@/lib/api/rooms';
import { getShelters, type Shelter } from '@/lib/api/shelters';
import ConfirmationModal from '@/components/ConfirmationModal';
import Pagination from '@/components/Pagination';
import { useAuth } from '@/contexts/AuthContext';
import { getPermissions } from '@/lib/permissions';
import CompanyDropdown from '@/components/CompanyDropdown';
import { type Company } from '@/lib/api/companies';

export default function RoomsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const permissions = getPermissions(user);

  // States
  const [rooms, setRooms] = useState<Room[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalRooms, setTotalRooms] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [isLoading, setIsLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isDeleteRoomModalOpen, setIsDeleteRoomModalOpen] = useState(false);
  const [roomToDelete, setRoomToDelete] = useState<Room | null>(null);
  const [isDeletingRoom, setIsDeletingRoom] = useState(false);

  const [isRoomStatusModalOpen, setIsRoomStatusModalOpen] = useState(false);
  const [roomStatusTarget, setRoomStatusTarget] = useState<{ room: Room; action: 'out of order' | 'vacant' } | null>(null);
  const [isUpdatingRoomStatus, setIsUpdatingRoomStatus] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    roomNumber: '',
    shelterId: '',
    floor: '' as string | number,
    beds: [{ bedNumber: '', isActive: true }] as Bed[],
  });

  // Filter states
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [selectedShelterId, setSelectedShelterId] = useState<string>('');
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [filterRoomNumber, setFilterRoomNumber] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');

  // Sorting
  const [sortBy, setSortBy] = useState<string>('roomNumber');
  const [sortOrder, setSortOrder] = useState<SortOrder>('ASC');

  // Fetch shelters on mount
  useEffect(() => {
    const fetchShelters = async () => {
      try {
        const response = await getShelters({ noPagination: true });
        if (response.data?.data) {
          const sheltersData = Array.isArray(response.data.data) ? response.data.data : [];
          setShelters(sheltersData);
        }
      } catch (error) {
        console.error('Failed to fetch facilities:', error);
      }
    };
    fetchShelters();
  }, []);

  // Fetch rooms on mount and shelter changes
  useEffect(() => {
    if (!user) return;
    fetchRooms();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedShelterId, user]);

  // Synchronize selectedShelterId with the globally active facility (user.shelterId)
  useEffect(() => {
    if (user?.role === 'company') {
      setSelectedShelterId(user.shelterId || '');
    } else if (user?.shelterId) {
      setSelectedShelterId(user.shelterId);
    }
  }, [user?.shelterId, user?.role]);

  const fetchRooms = async (sortByOverride?: string, sortOrderOverride?: 'ASC' | 'DESC') => {
    setIsLoading(true);
    try {
      const filters: GetRoomsFilters = {};

      if (selectedShelterId) {
        filters.shelterId = selectedShelterId;
      }

      if (filterRoomNumber.trim()) {
        filters.room = filterRoomNumber.trim();
      }

      const activeSortBy = sortByOverride || sortBy;
      const activeSortOrder = sortOrderOverride || sortOrder;

      const response = await getRooms({
        ...filters,
        noPagination: true,
        sortBy: activeSortBy,
        sortOrder: activeSortOrder
      });

      if (response.error) {
        toast.error(response.error);
      } else if (response.data) {
        let fetchedRooms = response.data.data || [];

        // Apply status filter on unique rooms
        if (filterStatus) {
          fetchedRooms = fetchedRooms.filter((room) => {
            const hasBeds = room.beds && room.beds.length > 0;
            const occupied = room.beds?.filter(b => b.status === 'occupied').length || 0;
            const outOfOrder = room.beds?.filter(b => b.status === 'out of order' || !b.isActive).length || 0;
            const vacant = hasBeds ? room.beds.length - occupied - outOfOrder : 0;

            if (filterStatus === 'Vacant') return vacant > 0;
            if (filterStatus === 'Occupied') return occupied > 0;
            if (filterStatus === 'Out of Order') return outOfOrder > 0;
            return true;
          });
        }

        setRooms(fetchedRooms);
        setTotalRooms(fetchedRooms.length);
        setTotalPages(Math.ceil(fetchedRooms.length / pageSize) || 1);
      }
    } catch (error) {
      toast.error('Failed to fetch rooms');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOpenModal = () => {
    setFormData({
      roomNumber: '',
      shelterId: selectedShelterId || (user?.shelterId ?? ''),
      floor: '',
      beds: [{ bedNumber: '', isActive: true }],
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setFormData({
      roomNumber: '',
      shelterId: '',
      floor: '',
      beds: [{ bedNumber: '', isActive: true }],
    });
  };

  const handleRoomNumberChange = (roomNumber: string) => {
    setFormData((prev) => {
      const updatedBeds = prev.beds.map((bed, index) => {
        let alphabetPart = '';
        if (bed.bedNumber.includes('-')) {
          alphabetPart = bed.bedNumber.split('-')[1] || '';
        } else {
          const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
          alphabetPart = letters[index % letters.length];
        }
        alphabetPart = alphabetPart.toUpperCase();

        return {
          ...bed,
          bedNumber: roomNumber && alphabetPart ? `${roomNumber}-${alphabetPart}` : '',
        };
      });
      return {
        ...prev,
        roomNumber,
        beds: updatedBeds,
      };
    });
  };

  const handleAddBed = () => {
    setFormData((prev) => {
      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const nextLetter = letters[prev.beds.length % letters.length];
      const newBed: Bed = {
        bedNumber: prev.roomNumber ? `${prev.roomNumber}-${nextLetter}` : `-${nextLetter}`,
        isActive: true,
      };
      return {
        ...prev,
        beds: [...prev.beds, newBed],
      };
    });
  };

  const handleRemoveBed = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      beds: prev.beds.filter((_, i) => i !== index),
    }));
  };

  const handleBedNumberChange = (index: number, alphabetPart: string) => {
    setFormData((prev) => {
      const roomNumber = prev.roomNumber;
      const cleanAlphabet = alphabetPart.toUpperCase().replace(/[^A-Z]/g, '');

      let newBedNumber = '';
      if (roomNumber && cleanAlphabet) {
        newBedNumber = `${roomNumber}-${cleanAlphabet}`;
      } else if (cleanAlphabet) {
        newBedNumber = `-${cleanAlphabet}`;
      } else if (roomNumber) {
        newBedNumber = roomNumber;
      }

      return {
        ...prev,
        beds: prev.beds.map((bed, i) =>
          i === index
            ? {
              ...bed,
              bedNumber: newBedNumber || bed.bedNumber
            }
            : bed
        ),
      };
    });
  };

  const handleBedActiveChange = (index: number, isActive: boolean) => {
    setFormData((prev) => ({
      ...prev,
      beds: prev.beds.map((bed, i) => (i === index ? { ...bed, isActive } : bed)),
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.roomNumber.trim()) {
      toast.error('Please enter a room number');
      return;
    }

    if (!formData.floor || formData.floor === '') {
      toast.error('Please enter a floor number');
      return;
    }

    if (formData.beds.length === 0) {
      toast.error('Please add at least one bed');
      return;
    }

    const invalidBeds = formData.beds.filter((bed) => !bed.bedNumber.trim());
    if (invalidBeds.length > 0) {
      toast.error('Please enter bed numbers for all beds');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await createRoomWithBeds({
        roomNumber: formData.roomNumber.trim(),
        floor: typeof formData.floor === 'string' ? parseInt(formData.floor) : formData.floor,
        shelterId: formData.shelterId || selectedShelterId || (user?.shelterId ?? ''),
        beds: formData.beds.map((bed) => ({
          bedNumber: bed.bedNumber.trim(),
          status: (bed.isActive ? 'vacant' : 'out of order') as 'vacant' | 'out of order',
        })),
      });

      if (response.error) {
        toast.error(response.error);
      } else {
        toast.success('Room created successfully!');
        handleCloseModal();
        await fetchRooms();
      }
    } catch (error) {
      toast.error('Failed to create room');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Whole-Room status update confirmation
  const handleRoomStatusClick = (room: Room, action: 'out of order' | 'vacant') => {
    setRoomStatusTarget({ room, action });
    setIsRoomStatusModalOpen(true);
  };

  const handleRoomStatusConfirm = async () => {
    if (!roomStatusTarget) return;
    const roomId = roomStatusTarget.room.id;
    if (!roomId) { toast.error('Room ID not found'); return; }
    setIsUpdatingRoomStatus(true);
    try {
      const response = await updateRoomStatus(roomId, roomStatusTarget.action);
      if (response.error) {
        toast.error(response.error);
      } else {
        toast.success(
          roomStatusTarget.action === 'out of order'
            ? `Room ${roomStatusTarget.room.roomNumber} marked as Out of Order`
            : `Room ${roomStatusTarget.room.roomNumber} restored to Vacant`
        );
        setIsRoomStatusModalOpen(false);
        setRoomStatusTarget(null);
        await fetchRooms();
      }
    } catch (error: any) {
      toast.error(error?.message || 'Failed to update room status');
    } finally {
      setIsUpdatingRoomStatus(false);
    }
  };

  // Delete Room
  const handleDeleteRoomClick = (room: Room) => {
    setRoomToDelete(room);
    setIsDeleteRoomModalOpen(true);
  };

  const handleDeleteRoomConfirm = async () => {
    if (!roomToDelete || !roomToDelete.id) {
      toast.error('Invalid room selected');
      return;
    }

    setIsDeletingRoom(true);
    try {
      const response = await deleteRoom(roomToDelete.id);
      if (response.error) {
        toast.error(response.error, { duration: 4000 });
      } else {
        toast.success('Room deleted successfully!');
        setIsDeleteRoomModalOpen(false);
        setRoomToDelete(null);
        await fetchRooms();
      }
    } catch (error) {
      toast.error('Failed to delete room');
    } finally {
      setIsDeletingRoom(false);
    }
  };

  const handleSort = (field: string, order: SortOrder) => {
    setSortBy(field);
    setSortOrder(order);
    setCurrentPage(1);
    fetchRooms(field, order);
  };

  const handleSearch = () => {
    setCurrentPage(1);
    fetchRooms();
  };

  const handleReset = async () => {
    const shelterId = user?.role === 'company' ? (user?.shelterId ?? '') : '';
    setSelectedShelterId(shelterId);
    setSelectedCompany(null);
    setFilterRoomNumber('');
    setFilterStatus('');
    setCurrentPage(1);
    setIsLoading(true);
    try {
      const response = await getRooms({
        noPagination: true,
        shelterId: shelterId || undefined,
      });
      if (response.data) {
        const fetched = response.data.data || [];
        setRooms(fetched);
        setTotalRooms(fetched.length);
        setTotalPages(Math.ceil(fetched.length / pageSize) || 1);
      }
    } catch {
      toast.error('Failed to reset rooms');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div>
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Rooms</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">Manage physical room details and capacity</p>
        </div>
        <div>
          {/* {(permissions.canAddRoom || permissions.canManageRooms) && (
            <button
              onClick={handleOpenModal}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Room
            </button>
          )} */}
        </div>
      </div>

      {/* Filters Section */}
      <div className="mb-6 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
        <div className="flex flex-wrap items-end gap-4">
          {/* Company Filter — admin only */}
          {user?.role === 'admin' && (
            <div className="flex-1 min-w-[160px]">
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Company
              </label>
              <CompanyDropdown
                value={selectedCompany?.id}
                onChange={(company) => {
                  setSelectedCompany(company);
                  setSelectedShelterId('');
                  setCurrentPage(1);
                }}
                placeholder="All Companies"
              />
            </div>
          )}

          {/* Facility Filter */}
          {user?.role === 'admin' && (
            <div className="flex-1 min-w-[160px]">
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Facility
              </label>
              <select
                value={selectedShelterId}
                onChange={(e) => { setSelectedShelterId(e.target.value); setCurrentPage(1); }}
                className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              >
                <option value="">All Facilities</option>
                {shelters
                  .filter((s) => !selectedCompany || s.organisationId === selectedCompany.id)
                  .map((shelter) => (
                    <option key={shelter._id} value={shelter._id}>
                      {shelter.name}
                    </option>
                  ))}
              </select>
            </div>
          )}



        </div>
      </div>

      {isLoading ? (
        <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
          <svg className="animate-spin h-8 w-8 mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
          </svg>
          Loading rooms...
        </div>
      ) : (
        <>
          {rooms.length > 0 ? (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
              <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Rooms List</h2>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                      Total: {rooms.length} rooms | Page {currentPage} of {totalPages || 1}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">Show:</label>
                    <select
                      value={pageSize}
                      onChange={(e) => { setPageSize(Number(e.target.value)); setCurrentPage(1); }}
                      className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                    >
                      <option value={15}>15</option>
                      <option value={25}>25</option>
                      <option value={50}>50</option>
                      <option value={100}>100</option>
                    </select>
                    <span className="text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">per page</span>
                  </div>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                  <thead className="bg-gray-50 dark:bg-gray-900">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">S. No</th>
                      <SortableHeader label="Room No." field="roomNumber" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                      <SortableHeader label="Floor" field="floor" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Total Beds</th>
                      {user?.role === 'admin' && (
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Facility</th>
                      )}

                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                    {rooms
                      .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                      .map((room, index) => {
                        const serialNo = (currentPage - 1) * pageSize + index + 1;
                        const totalBedsCount = room.beds?.length || 0;
                        const occupiedCount = room.beds?.filter(b => b.status === 'occupied').length || 0;
                        const outOfOrderCount = room.beds?.filter(b => b.status === 'out of order' || !b.isActive).length || 0;

                        return (
                          <tr key={`${room.id}-${serialNo}`} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                              {serialNo}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-sm font-semibold text-gray-900 dark:text-white">
                              {room.roomNumber}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                              Floor {room.floor}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                              {totalBedsCount} {totalBedsCount === 1 ? 'bed' : 'beds'}
                            </td>


                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
              <Pagination
                currentPage={currentPage}
                total={rooms.length}
                totalPages={totalPages}
                pageSize={pageSize}
                onPageChange={(page) => setCurrentPage(page)}
              />
            </div>
          ) : (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-8 text-center text-gray-500 dark:text-gray-400 animate-fade-in">
              No rooms found. Click &quot;Add Room&quot; to create your first room.
            </div>
          )}
        </>
      )}

      {/* Add Room Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        accent="blue"
        title="Add New Room"
        description="Enter room details and add beds"
        maxWidth="2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="border-b border-gray-200 dark:border-gray-700 pb-4">
            {user?.role === 'admin' && (
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Facility
                </label>
                <select
                  value={formData.shelterId}
                  onChange={(e) => setFormData({ ...formData, shelterId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                  required
                >
                  <option value="">Select Facility</option>
                  {shelters.map((shelter) => (
                    <option key={shelter._id} value={shelter._id}>{shelter.name}</option>
                  ))}
                </select>
              </div>
            )}
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Room Details</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Room Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={formData.roomNumber}
                  onChange={(e) => {
                    const value = e.target.value.replace(/\D/g, '');
                    handleRoomNumberChange(value);
                  }}
                  placeholder="Enter room number"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Floor <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  value={formData.floor}
                  onChange={(e) => setFormData({ ...formData, floor: e.target.value ? parseInt(e.target.value) : '' })}
                  placeholder="e.g., 1"
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                />
              </div>
            </div>
          </div>

          <div className="pt-2">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Beds</h4>
              <button
                type="button"
                onClick={handleAddBed}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-sm bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors cursor-pointer"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add Bed
              </button>
            </div>
            <div className="space-y-3 max-h-60 overflow-y-auto pr-2">
              {formData.beds.map((bed, index) => {
                const bedParts = bed.bedNumber.split('-');
                const alphabetPart = bedParts[1] || '';

                return (
                  <div
                    key={index}
                    className="flex items-center gap-3 p-3 bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700"
                  >
                    <div className="flex-1">
                      <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Bed Number <span className="text-red-500">*</span>
                      </label>
                      <div className="flex items-center gap-1">
                        <span className="text-sm text-gray-500 dark:text-gray-400 font-medium">
                          {formData.roomNumber || 'Room'}-
                        </span>
                        <input
                          type="text"
                          required
                          maxLength={3}
                          value={alphabetPart}
                          onChange={(e) => handleBedNumberChange(index, e.target.value)}
                          placeholder="A"
                          className="w-16 px-2 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-white uppercase focus:ring-1 focus:ring-blue-500 focus:border-transparent outline-none"
                        />
                      </div>
                    </div>

                    <div className="w-32">
                      <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                        Initial Status
                      </label>
                      <select
                        value={bed.isActive ? 'true' : 'false'}
                        onChange={(e) => handleBedActiveChange(index, e.target.value === 'true')}
                        className="w-full px-2 py-1 border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-1 focus:ring-blue-500 focus:border-transparent outline-none"
                      >
                        <option value="true">Vacant</option>
                        <option value="false">Out of Order</option>
                      </select>
                    </div>

                    {formData.beds.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveBed(index)}
                        className="mt-5 text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600 cursor-pointer"
                        title="Remove Bed"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={handleCloseModal}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50"
            >
              {isSubmitting ? 'Creating...' : 'Create Room'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirmation Whole-Room Status Toggle */}
      <ConfirmationModal
        isOpen={isRoomStatusModalOpen}
        onClose={() => {
          setIsRoomStatusModalOpen(false);
          setRoomStatusTarget(null);
        }}
        onConfirm={handleRoomStatusConfirm}
        title={roomStatusTarget?.action === 'out of order' ? 'Mark Room Out of Order' : 'Restore Room to Vacant'}
        message={
          roomStatusTarget
            ? roomStatusTarget.action === 'out of order'
              ? `Are you sure you want to mark Room ${roomStatusTarget.room.roomNumber} as Out of Order? All beds will be disabled.`
              : `Are you sure you want to restore Room ${roomStatusTarget.room.roomNumber} to Vacant? All out-of-order beds will be set back to vacant.`
            : ''
        }
        confirmText={roomStatusTarget?.action === 'out of order' ? 'Mark Out of Order' : 'Restore to Vacant'}
        confirmButtonColor={roomStatusTarget?.action === 'out of order' ? 'yellow' : 'green'}
        isLoading={isUpdatingRoomStatus}
      />

      {/* Delete Room Confirmation Modal */}
      <ConfirmationModal
        isOpen={isDeleteRoomModalOpen}
        onClose={() => {
          setIsDeleteRoomModalOpen(false);
          setRoomToDelete(null);
        }}
        onConfirm={handleDeleteRoomConfirm}
        title="Delete Room"
        message={
          roomToDelete
            ? `Are you sure you want to delete Room ${roomToDelete.roomNumber}? This will also delete all beds in this room. This action cannot be undone.`
            : 'Are you sure you want to delete this room?'
        }
        confirmText="Delete"
        cancelText="Cancel"
        confirmButtonColor="red"
        isLoading={isDeletingRoom}
      />
    </div>
  );
}
