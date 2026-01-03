'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import Modal from '@/components/Modal';
import { getRooms, createRoomWithBeds, updateBedStatus, uploadRoomsExcel, deleteRoom, deleteBed, assignBed, unassignBed, type Room, type Bed } from '@/lib/api/rooms';
import { getAllClients, type ExtendedClient } from '@/lib/api/clients';
import ConfirmationModal from '@/components/ConfirmationModal';
import { useAuth } from '@/contexts/AuthContext';
import { getPermissions } from '@/lib/permissions';

export default function RoomsBedsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const permissions = getPermissions(user);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isBedStatusModalOpen, setIsBedStatusModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [bedStatusData, setBedStatusData] = useState({
    bedNumber: '',
    isActive: false,
  });
  const [isUpdatingBedStatus, setIsUpdatingBedStatus] = useState(false);
  const [isDeleteRoomModalOpen, setIsDeleteRoomModalOpen] = useState(false);
  const [isDeleteBedModalOpen, setIsDeleteBedModalOpen] = useState(false);
  const [roomToDelete, setRoomToDelete] = useState<Room | null>(null);
  const [bedToDelete, setBedToDelete] = useState<{ room: Room; bed: Bed } | null>(null);
  const [isDeletingRoom, setIsDeletingRoom] = useState(false);
  const [isDeletingBed, setIsDeletingBed] = useState(false);
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [bedToAssign, setBedToAssign] = useState<{ room: Room; bed: Bed } | null>(null);
  const [clients, setClients] = useState<ExtendedClient[]>([]);
  const [isLoadingClients, setIsLoadingClients] = useState(false);
  const [selectedClientId, setSelectedClientId] = useState<string>('');
  const [isAssigning, setIsAssigning] = useState(false);
  const [isUnassignModalOpen, setIsUnassignModalOpen] = useState(false);
  const [bedToUnassign, setBedToUnassign] = useState<{ room: Room; bed: Bed } | null>(null);
  const [isUnassigning, setIsUnassigning] = useState(false);
  const [formData, setFormData] = useState({
    roomNumber: '',
    floor: '' as string | number,
    beds: [{ bedNumber: '', isActive: false }] as Bed[],
  });

  // Fetch rooms on mount
  useEffect(() => {
    fetchRooms();
  }, []);

  const fetchRooms = async () => {
    setIsLoading(true);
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
      setIsLoading(false);
    }
  };

  const groupedRooms = rooms.reduce((acc, room) => {
    if (!acc[room.floor]) {
      acc[room.floor] = [];
    }
    acc[room.floor].push(room);
    return acc;
  }, {} as Record<number, Room[]>);

  const getBedColor = (bed: Bed) => {
    if (bed.status === 'occupied') {
      return 'border-red-500 bg-red-50 dark:bg-red-900/20';
    }
    return bed.isActive
      ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
      : 'border-blue-500 bg-blue-50 dark:bg-blue-900/20';
  };

  const getBedTextColor = (bed: Bed) => {
    if (bed.status === 'occupied') {
      return 'text-red-700 dark:text-red-300';
    }
    return bed.isActive
      ? 'text-green-700 dark:text-green-300'
      : 'text-blue-700 dark:text-blue-300';
  };

  const handleOpenModal = () => {
    setFormData({
      roomNumber: '',
      floor: '',
      beds: [{ bedNumber: '', isActive: false }],
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setFormData({
      roomNumber: '',
      floor: '',
      beds: [{ bedNumber: '', isActive: false }],
    });
  };

  // Auto-generate bed number when room number changes
  const handleRoomNumberChange = (roomNumber: string) => {
    setFormData((prev) => {
      const updatedBeds = prev.beds.map((bed, index) => {
        // Extract alphabet part from existing bed number (e.g., "201-B" -> "B")
        let alphabetPart = '';
        if (bed.bedNumber.includes('-')) {
          alphabetPart = bed.bedNumber.split('-')[1] || '';
        } else {
          // If no alphabet part, generate one
          const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
          alphabetPart = letters[index % letters.length];
        }

        // Capitalize alphabet part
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

  // Add a new bed
  const handleAddBed = () => {
    setFormData((prev) => {
      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const nextLetter = letters[prev.beds.length % letters.length];
      const newBed: Bed = {
        bedNumber: prev.roomNumber ? `${prev.roomNumber}-${nextLetter}` : `-${nextLetter}`,
        isActive: false,
      };
      return {
        ...prev,
        beds: [...prev.beds, newBed],
      };
    });
  };

  // Remove a bed
  const handleRemoveBed = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      beds: prev.beds.filter((_, i) => i !== index),
    }));
  };

  // Update bed number (only alphabet part is editable)
  const handleBedNumberChange = (index: number, alphabetPart: string) => {
    setFormData((prev) => {
      const roomNumber = prev.roomNumber;
      // Capitalize and filter to only allow letters
      const cleanAlphabet = alphabetPart.toUpperCase().replace(/[^A-Z]/g, '');

      // Build bed number: if room number exists, use it; otherwise just use the alphabet part with dash
      let newBedNumber = '';
      if (roomNumber && cleanAlphabet) {
        newBedNumber = `${roomNumber}-${cleanAlphabet}`;
      } else if (cleanAlphabet) {
        // Allow editing alphabet even if room number is not set yet
        newBedNumber = `-${cleanAlphabet}`;
      } else if (roomNumber) {
        // If alphabet is cleared but room number exists, keep room number part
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

  // Update bed active status
  const handleBedActiveChange = (index: number, isActive: boolean) => {
    setFormData((prev) => ({
      ...prev,
      beds: prev.beds.map((bed, i) => (i === index ? { ...bed, isActive } : bed)),
    }));
  };

  // Open bed status modal
  const handleOpenBedStatusModal = (room: Room, bed: Bed) => {
    setSelectedRoom(room);
    setBedStatusData({
      bedNumber: bed.bedNumber,
      isActive: bed.isActive,
    });
    setIsBedStatusModalOpen(true);
  };

  // Close bed status modal
  const handleCloseBedStatusModal = () => {
    setIsBedStatusModalOpen(false);
    setSelectedRoom(null);
    setBedStatusData({
      bedNumber: '',
      isActive: false,
    });
  };

  // Handle bed status update
  const handleBedStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedRoom || !selectedRoom._id) {
      toast.error('Invalid room selected');
      return;
    }

    if (!bedStatusData.bedNumber.trim()) {
      toast.error('Invalid bed number');
      return;
    }

    setIsUpdatingBedStatus(true);
    try {
      const response = await updateBedStatus(selectedRoom._id, {
        bedNumber: bedStatusData.bedNumber.trim(),
        isActive: bedStatusData.isActive,
      });

      if (response.error) {
        toast.error(response.error);
      } else {
        toast.success('Bed status updated successfully!');
        handleCloseBedStatusModal();
        await fetchRooms();
      }
    } catch (error) {
      toast.error('Failed to update bed status');
    } finally {
      setIsUpdatingBedStatus(false);
    }
  };

  // Handle delete room
  const handleDeleteRoomClick = (room: Room) => {
    setRoomToDelete(room);
    setIsDeleteRoomModalOpen(true);
  };

  const handleDeleteRoomConfirm = async () => {
    if (!roomToDelete || !roomToDelete._id) {
      toast.error('Invalid room selected');
      return;
    }

    setIsDeletingRoom(true);
    try {
      const response = await deleteRoom(roomToDelete._id);
      if (response.error) {
        toast.error(response.error);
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

  // Handle delete bed
  const handleDeleteBedClick = (room: Room, bed: Bed) => {
    setBedToDelete({ room, bed });
    setIsDeleteBedModalOpen(true);
  };

  const handleDeleteBedConfirm = async () => {
    if (!bedToDelete || !bedToDelete.room._id || !bedToDelete.bed.bedNumber) {
      toast.error('Invalid bed selected');
      return;
    }

    setIsDeletingBed(true);
    try {
      const response = await deleteBed(bedToDelete.room._id, bedToDelete.bed.bedNumber);
      if (response.error) {
        toast.error(response.error);
      } else {
        toast.success('Bed deleted successfully!');
        setIsDeleteBedModalOpen(false);
        setBedToDelete(null);
        await fetchRooms();
      }
    } catch (error) {
      toast.error('Failed to delete bed');
    } finally {
      setIsDeletingBed(false);
    }
  };

  // Handle assign bed
  const handleOpenAssignModal = async (room: Room, bed: Bed) => {
    setBedToAssign({ room, bed });
    setSelectedClientId('');
    setIsAssignModalOpen(true);

    // Fetch clients when modal opens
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

  const handleCloseAssignModal = () => {
    setIsAssignModalOpen(false);
    setBedToAssign(null);
    setSelectedClientId('');
  };

  const handleAssignBed = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!bedToAssign || !bedToAssign.room._id || !bedToAssign.bed.bedNumber) {
      toast.error('Invalid bed selected');
      return;
    }

    if (!selectedClientId) {
      toast.error('Please select a client');
      return;
    }

    const selectedClient = clients.find(c => c._id === selectedClientId || c.enrollId?.toString() === selectedClientId);
    if (!selectedClient || !selectedClient.enrollId) {
      toast.error('Invalid client selected');
      return;
    }

    // Convert enrollId to number (API expects number)
    const enrollId = typeof selectedClient.enrollId === 'string'
      ? parseInt(selectedClient.enrollId, 10)
      : selectedClient.enrollId;

    if (isNaN(enrollId)) {
      toast.error('Invalid client enroll ID');
      return;
    }

    setIsAssigning(true);
    try {
      const response = await assignBed(bedToAssign.room._id, bedToAssign.bed.bedNumber, {
        enrollId: enrollId,
      });

      if (response.error) {
        toast.error(response.error);
      } else {
        toast.success('Bed assigned successfully!');
        handleCloseAssignModal();
        await fetchRooms();
      }
    } catch (error) {
      toast.error('Failed to assign bed');
    } finally {
      setIsAssigning(false);
    }
  };

  // Handle unassign bed click
  const handleUnassignBedClick = (room: Room, bed: Bed) => {
    if (!bed.assignedUserId && bed.status !== 'occupied') {
      toast.error('Bed is not assigned');
      return;
    }
    setBedToUnassign({ room, bed });
    setIsUnassignModalOpen(true);
  };

  // Handle unassign bed confirm
  const handleUnassignBedConfirm = async () => {
    if (!bedToUnassign || !bedToUnassign.room._id || !bedToUnassign.bed.bedNumber) {
      toast.error('Invalid bed selected');
      return;
    }

    setIsUnassigning(true);
    try {
      const response = await unassignBed(bedToUnassign.room._id, bedToUnassign.bed.bedNumber);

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

  // Handle file upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check file size (10MB limit)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      setUploadError('File size exceeds 10MB limit. Please upload a smaller file.');
      toast.error('File size exceeds 10MB limit');
      return;
    }

    // Check if file is Excel
    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
    ];
    // Allow any file type for now (backend will validate)
    // if (!validTypes.includes(file.type)) {
    //   setUploadError('Please upload a valid Excel file (.xlsx or .xls)');
    //   toast.error('Invalid file type. Please upload .xlsx or .xls file');
    //   return;
    // }

    setIsUploading(true);
    setUploadError(null);

    try {
      // Convert file to base64
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64String = reader.result as string;
        // Remove data URL prefix if present
        const base64Data = base64String.includes(',') ? base64String.split(',')[1] : base64String;

        const response = await uploadRoomsExcel(base64Data);
        if (response.error) {
          setUploadError(response.error);
          toast.error(response.error);
        } else {
          setIsUploadModalOpen(false);
          toast.success('Rooms uploaded successfully!');
          // Refresh rooms list
          await fetchRooms();
        }
        setIsUploading(false);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to upload file';
      setUploadError(errorMessage);
      toast.error(errorMessage);
      setIsUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate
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

    // Validate all beds have bed numbers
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
        beds: formData.beds.map((bed) => ({
          bedNumber: bed.bedNumber.trim(),
          isActive: bed.isActive,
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

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Rooms & Beds</h1>
        <p className="text-gray-600 dark:text-gray-400">Manage room and bed assignments</p>
      </div>

      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-red-500 bg-red-50 dark:bg-red-900/20"></div>
            <span className="text-sm text-gray-600 dark:text-gray-400">Occupied</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-green-500 bg-green-50 dark:bg-green-900/20"></div>
            <span className="text-sm text-gray-600 dark:text-gray-400">Active</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 border-2 border-blue-500 bg-blue-50 dark:bg-blue-900/20"></div>
            <span className="text-sm text-gray-600 dark:text-gray-400">Inactive</span>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => router.push('/rooms-beds/complete-view')}
            className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-md transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
              />
            </svg>
            View Complete Data
          </button>
          {permissions.canManageRooms && (
            <button
              onClick={() => setIsUploadModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                />
              </svg>
              Upload Excel
            </button>
          )}
          {permissions.canAddRoom && (
            <button
              onClick={handleOpenModal}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Room
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <div className="text-center py-8 text-gray-500 dark:text-gray-400">Loading rooms...</div>
      ) : (
        <>
          {Object.entries(groupedRooms)
            .sort(([a], [b]) => parseInt(a) - parseInt(b))
            .map(([floor, floorRooms]) => (
              <div key={floor} className="mb-8">
                <div className="flex items-center gap-2 mb-4">
                  <svg className="w-5 h-5 text-gray-600 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                  <h2 className="text-xl font-semibold text-gray-900 dark:text-white">Floor {floor}</h2>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {floorRooms.map((room) => {
                    const activeCount = room.beds.filter((b) => b.isActive).length;
                    const totalBeds = room.beds.length;
                    return (
                      <div
                        key={room._id}
                        className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4"
                      >
                        <div className="flex items-center justify-between mb-4">
                          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Room {room.roomNumber}</h3>
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-gray-600 dark:text-gray-400">
                              {activeCount}/{totalBeds} Active
                            </span>
                            {permissions.canManageRooms && (
                              <button
                                onClick={() => handleDeleteRoomClick(room)}
                                className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600"
                                title="Delete Room"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                  />
                                </svg>
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          {room.beds.map((bed, bedIndex) => (
                            <div
                              key={bedIndex}
                              className={`p-3 rounded-lg border-2 ${getBedColor(bed)} ${getBedTextColor(bed)} relative`}
                            >
                              {permissions.canManageRooms && (
                                <div className="absolute top-2 right-2 flex items-center gap-1">
                                  {bed.assignedUserId || bed.status === 'occupied' ? (
                                    <button
                                      onClick={() => handleUnassignBedClick(room, bed)}
                                      className="text-orange-600 dark:text-orange-400 hover:text-orange-800 dark:hover:text-orange-600"
                                      title="Unassign Bed"
                                    >
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
                                    <button
                                      onClick={() => handleOpenAssignModal(room, bed)}
                                      className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-600"
                                      title="Assign Bed to Client"
                                    >
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth={2}
                                          d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
                                        />
                                      </svg>
                                    </button>
                                  )}
                                  <button
                                    onClick={() => handleOpenBedStatusModal(room, bed)}
                                    className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
                                    title="Bed Settings"
                                  >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                                      />
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                    </svg>
                                  </button>
                                  <button
                                    onClick={() => handleDeleteBedClick(room, bed)}
                                    className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600"
                                    title="Delete Bed"
                                  >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                      />
                                    </svg>
                                  </button>
                                </div>
                              )}
                              <div className="flex items-center gap-2 mb-1">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                                  />
                                </svg>
                                <span className="text-sm font-medium">{bed.bedNumber}</span>
                              </div>
                              <span className="text-xs">
                                {bed.status === 'occupied' ? 'Occupied' : bed.isActive ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          {rooms.length === 0 && (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">
              No rooms found. Click "Add Room" to create your first room.
            </div>
          )}
        </>
      )}

      {/* Add Room Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title="Add New Room"
        description="Enter room details and add beds"
        maxWidth="2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Room Details */}
          <div className="border-b border-gray-200 dark:border-gray-700 pb-4">
            <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Room Details</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Room Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={formData.roomNumber}
                  onChange={(e) => handleRoomNumberChange(e.target.value)}
                  placeholder="e.g., 101"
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

          {/* Beds Section */}
          <div className="pt-2">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">Beds</h4>
              <button
                type="button"
                onClick={handleAddBed}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-sm bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add Bed
              </button>
            </div>
            <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
              {formData.beds.map((bed, index) => {
                // Extract room number and alphabet parts
                const bedParts = bed.bedNumber.split('-');
                const roomPart = bedParts[0] || formData.roomNumber || '';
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
                        <input
                          type="text"
                          value={roomPart}
                          readOnly
                          className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed shrink-0"
                          style={{ width: `${Math.max(roomPart.length * 0.75 + 2, 4)}rem`, minWidth: '4rem' }}
                        />
                        <span className="text-gray-600 dark:text-gray-400 font-medium">-</span>
                        <input
                          type="text"
                          required
                          value={alphabetPart}
                          onChange={(e) => handleBedNumberChange(index, e.target.value)}
                          placeholder="A"
                          maxLength={1}
                          disabled={false}
                          className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none uppercase"
                          style={{ textTransform: 'uppercase' }}
                        />
                      </div>
                    </div>
                    {formData.beds.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveBed(index)}
                        className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600"
                        title="Remove bed"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                          />
                        </svg>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={handleCloseModal}
              disabled={isSubmitting}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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
                  Creating...
                </span>
              ) : (
                'Add Room'
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Bed Status Modal */}
      <Modal
        isOpen={isBedStatusModalOpen}
        onClose={handleCloseBedStatusModal}
        title="Update Bed Status"
        description={selectedRoom ? `Room ${selectedRoom.roomNumber}` : ''}
        maxWidth="md"
      >
        <form onSubmit={handleBedStatusSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Bed Number
            </label>
            <input
              type="text"
              value={bedStatusData.bedNumber}
              readOnly
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-700 text-gray-900 dark:text-white cursor-not-allowed"
            />
          </div>

          <div>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={bedStatusData.isActive}
                onChange={(e) => setBedStatusData({ ...bedStatusData, isActive: e.target.checked })}
                className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
              />
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">Active</span>
            </label>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Check to set bed as active, uncheck to set as inactive
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={handleCloseBedStatusModal}
              disabled={isUpdatingBedStatus}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUpdatingBedStatus}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isUpdatingBedStatus ? (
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
                  Updating...
                </span>
              ) : (
                'Update Status'
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Upload Excel Modal */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => {
          setIsUploadModalOpen(false);
          setUploadError(null);
        }}
        title="Bulk Upload Rooms & Beds"
        description="Upload an Excel file to import rooms and beds in bulk"
      >
        <div className="space-y-4">
          {/* Download Template Button */}
          <div className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700">
            <div>
              <p className="text-sm font-medium text-gray-900 dark:text-gray-200">
                Need a template?
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Download a sample CSV template to get started
              </p>
            </div>
            <a
              href="/room_bed_upload_template.csv"
              download="room_bed_upload_template.csv"
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-md transition-colors"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                />
              </svg>
              Download Template
            </a>
          </div>

          {/* File Upload */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Select Excel File <span className="text-red-500">*</span>
            </label>
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileUpload}
              disabled={isUploading}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50"
            />
            <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
              Supported formats: .xlsx, .xls | Maximum file size: 10MB
            </p>
          </div>

          {/* Error Display */}
          {uploadError && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3">
              <p className="text-sm text-red-800 dark:text-red-200">{uploadError}</p>
            </div>
          )}

          {/* Uploading Status */}
          {isUploading && (
            <div className="flex items-center gap-2 text-sm text-blue-600 dark:text-blue-400">
              <svg
                className="animate-spin h-4 w-4"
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
              Uploading and processing file...
            </div>
          )}

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={() => {
                setIsUploadModalOpen(false);
                setUploadError(null);
              }}
              disabled={isUploading}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
            >
              Close
            </button>
          </div>
        </div>
      </Modal>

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

      {/* Delete Bed Confirmation Modal */}
      <ConfirmationModal
        isOpen={isDeleteBedModalOpen}
        onClose={() => {
          setIsDeleteBedModalOpen(false);
          setBedToDelete(null);
        }}
        onConfirm={handleDeleteBedConfirm}
        title="Delete Bed"
        message={
          bedToDelete
            ? `Are you sure you want to delete bed ${bedToDelete.bed.bedNumber} from Room ${bedToDelete.room.roomNumber}? This action cannot be undone.`
            : 'Are you sure you want to delete this bed?'
        }
        confirmText="Delete"
        cancelText="Cancel"
        confirmButtonColor="red"
        isLoading={isDeletingBed}
      />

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
            ? `Are you sure you want to unassign bed ${bedToUnassign.bed.bedNumber} from Room ${bedToUnassign.room.roomNumber}?`
            : 'Are you sure you want to unassign this bed?'
        }
        confirmText="Unassign"
        cancelText="Cancel"
        confirmButtonColor="red"
        isLoading={isUnassigning}
      />

      {/* Assign Bed Modal */}
      <Modal
        isOpen={isAssignModalOpen}
        onClose={handleCloseAssignModal}
        title="Assign Bed to Client"
        description={bedToAssign ? `Room ${bedToAssign.room.roomNumber} - Bed ${bedToAssign.bed.bedNumber}` : ''}
        maxWidth="md"
      >
        <form onSubmit={handleAssignBed} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Select Client <span className="text-red-500">*</span>
            </label>
            {isLoadingClients ? (
              <div className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-50 dark:bg-gray-800 text-center text-gray-500 dark:text-gray-400">
                Loading clients...
              </div>
            ) : (
              <select
                value={selectedClientId}
                onChange={(e) => setSelectedClientId(e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              >
                <option value="">-- Select a client --</option>
                {clients.map((client) => (
                  <option
                    key={client._id || client.enrollId}
                    value={client._id || client.enrollId?.toString() || ''}
                  >
                    {client.firstName} {client.lastName} {client.enrollId ? `(ID: ${client.enrollId})` : ''}
                  </option>
                ))}
              </select>
            )}
            {clients.length === 0 && !isLoadingClients && (
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">No clients available</p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={handleCloseAssignModal}
              disabled={isAssigning}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isAssigning || !selectedClientId || isLoadingClients}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAssigning ? (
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
                  Assigning...
                </span>
              ) : (
                'Assign Bed'
              )}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
