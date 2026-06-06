'use client';

import { useState, useEffect } from 'react';
import { SortableHeader, SortOrder } from '@/components/SortableHeader';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import Modal from '@/components/Modal';
import { getRooms, createRoomWithBeds, updateBedStatus, updateRoomStatus, uploadRoomsExcel, deleteRoom, deleteBed, assignBed, unassignBed, getUnassignedClients, type Room, type Bed, type GetRoomsFilters } from '@/lib/api/rooms';
import { type ExtendedClient } from '@/lib/api/clients';
import { getShelters, getShelterById, getCurrentShelter, getMyFacilities, type Shelter } from '@/lib/api/shelters';
import ConfirmationModal from '@/components/ConfirmationModal';
import Pagination from '@/components/Pagination';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { formatFullDateTimeInTimezone, formatFilenameTimestamp } from '@/lib/utils/timezone';
import { getPermissions } from '@/lib/permissions';
import { setupPDFHeader, addPDFFooter } from '@/lib/utils/pdfHelpers';
import { getMe } from '@/lib/api/employees';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import CompanyFacilityFilters from '@/components/CompanyFacilityFilters';
import { type Company } from '@/lib/api/companies';
import moment from 'moment';

export default function RoomsBedsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const timezone = useTimezone();
  const permissions = getPermissions(user);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [allBedRows, setAllBedRows] = useState<{ room: Room; bed: Bed }[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalBeds, setTotalBeds] = useState(0);
  const [totalRooms, setTotalRooms] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [pageSize, setPageSize] = useState(15);
  const [isLoading, setIsLoading] = useState(true);
  const [isExportingPDF, setIsExportingPDF] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isBedStatusModalOpen, setIsBedStatusModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [selectedRoom, setSelectedRoom] = useState<Room | null>(null);
  const [bedStatusData, setBedStatusData] = useState({
    bedNumber: '',
    status: 'vacant' as 'vacant' | 'out of order' | 'occupied',
  });
  const [isUpdatingBedStatus, setIsUpdatingBedStatus] = useState(false);
  const [isDeleteRoomModalOpen, setIsDeleteRoomModalOpen] = useState(false);
  const [isDeleteBedModalOpen, setIsDeleteBedModalOpen] = useState(false);
  const [isRoomStatusModalOpen, setIsRoomStatusModalOpen] = useState(false);
  const [roomStatusTarget, setRoomStatusTarget] = useState<{ room: Room; action: 'out of order' | 'vacant' } | null>(null);
  const [isUpdatingRoomStatus, setIsUpdatingRoomStatus] = useState(false);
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
  const [assignModalFacilityId, setAssignModalFacilityId] = useState<string>('');
  const [isUnassignModalOpen, setIsUnassignModalOpen] = useState(false);
  const [bedToUnassign, setBedToUnassign] = useState<{ room: Room; bed: Bed } | null>(null);
  const [isUnassigning, setIsUnassigning] = useState(false);
  const [formData, setFormData] = useState({
    roomNumber: '',
    shelterId: '',
    floor: '' as string | number,
    beds: [{ bedNumber: '', isActive: true }] as Bed[], // isActive: true means vacant initially
  });

  // Filter states
  const [shelters, setShelters] = useState<Shelter[]>([]);
  const [selectedShelterId, setSelectedShelterId] = useState<string>('');
  const [selectedShelterDetails, setSelectedShelterDetails] = useState<Shelter | null>(null);
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [filterRoomNumber, setFilterRoomNumber] = useState<string>('');
  const [filterStatus, setFilterStatus] = useState<string>('');

  // Fetch facilities for dropdowns (add room modal, assign bed modal, etc.)
  useEffect(() => {
    if (!user) return;

    const fetchShelters = async () => {
      try {
        const response = user.role === 'staff'
          ? await getMyFacilities()
          : await getShelters({ noPagination: true });
        if (response.data?.data) {
          const raw = response.data.data as Shelter[] | { data: Shelter[] };
          const sheltersData = (Array.isArray(raw) ? raw : Array.isArray((raw as any)?.data) ? (raw as any).data : [])
            .map((s: Shelter) => ({ ...s, _id: s._id || s.id || '' }))
            .filter((s: Shelter) => s._id && s.isActive !== false);
          setShelters(sheltersData);
        }
      } catch (error) {
        console.error('Failed to fetch facilities:', error);
      }
    };
    fetchShelters();
  }, [user?.role, user?.shelterId, user?.email]);



  // Fetch full shelter details when admin selects a shelter (for PDF header center)
  useEffect(() => {
    if (!selectedShelterId || !(user?.role === 'admin' || user?.role === 'company' || user?.role === 'staff')) {
      setSelectedShelterDetails(null);
      return;
    }
    (async () => {
      try {
        const res = await getShelterById(selectedShelterId);
        if (res.data) setSelectedShelterDetails(res.data);
        else setSelectedShelterDetails(null);
      } catch {
        setSelectedShelterDetails(null);
      }
    })();
  }, [selectedShelterId, user?.role]);

  // Fetch rooms on mount and when filters change
  // Filter useEffect removed — use Search button instead
  useEffect(() => {
    if (!user) return;
    fetchRooms();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedShelterId, user]);  // Filters (room number, status) via Search button

  // Synchronize selectedShelterId with the globally active facility (user.shelterId)
  useEffect(() => {
    if (user?.role === 'company') {
      setSelectedShelterId(user.shelterId || '');
    } else if (user?.shelterId) {
      setSelectedShelterId(user.shelterId);
    }
  }, [user?.shelterId, user?.role]);

  // Recompute pages when pageSize changes (data already loaded)
  useEffect(() => {
    if (allBedRows.length > 0) {
      setTotalPages(Math.ceil(allBedRows.length / pageSize) || 1);
      setCurrentPage(1);
    }
  }, [pageSize, allBedRows.length]);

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

      // Add status filter (map frontend status to backend status)
      if (filterStatus) {
        // Frontend: "Vacant" -> Backend: "vacant"
        // Frontend: "Out of Order" -> Backend: "out of order"
        // Frontend: "Occupied" -> Backend: "occupied"
        if (filterStatus === 'Vacant') {
          filters.status = 'vacant';
        } else if (filterStatus === 'Out of Order') {
          filters.status = 'out of order';
        } else if (filterStatus === 'Occupied') {
          filters.status = 'occupied';
        }
      }

      const response = await getRooms({ ...filters, noPagination: true, sortBy, sortOrder });
      if (response.error) {
        toast.error(response.error);
      } else if (response.data) {
        const fetchedRooms = response.data.data;
        setRooms(fetchedRooms);
        setTotalRooms(fetchedRooms.length);

        // Flatten all rooms → beds, then paginate client-side
        // Also filter beds client-side to match status filter exactly
        const flatBeds = fetchedRooms.flatMap((room) =>
          room.beds.map((bed) => ({ room, bed }))
        ).filter(({ bed }) => {
          if (!filterStatus) return true;
          const bedStatus = bed.status || (bed.isActive ? 'vacant' : 'out of order');
          if (filterStatus === 'Vacant') return bedStatus === 'vacant';
          if (filterStatus === 'Out of Order') return bedStatus === 'out of order';
          if (filterStatus === 'Occupied') return bedStatus === 'occupied';
          return true;
        });
        setAllBedRows(flatBeds);
        setTotalBeds(flatBeds.length);
        setTotalPages(Math.ceil(flatBeds.length / pageSize) || 1);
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

  // Sort beds by room number then bed number
  const getBedColor = (bed: Bed) => {
    if (bed.status === 'occupied') {
      return 'border-red-500 bg-red-50 dark:bg-red-900/20';
    }
    // Map isActive to status: true = vacant, false = out of order
    const bedStatus = bed.status || (bed.isActive ? 'vacant' : 'out of order');
    return bedStatus === 'vacant'
      ? 'border-green-500 bg-green-50 dark:bg-green-900/20'
      : 'border-blue-500 bg-blue-50 dark:bg-blue-900/20';
  };

  const getBedTextColor = (bed: Bed) => {
    if (bed.status === 'occupied') {
      return 'text-red-700 dark:text-red-300';
    }
    // Map isActive to status: true = vacant, false = out of order
    const bedStatus = bed.status || (bed.isActive ? 'vacant' : 'out of order');
    return bedStatus === 'vacant'
      ? 'text-green-700 dark:text-green-300'
      : 'text-blue-700 dark:text-blue-300';
  };

  const handleOpenModal = () => {
    setFormData({
      roomNumber: '',
      shelterId: selectedShelterId || user?.shelterId || '',
      floor: '',
      beds: [{ bedNumber: '', isActive: true }],
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setFormData({
      roomNumber: '',
      shelterId: "",
      floor: '',
      beds: [{ bedNumber: '', isActive: true }],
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
        isActive: true,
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
    // Map bed status: if status exists use it, otherwise map isActive (true = vacant, false = out of order)
    const bedStatus = bed.status || (bed.isActive ? 'vacant' : 'out of order');
    setBedStatusData({
      bedNumber: bed.bedNumber,
      status: bedStatus === 'occupied' ? 'occupied' : bedStatus === 'vacant' ? 'vacant' : 'out of order',
    });
    setIsBedStatusModalOpen(true);
  };

  // Close bed status modal
  const handleCloseBedStatusModal = () => {
    setIsBedStatusModalOpen(false);
    setSelectedRoom(null);
    setBedStatusData({
      bedNumber: '',
      status: 'vacant' as 'vacant' | 'out of order' | 'occupied',
    });
  };

  // Handle bed status update
  const handleBedStatusSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedRoom || !selectedRoom.id) {
      toast.error('Invalid room selected');
      return;
    }

    if (!bedStatusData.bedNumber.trim()) {
      toast.error('Invalid bed number');
      return;
    }

    setIsUpdatingBedStatus(true);
    try {
      const response = await updateBedStatus(selectedRoom.id, {
        bedNumber: bedStatusData.bedNumber.trim(),
        status: bedStatusData.status,
      });

      if (response.error) {
        toast.error(response.error);
      } else {
        toast.success('Bed status updated successfully!', { duration: 3000 });
        handleCloseBedStatusModal();
        await fetchRooms();
      }
    } catch (error) {
      toast.error('Failed to update bed status', { duration: 3000 });
    } finally {
      setIsUpdatingBedStatus(false);
    }
  };

  // Handle room out-of-order / restore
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
        fetchRooms();
      }
    } catch (error: any) {
      toast.error(error?.message || 'Failed to update room status');
    } finally {
      setIsUpdatingRoomStatus(false);
    }
  };

  // Handle delete room
  const handleDeleteRoomClick = (room: Room) => {
    setRoomToDelete(room);
    setIsDeleteRoomModalOpen(true);
  };

  const handleDeleteRoomConfirm = async () => {
    if (!roomToDelete || !roomToDelete.id) {
      toast.error('Invalid room selected', { duration: 3000 });
      return;
    }

    setIsDeletingRoom(true);
    try {
      const response = await deleteRoom(roomToDelete.id);
      if (response.error) {
        toast.error(response.error, { duration: 4000 });
      } else {
        toast.success('Room deleted successfully!', { duration: 3000 });
        setIsDeleteRoomModalOpen(false);
        setRoomToDelete(null);
        await fetchRooms();
      }
    } catch (error) {
      toast.error('Failed to delete room', { duration: 3000 });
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
    if (!bedToDelete || !bedToDelete.room.id || !bedToDelete.bed.bedNumber) {
      toast.error('Invalid bed selected');
      return;
    }

    setIsDeletingBed(true);
    try {
      const response = await deleteBed(bedToDelete.room.id, bedToDelete.bed.bedNumber);
      if (response.error) {
        toast.error(response.error, { duration: 4000 });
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
    const defaultFacilityId = selectedShelterId || user?.shelterId || '';
    setAssignModalFacilityId(defaultFacilityId);
    setIsAssignModalOpen(true);

    // Don't fetch clients automatically anymore - wait for facility selection or default facility
    setClients([]);
    setIsLoadingClients(false);

    if (defaultFacilityId) {
      await handleAssignModalFacilityChange(defaultFacilityId);
    }
  };

  const handleCloseAssignModal = () => {
    setIsAssignModalOpen(false);
    setBedToAssign(null);
    setSelectedClientId('');
    setAssignModalFacilityId('');
  };

  // Handle facility change in assign modal
  const handleAssignModalFacilityChange = async (facilityId: string) => {
    setAssignModalFacilityId(facilityId);
    setSelectedClientId('');

    if (!facilityId) {
      setClients([]);
      return;
    }

    // Fetch unassigned clients for the selected facility
    setIsLoadingClients(true);
    try {
      const response = await getUnassignedClients(facilityId);
      if (response.error) {
        toast.error(response.error);
        setClients([]);
      } else if (response.data) {
        setClients(response.data);
      }
    } catch (error) {
      toast.error('Failed to fetch clients for selected facility');
      setClients([]);
    } finally {
      setIsLoadingClients(false);
    }
  };

  const handleAssignBed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bedToAssign || !bedToAssign.room.id || !bedToAssign.bed.bedNumber) {
      toast.error('Invalid bed selected');
      return;
    }

    if (!selectedClientId) {
      toast.error('Please select a client');
      return;
    }

    const selectedClient = clients.find(c =>
      c._id === selectedClientId ||
      c.enrollId?.toString() === selectedClientId ||
      (c as any).id?.toString() === selectedClientId
    );

    if (!selectedClient) {
      toast.error('Invalid client selected');
      return;
    }

    // Get enrollId from various possible fields
    const enrollIdValue = selectedClient.enrollId || (selectedClient as any).id || selectedClient._id;
    if (!enrollIdValue) {
      toast.error('Invalid client enroll ID');
      return;
    }

    // Convert enrollId to number (API expects number)
    const enrollId = typeof enrollIdValue === 'string'
      ? parseInt(enrollIdValue, 10)
      : enrollIdValue;

    if (isNaN(enrollId)) {
      toast.error('Invalid client enroll ID');
      return;
    }

    // Get client name - use name field if available, otherwise construct from firstName and lastName
    const clientName = (selectedClient as any).name || `${selectedClient.firstName || ''} ${selectedClient.lastName || ''}`.trim();

    setIsAssigning(true);
    try {
      const response = await assignBed(bedToAssign.room.id, bedToAssign.bed.bedNumber, {
        enrollId: enrollId,
        clientName: clientName || undefined,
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
    if (!bedToUnassign || !bedToUnassign.room.id || !bedToUnassign.bed.bedNumber) {
      toast.error('Invalid bed selected');
      return;
    }

    setIsUnassigning(true);
    try {
      const response = await unassignBed(bedToUnassign.room.id, bedToUnassign.bed.bedNumber);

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

  const Staff = user?.role === 'staff';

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
        // include shelterId when creating a room (use selectedShelterId or user's shelterId when available)
        shelterId: formData.shelterId || selectedShelterId || (user?.shelterId ?? ''),
        beds: formData.beds.map((bed) => ({
          bedNumber: bed.bedNumber.trim(),
          // Map isActive to status: true = vacant, false = out of order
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

  const [sortBy, setSortBy] = useState<string>('roomNumber');
  const [sortOrder, setSortOrder] = useState<SortOrder>('ASC');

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
      const resetFilters: GetRoomsFilters = { noPagination: true };
      if (shelterId) {
        resetFilters.shelterId = shelterId;
      }

      const response = await getRooms(resetFilters);
      if (response.data) {
        const fetchedRooms = response.data.data;
        setRooms(fetchedRooms);
        setTotalRooms(fetchedRooms.length);
        const flatBeds = fetchedRooms.flatMap((room: any) => room.beds.map((bed: any) => ({ room, bed })));
        setAllBedRows(flatBeds);
        setTotalBeds(flatBeds.length);
        setTotalPages(Math.ceil(flatBeds.length / pageSize) || 1);
      }
    } catch { } finally { setIsLoading(false); }
  };

  const handleExportPDF = async () => {
    try {
      setIsExportingPDF(true);
      toast.loading('Generating PDF...', { id: 'pdf-export' });

      if (totalBeds === 0) {
        toast.error('No rooms/beds to export', { id: 'pdf-export' });
        return;
      }

      // Fetch all beds for PDF export (no pagination)
      const pdfFilters: GetRoomsFilters = { noPagination: true };
      if (selectedShelterId) pdfFilters.shelterId = selectedShelterId;
      if (filterRoomNumber.trim()) pdfFilters.room = filterRoomNumber.trim();
      if (filterStatus === 'Vacant') pdfFilters.status = 'vacant';
      else if (filterStatus === 'Out of Order') pdfFilters.status = 'out of order';
      else if (filterStatus === 'Occupied') pdfFilters.status = 'occupied';
      if (sortBy) pdfFilters.sortBy = sortBy;
      if (sortOrder) pdfFilters.sortOrder = sortOrder;

      const allDataResponse = await getRooms(pdfFilters);
      const allRoomsData = allDataResponse.data?.data ?? [];
      const allBeds = allRoomsData.flatMap((room) => room.beds.map((bed) => ({ room, bed })));

      // Create PDF in portrait mode
      const doc = new jsPDF('portrait', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      // Get user name from context
      const generatedByName = user?.name || 'Admin';

      let employeeShelterLogo: string | null = null;
      let employeeOrganisationLogo: string | null = null;
      let employeeOrganisationName: string | null = null;
      let employeeShelterDetails: Shelter | null = null;
      let staffShelterId: string | null = selectedShelterId || user?.shelterId || null;
      if (user?.role === 'employee' || user?.role === 'staff') {
        try {
          const employeeProfileResponse = await getMe();
          if (employeeProfileResponse.data?.shelterId && typeof employeeProfileResponse.data.shelterId === 'object') {
            const shelterId = employeeProfileResponse.data.shelterId as any;
            staffShelterId = staffShelterId || shelterId._id || null;
            employeeShelterLogo = shelterId.logo || null;
            employeeOrganisationLogo = shelterId.organisationId?.logo || null;
            employeeOrganisationName = shelterId.organisationId?.name || null;
            if (shelterId._id) {
              try {
                const shelterRes = await getShelterById(shelterId._id);
                if (shelterRes.data) employeeShelterDetails = shelterRes.data;
              } catch {
                if (shelterId.name) employeeShelterDetails = shelterId as Shelter;
              }
            } else if (shelterId.name) {
              employeeShelterDetails = shelterId as Shelter;
            }
          } else if (employeeProfileResponse.data?.shelterId) {
            staffShelterId = staffShelterId || String(employeeProfileResponse.data.shelterId);
          }
          if (staffShelterId) {
            const { getShelterLogo } = await import('@/lib/api/logos');
            const logoRes = await getShelterLogo(staffShelterId);
            if (logoRes.data) {
              employeeShelterLogo = employeeShelterLogo || logoRes.data.logo || logoRes.data.file || null;
              employeeOrganisationLogo = employeeOrganisationLogo || logoRes.data.organisationLogo || null;
              employeeOrganisationName = employeeOrganisationName || logoRes.data.organisationName || null;
            }
            if (!employeeShelterDetails) {
              const shelterRes = await getShelterById(staffShelterId);
              if (shelterRes.data) employeeShelterDetails = shelterRes.data;
            }
          }
        } catch (error) {
          console.error('Failed to fetch employee profile for logo:', error);
        }
      }

      let adminOrganisationLogo: string | null = null;
      let adminShelterLogo: string | null = null;
      let adminOrganisationName: string | null = null;
      let pdfShelterDetails: Shelter | null = selectedShelterDetails;
      const pdfShelterId = selectedShelterId || user?.shelterId || '';
      if ((user?.role === 'admin' || user?.role === 'company') && pdfShelterId) {
        try {
          const { getShelterLogo } = await import('@/lib/api/logos');
          const shelterLogoResponse = await getShelterLogo(pdfShelterId);
          if (shelterLogoResponse.data) {
            adminOrganisationLogo = shelterLogoResponse.data.organisationLogo || null;
            adminShelterLogo = shelterLogoResponse.data.logo || shelterLogoResponse.data.file || null;
            adminOrganisationName = shelterLogoResponse.data.organisationName || null;
          }
          if (!pdfShelterDetails) {
            const shelterRes = await getShelterById(pdfShelterId);
            if (shelterRes.data) pdfShelterDetails = shelterRes.data;
          }
        } catch (error) {
          console.error('Failed to fetch shelter logos for PDF:', error);
        }
      }

      // Shelter user: fetch shelter details, right-side logo, and organisation name (from organisationId) for PDF
      let shelterUserLogo: string | null = null;
      let shelterUserDetails: Shelter | null = null;
      let shelterOrganisationName: string | null = null;
      if (user?.role === 'shelter' && user?.shelterId) {
        try {
          const shelterRes = await getCurrentShelter();
          if (shelterRes.data) {
            shelterUserDetails = shelterRes.data;
            shelterUserLogo = shelterRes.data.logo || null;
            shelterOrganisationName = (shelterRes.data as any).organisationId?.name || null;
          }
          // Always call getShelterLogo — returns shelter logo AND organisation logo
          if (user.shelterId) {
            const { getShelterLogo } = await import('@/lib/api/logos');
            const logoRes = await getShelterLogo(user.shelterId);
            if (logoRes.data) {
              shelterUserLogo = shelterUserLogo || logoRes.data.logo || logoRes.data.file || null;
              shelterOrganisationName = shelterOrganisationName || (logoRes.data as any).organisationName || null;
              if (!adminOrganisationLogo && !employeeOrganisationLogo) {
                adminOrganisationLogo = (logoRes.data as any).organisationLogo || null;
              }
            }
          }
        } catch (error) {
          console.error('Failed to fetch shelter logo for PDF:', error);
        }
      }

      const { yPos: headerYPos, currentShelter } = await setupPDFHeader({
        doc,
        user,
        reportTitle: 'Rooms & Beds Report',
        pageWidth,
        pageHeight,
        headerY: 30,
        hideAdminLogo: true,
        useShelterLogoOnLeft: user?.role === 'shelter' || user?.role === 'employee' || user?.role === 'staff',
        customLeftLogo: adminOrganisationLogo || employeeOrganisationLogo || null,
        customRightLogo: adminShelterLogo || employeeShelterLogo || shelterUserLogo || null,
        customOrganisationName: adminOrganisationName || employeeOrganisationName || shelterOrganisationName || null,
        selectedShelterId: pdfShelterId || undefined,
        customShelter: pdfShelterDetails || shelterUserDetails || employeeShelterDetails || undefined,
      });

      // Get organization name for footer
      const organizationName = user?.role === 'admin'
        ? 'Ezattain'
        : (currentShelter?.name || 'Ezattain');

      // Report details section - small text (same as attendance)
      const rightMargin = 10;
      let yPos = headerYPos;
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');

      doc.text(`Report type: Rooms & Beds Report`, pageWidth - rightMargin - doc.getTextWidth(`Report type: Rooms & Beds Report`), yPos);
      yPos += 5;

      doc.text(`Total Records: ${totalBeds}`, pageWidth - rightMargin - doc.getTextWidth(`Total Records: ${totalBeds}`), yPos);
      yPos += 5;

      const generatedText = `Generated: ${formatFullDateTimeInTimezone(new Date(), timezone)}`;
      const generatedTextWidth = doc.getTextWidth(generatedText);
      doc.text(generatedText, pageWidth - rightMargin - generatedTextWidth, yPos);
      yPos += 5;

      doc.text(`Generated by: ${generatedByName}`, pageWidth - rightMargin - doc.getTextWidth(`Generated by: ${generatedByName}`), yPos);
      yPos += 8;

      // Prepare table data
      const tableData = allBeds.map((item, index) => {
        const { room, bed } = item;
        const bedStatus = bed.status === 'occupied' || bed.assignedUserId
          ? 'Occupied'
          : bed.status === 'vacant' || (bed.status === undefined && bed.isActive)
            ? 'Vacant'
            : 'Out of Order';
        const assignedClient = bed.assignedClientName || bed.assignedUser?.name || '-';

        const row: any[] = [
          index + 1, // S. No
          room.roomNumber, // Room no.
          bed.bedNumber, // Bed num
          assignedClient, // Client Name
          room.floor, // Floor
          bedStatus, // Status
        ];

        return row;
      });

      {
        console.log(shelters, 'shelters')
      }
      // Define column headers
      const headers: string[] = ['S. No', 'Room no.', 'Bed no.', 'Client Name', 'Floor', 'Status'];

      // Table spans full page width with 10mm margins on each side
      const isAdmin = user?.role === 'admin';
      const pageMargin = 10;
      const maxTableWidth = pageWidth - pageMargin * 2;
      const rawWidthsAdmin = [15, 25, 25, 40, 20, 30];
      const rawWidthsNonAdmin = [15, 25, 25, 40, 20, 30];
      const rawSum = isAdmin ? rawWidthsAdmin.reduce((a, b) => a + b, 0) : rawWidthsNonAdmin.reduce((a, b) => a + b, 0);
      const scale = maxTableWidth / rawSum;
      const colWidths = isAdmin
        ? rawWidthsAdmin.map((w) => Math.round(w * scale * 10) / 10)
        : rawWidthsNonAdmin.map((w) => Math.round(w * scale * 10) / 10);
      const equalMargin = pageMargin;
      const tableFontSize = 7;

      const columnStyles: Record<number, { cellWidth: number; halign: 'left' | 'center' }> = {};
      colWidths.forEach((w, i) => {
        columnStyles[i] = {
          cellWidth: w,
          halign: (i === 0 || i === 4 || i === 5 ? 'center' : 'left') as 'left' | 'center',
        };
      });

      autoTable(doc, {
        startY: yPos,
        head: [headers],
        body: tableData,
        theme: 'grid',
        tableWidth: maxTableWidth,
        margin: { left: equalMargin, right: equalMargin, bottom: 25 },
        headStyles: {
          fillColor: [12, 95, 242],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: tableFontSize,
          lineColor: [229, 231, 235],
          lineWidth: 0.5,
          cellPadding: 2,
        },
        bodyStyles: {
          fillColor: [255, 255, 255],
          textColor: [75, 85, 99],
          fontSize: tableFontSize,
          lineColor: [229, 231, 235],
          lineWidth: 0.5,
          cellPadding: 2,
        },
        alternateRowStyles: { fillColor: [255, 255, 255] },
        styles: {
          fontSize: tableFontSize,
          cellPadding: 2,
          lineColor: [229, 231, 235],
          lineWidth: 0.5,
          overflow: 'linebreak',
        },
        columnStyles,
      });

      // Generate filename with timestamp
      const filename = `rooms-beds-report-${formatFilenameTimestamp(new Date(), timezone)}.pdf`;

      // Add Footer with column format
      addPDFFooter(doc, {
        organizationName,
        reportType: 'Rooms & Beds Report',
        format: 'column',
      });

      // Save PDF
      doc.save(filename);

      toast.success(`PDF exported successfully! (${totalBeds} records)`, { id: 'pdf-export' });
    } catch (err: any) {
      console.error('PDF export error:', err);
      toast.error('Failed to export PDF: ' + (err?.message || 'Unknown error'), { id: 'pdf-export' });
    } finally {
      setIsExportingPDF(false);
    }
  };

  return (
    <div>
      <div className="flex justify-between items-start mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Rooms & Beds</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">Manage room and bed assignments</p>
        </div>
        <div className="flex flex-col items-end gap-3">
          <div className="flex gap-3">
            <button
              onClick={handleExportPDF}
              disabled={isExportingPDF || totalBeds === 0 || (user?.role === 'admin' && !selectedShelterId)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title={user?.role === 'admin' && !selectedShelterId ? 'Please select a shelter first' : ''}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              {isExportingPDF ? 'Generating…' : 'Generate Report'}
            </button>
            <button
              onClick={() => router.push('/rooms-beds/complete-view')}
              className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-md transition-colors cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              Room History
            </button>
            {(user?.role === 'company' || user?.role === 'staff') && (
              <button
                onClick={handleOpenModal}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add Room
              </button>
            )}
          </div>
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 border-2 border-red-500 bg-red-50 dark:bg-red-900/20"></div>
              <span className="text-xs text-gray-600 dark:text-gray-400">Occupied</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 border-2 border-green-500 bg-green-50 dark:bg-green-900/20"></div>
              <span className="text-xs text-gray-600 dark:text-gray-400">Vacant</span>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="w-3 h-3 border-2 border-blue-500 bg-blue-50 dark:bg-blue-900/20"></div>
              <span className="text-xs text-gray-600 dark:text-gray-400">Out of Order</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filters Section */}
      <div className="mb-6 bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 items-end">
          <CompanyFacilityFilters
            selectedCompanyId={selectedCompany?.id}
            onCompanyChange={(company) => {
              setSelectedCompany(company);
              setSelectedShelterId('');
              setCurrentPage(1);
            }}
            selectedShelterId={selectedShelterId}
            onShelterChange={(shelterId) => {
              setSelectedShelterId(shelterId);
              setCurrentPage(1);
            }}
          />

          {/* Room Number Filter */}
          <div className="w-full">
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Room Number
            </label>
            <input
              type="text"
              value={filterRoomNumber}
              onChange={(e) => { setFilterRoomNumber(e.target.value); setCurrentPage(1); }}
              placeholder="e.g., 301"
              className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none h-10 text-sm"
            />
          </div>

          {/* Status Filter */}
          <div className="w-full">
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Status
            </label>
            <select
              value={filterStatus}
              onChange={(e) => { setFilterStatus(e.target.value); setCurrentPage(1); }}
              className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none h-10 text-sm cursor-pointer"
            >
              <option value="">All Status</option>
              <option value="Vacant">Vacant</option>
              <option value="Out of Order">Out of Order</option>
              <option value="Occupied">Occupied</option>
            </select>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 h-10">
            <button
              onClick={handleSearch}
              className="inline-flex items-center justify-center gap-2 px-4 bg-[#ff2d78] hover:bg-[#e0266a] text-white text-sm font-medium rounded-md h-10 transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              Search
            </button>
            <button
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-2 px-4 border border-gray-300 dark:border-gray-600 rounded-md text-sm font-medium text-gray-600 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 h-10 transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Reset
            </button>
          </div>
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
          {totalBeds > 0 ? (
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
              <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Rooms & Beds</h2>
                    <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                      Total: {totalBeds} beds | Page {currentPage} of {totalPages || 1}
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
                      <option value={200}>200</option>
                      <option value={250}>250</option>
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
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Bed No.</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Client Name</th>
                      <SortableHeader label="Floor" field="floor" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Facility</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Action</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                    {allBedRows
                      .slice((currentPage - 1) * pageSize, currentPage * pageSize)
                      .map((item, index) => {
                        const serialNo = (currentPage - 1) * pageSize + index + 1;
                        const { room, bed } = item;
                        // Status logic: Occupied if assigned, otherwise use status from API (vacant or out of order)
                        const effectiveStatus = bed.status || (bed.isActive ? 'vacant' : 'out of order');
                        const bedStatus = effectiveStatus === 'occupied'
                          ? 'Occupied'
                          : effectiveStatus === 'vacant'
                            ? 'Vacant'
                            : 'Out of Order';
                        const roomStatus = room.beds.filter((b) => b.isActive).length > 0 ? 'Active' : 'Inactive';
                        // Show assignedClientName if available, otherwise fallback to assignedUser.name, or show "-"
                        const assignedClient = bed.assignedClientName || bed.assignedUser?.name || '-';
                        // Get shelter name
                        const shelterName = room.shelter?.name || (room.shelterId && shelters.find(s => s._id === room.shelterId)?.name) || '-';
                        console.log("Bed", bed)
                        return (
                          <tr key={`${room.id}-${bed.bedNumber}-${serialNo}`} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                              {serialNo}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                              {room.roomNumber}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                              {bed.bedNumber}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                              {assignedClient}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                              {room.floor}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap">
                              <span
                                className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${bed.status === 'occupied'
                                  ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                                  : bed.status === 'vacant'
                                    ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                                    : 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                                  }`}
                              >
                                {bedStatus}
                              </span>
                            </td>
                              <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 dark:text-white">
                                {shelterName}
                              </td>
                            {(user?.role === 'company' || user?.role === 'staff') && (
                              <td className="px-4 py-3 whitespace-nowrap text-sm font-medium">
                                {permissions.canManageRooms && (
                                  <div className="flex items-center gap-2">
                                    {/* Room-level Out of Order / Restore — shown on first bed of each room */}
                                    {(() => {
                                      const pageRows = allBedRows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
                                      const isFirstBedOfRoom = pageRows.findIndex(r => r.room.id === room.id) === index;
                                      if (!isFirstBedOfRoom) return null;
                                      const allOutOfOrder = room.beds.length > 0 && room.beds.every(b => b.status === 'out of order');
                                      return allOutOfOrder ? (
                                        <button
                                          onClick={() => handleRoomStatusClick(room, 'vacant')}
                                          className="text-green-600 dark:text-green-400 hover:text-green-800 dark:hover:text-green-600"
                                          title="Restore Room to Vacant"
                                        >
                                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                          </svg>
                                        </button>
                                      ) : (
                                        <button
                                          onClick={() => handleRoomStatusClick(room, 'out of order')}
                                          className="text-yellow-600 dark:text-yellow-400 hover:text-yellow-800 dark:hover:text-yellow-600"
                                          title="Mark Room Out of Order"
                                        >
                                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                                          </svg>
                                        </button>
                                      );
                                    })()}

                                    {/* Bed-level actions */}
                                    {bed.assignedUserId || effectiveStatus === 'occupied' ? (
                                      <button
                                        onClick={() => handleUnassignBedClick(room, bed)}
                                        className="text-orange-600 dark:text-orange-400 hover:text-orange-800 dark:hover:text-orange-600"
                                        title="Unassign Bed"
                                      >
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                          <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M13 7a4 4 0 11-8 0 4 4 0 018 0zM9 14a6 6 0 00-6 6v1h12v-1a6 6 0 00-6-6zM21 12H15"
                                          />
                                        </svg>
                                      </button>
                                    ) : effectiveStatus === 'vacant' ? (
                                      <button
                                        onClick={() => handleOpenAssignModal(room, bed)}
                                        className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-600"
                                        title="Assign Bed to Client"
                                      >
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                          <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
                                          />
                                        </svg>
                                      </button>
                                    ) : null}
                                    <button
                                      onClick={() => handleOpenBedStatusModal(room, bed)}
                                      className="text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200"
                                      title="Bed Settings"
                                    >
                                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth={2}
                                          d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                                        />
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                      </svg>
                                    </button>
                                    {permissions.canDeleteRoom && (
                                      <button
                                        onClick={() => handleDeleteBedClick(room, bed)}
                                        className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600"
                                        title="Delete Bed"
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
                                )}
                              </td>
                            )}
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
              {/* Pagination */}
              {totalBeds > 0 && (
                <Pagination
                  currentPage={currentPage}
                  total={totalBeds}
                  totalPages={totalPages}
                  pageSize={pageSize}
                  onPageChange={setCurrentPage}
                />
              )}
            </div>
          ) : (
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
        accent="blue"
        title="Add New Room"
        description="Enter room details and add beds"
        maxWidth="2xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Room Details */}
          <div className="border-b border-gray-200 dark:border-gray-700 pb-4">
            <div className="mb-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Facility
              </label>
              <select
                value={formData.shelterId}
                onChange={(e) => setFormData({ ...formData, shelterId: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
              >

                <option value="">Select Facility</option>
                {shelters.map((shelter) => (
                  <option key={shelter._id} value={shelter._id}>{shelter.name}</option>
                ))}
              </select>
            </div>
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
                    // Only allow numbers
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

          {/* Beds Section */}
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
                          className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none "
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
        accent="blue"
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
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Status <span className="text-red-500">*</span>
            </label>
            <select
              value={bedStatusData.status}
              onChange={(e) => setBedStatusData({ ...bedStatusData, status: e.target.value as 'vacant' | 'out of order' | 'occupied' })}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              required
            >
              <option value="vacant">Vacant</option>
              <option value="out of order">Out of Order</option>
            </select>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Select the bed status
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
        accent="blue"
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
              href="/roomtemplate.csv"
              download="roomtemplate"
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-md transition-colors cursor-pointer"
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

      {/* Room Out of Order / Restore Confirmation Modal */}
      <ConfirmationModal
        isOpen={isRoomStatusModalOpen}
        onClose={() => { setIsRoomStatusModalOpen(false); setRoomStatusTarget(null); }}
        onConfirm={handleRoomStatusConfirm}
        title={roomStatusTarget?.action === 'out of order' ? 'Mark Room Out of Order' : 'Restore Room to Vacant'}
        message={
          roomStatusTarget
            ? roomStatusTarget.action === 'out of order'
              ? `Are you sure you want to mark Room ${roomStatusTarget.room.roomNumber} as Out of Order? All ${roomStatusTarget.room.beds.length} bed(s) will be marked out of order. This cannot be done if any bed is occupied.`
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
        accent="blue"
        title="Assign Bed to Client"
        description={bedToAssign ? `Room ${bedToAssign.room.roomNumber} - Bed ${bedToAssign.bed.bedNumber}` : ''}
        maxWidth="md"
      >
        <form onSubmit={handleAssignBed} className="space-y-4">
          {/* Facility Dropdown */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Select Facility <span className="text-red-500">*</span>
            </label>
            <select
              value={assignModalFacilityId}
              onChange={(e) => handleAssignModalFacilityChange(e.target.value)}
              required
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            >
              <option value="">-- Select a facility --</option>
              {shelters.map((shelter) => (
                <option key={shelter._id} value={shelter._id}>
                  {shelter.name}
                </option>
              ))}
            </select>
          </div>

          {/* Client Dropdown */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Select Client <span className="text-red-500">*</span>
            </label>
            {!assignModalFacilityId ? (
              <div className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-50 dark:bg-gray-800 text-center text-gray-500 dark:text-gray-400">
                Please select a facility first
              </div>
            ) : isLoadingClients ? (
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
                {clients.map((client) => {
                  const clientName = (client as any).name || `${client.firstName || ''} ${client.lastName || ''}`.trim();
                  const clientId = client.enrollId || (client as any).id || client._id;
                  return (
                    <option
                      key={client._id || client.enrollId || (client as any).id}
                      value={client._id || client.enrollId?.toString() || (client as any).id?.toString() || ''}
                    >
                      {clientName} {clientId ? `(ID: ${clientId})` : ''}
                    </option>
                  );
                })}
              </select>
            )}
            {clients.length === 0 && !isLoadingClients && assignModalFacilityId && (
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">No unassigned clients available for this facility</p>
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
              disabled={isAssigning || !selectedClientId || !assignModalFacilityId || isLoadingClients}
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