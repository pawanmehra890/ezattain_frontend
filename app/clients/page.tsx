'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import Link from 'next/link';
import Modal from '@/components/Modal';
import ConfirmationModal from '@/components/ConfirmationModal';
import { useAuth } from '@/contexts/AuthContext';
import { getPermissions } from '@/lib/permissions';
import {
  getAllClients,
  addEmployee,
  updateUser,
  removeEmployee,
  uploadClientExcel,
  syncUsers,
  getClientByEnrollId,
  type ExtendedClient as ApiClient,
  type GetEmployeesParams,
  type AddEmployeeRequest,
  type UpdateUserRequest,
} from '@/lib/api/clients';
import { createPass, getPassesByClient, type PassRecord } from '@/lib/api/passes';
import { getDepartments, syncDepartments } from '@/lib/api/departments';
import { getShelters, getShelterById, getCurrentShelter, type Shelter as ShelterApi } from '@/lib/api/shelters';
import { formatPhoneNumber, removePhoneFormatting } from '@/lib/utils/phone';
import { filterNumbersFromName } from '@/lib/utils/nameValidation';
import { setupPDFHeader, addPDFFooter } from '@/lib/utils/pdfHelpers';
import Pagination from '@/components/Pagination';
import { getMe } from '@/lib/api/employees';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import moment from 'moment';

interface Pass {
  id: string;
  passNumber: string;
  issueDate: string;
  expiryDate: string;
  status: 'active' | 'expired' | 'revoked';
}

interface Bed {
  roomId?: string;
  roomNumber?: string;
  bedNumber?: string;
  floor?: number;
}

interface Client {
  _id: string;
  id?: number | string; // ID from API (can be number or string)
  firstName: string;
  lastName: string;
  name?: string;
  phone: string;
  mobile?: string;
  email?: string;
  caresId?: string;
  language?: string;
  country?: string;
  bedNumber?: string;
  bed?: Bed;
  machineId?: string;
  checkInDate: string;
  status: 'checked in' | 'checked out' | 'awol';
  passes?: Pass[];
  // Extended employee fields
  enrollId?: string;
  staffNumber?: string;
  idNumber?: string;
  icCard?: string;
  punchPwd?: string;
  departmentId?: number;
  staffTypeId?: string;
  staffType?: string;
  staffStatus?: number;
  sex?: string | number;
  stationId?: string;
  station?: string;
  address?: string;
  degreeId?: string;
  degree?: string;
  appLogin?: boolean;
  punch?: boolean;
  senior?: boolean;
  admin?: boolean;
  superAdmin?: boolean;
  adminRemark?: string;
  leave?: boolean;
  leaveType?: string;
  leaveDate?: string;
  leaveDateStr?: string;
  leaveReason?: string;
  photo?: string;
  customerId?: number;
  remark?: string;
  shelterId?: string;
  shelterName?: string;
}

export default function ClientsPage() {
  const { user } = useAuth();
  const permissions = getPermissions(user);
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filters, setFilters] = useState<GetEmployeesParams & { shelterId?: string }>({
    pageNum: 1,
    limit: 15,
  });
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1,
  });
  const [pageSize, setPageSize] = useState(15);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [selectedShelterId, setSelectedShelterId] = useState<string>('');
  const [selectedShelterDetails, setSelectedShelterDetails] = useState<ShelterApi | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [isPassModalOpen, setIsPassModalOpen] = useState(false);
  const [selectedClientForPass, setSelectedClientForPass] = useState<Client | null>(null);
  const [passList, setPassList] = useState<PassRecord[]>([]);
  const [passListLoading, setPassListLoading] = useState(false);
  const [passListFilter, setPassListFilter] = useState<'all' | 'active' | 'expired'>('all');
  const [isPassSubmitting, setIsPassSubmitting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  // Enroll ID lookup state: null = not checked, 'checking' = loading, 'available' = not found (OK to use), 'taken' = already exists
  const [enrollIdStatus, setEnrollIdStatus] = useState<null | 'checking' | 'available' | 'taken'>(null);
  const today = new Date().toISOString().split('T')[0];
  const [passFormData, setPassFormData] = useState({
    startDate: today,
    startTime: '09:00',
    endDate: today,
    endTime: '10:00',
  });
  const [departments, setDepartments] = useState<Array<{ id: number; name: string }>>([]);
  const [shelters, setShelters] = useState<Array<{ _id: string; name: string; customerId?: number }>>([]);
  const [formData, setFormData] = useState({
    enrollId: '',
    enrollIdManual: '', // Manual 3 digits part (for shelter users)
    staffNumber: '',
    firstName: '',
    lastName: '',
    name: '', // Will be concatenated from firstName + lastName
    departmentId: '28581', // Default department ID
    punchPwd: '',
    sex: '' as '' | '0' | '1',
    shelterId: '',
    email: '',
    phone: '',
    caresId: '',
  });

  // Available machines for assignment
  const availableMachines = [
    { id: 'MACH-001', name: 'MACH-001 (192.168.1.100)' },
    { id: 'MACH-002', name: 'MACH-002 (192.168.1.101)' },
    { id: 'MACH-003', name: 'MACH-003 (192.168.1.102)' },
  ];

  // Fetch clients, departments, and shelters on mount
  useEffect(() => {
    // Sync departments first, then fetch clients and departments
    const initializeData = async () => {
      // Sync departments from live server to database
      try {
        syncDepartments();
      } catch (err) {
        console.error('Failed to sync departments:', err);
        // Continue even if sync fails
      }
      // Fetch data after sync - await to ensure departments are loaded before rendering
      await fetchDepartments();
      fetchClients();
      fetchShelters();
    };
    initializeData();
  }, []);

  // Auto-search when searchQuery or shelter changes (with debounce effect)
  useEffect(() => {
    const delay = searchQuery ? 500 : 0; // debounce only for search, immediate for shelter filter
    const delayDebounceFn = setTimeout(() => {
      setFilters(prev => ({ ...prev, pageNum: 1 }));
      fetchClients({ page: 1 });
    }, delay);

    return () => clearTimeout(delayDebounceFn);
  }, [searchQuery, selectedShelterId, pageSize]);

  const fetchDepartments = async () => {
    try {
      const response = await getDepartments({});
      if (response.data && response.data.data) {
        // Filter to show only sub-departments (those WITH a parentId)
        // This excludes the root/parent department
        const subDepartments = response.data.data
          .filter((dept: any) => dept.parentId)
          .map((dept: any) => ({ id: dept.id, name: dept.name }));

        setDepartments(subDepartments);
      }
    } catch (err) {
      console.error('Failed to fetch departments:', err);
    }
  };

  const fetchShelters = async () => {
    try {
      const response = await getShelters({ noPagination: true });
      if (response.data && response.data.data) {
        const sheltersData: ShelterApi[] = Array.isArray(response.data.data) ? response.data.data as ShelterApi[] : [response.data.data as ShelterApi];
        setShelters(sheltersData.map((s: any) => ({ _id: s._id, name: s.name, customerId: s.customerId })));
      }
    } catch (err) {
      console.error('Failed to fetch facilities:', err);
    }
  };

  // Fetch full shelter details when admin selects a shelter (for PDF header center)
  useEffect(() => {
    if (!selectedShelterId || user?.role !== 'admin') {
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

  const fetchClients = async (overrides?: { shelterId?: string; search?: string; page?: number }) => {
    setIsLoading(true);
    setError(null);
    try {
      const effectiveShelterId = overrides && 'shelterId' in overrides ? overrides.shelterId : selectedShelterId;
      const effectiveSearch = overrides && 'search' in overrides ? overrides.search : searchQuery;
      const effectivePage = overrides?.page ?? filters.pageNum ?? 1;

      // Build filter params with search
      const filterParams: GetEmployeesParams & { shelterId?: string } = {
        pageNum: effectivePage,
        limit: pageSize,
        ...(effectiveSearch && effectiveSearch.trim() !== '' && { search: effectiveSearch.trim() }),
        ...(effectiveShelterId && { shelterId: effectiveShelterId }),
      };

      const response = await getAllClients(filterParams);
      if (response.error) {
        setError(response.error);
      } else if (response.data) {
        const transformedClients = response.data.map((client: ApiClient) => ({
          _id: client._id || '',
          id: (client as any).id || client.enrollId || client._id, // Use id, enrollId, or _id as fallback
          firstName: client.firstName,
          lastName: client.lastName,
          phone: client.phone,
          email: client.email,
          caresId: client.caresId || '',
          language: client.language,
          country: client.country,
          bedNumber: client.bedNumber,
          bed: client.bed || (client.bedNumber ? { bedNumber: client.bedNumber } : undefined),
          machineId: client.assignMachine || client.machineId,
          checkInDate: client.checkInDate || new Date().toISOString().split('T')[0],
          status: normalizeStatus(client.status),
          passes: [],
          // Extended employee fields
          enrollId: client.enrollId,
          staffNumber: client.staffNumber,
          idNumber: client.idNumber,
          icCard: client.icCard,
          punchPwd: client.punchPwd,
          departmentId: client.departmentId,
          staffTypeId: client.staffTypeId,
          staffType: client.staffType,
          staffStatus: client.staffStatus,
          // Handle both gender (string: "male"/"female") and sex (number: 0/1) formats from API
          sex: (client as any).gender === 'male' ? 0 : (client as any).gender === 'female' ? 1 : (client.sex !== undefined ? client.sex : undefined),
          stationId: client.stationId,
          station: client.station,
          address: client.address,
          degreeId: client.degreeId,
          degree: client.degree,
          appLogin: client.appLogin,
          punch: client.punch,
          senior: client.senior,
          admin: client.admin,
          superAdmin: client.superAdmin,
          adminRemark: client.adminRemark,
          leave: client.leave,
          leaveType: client.leaveType,
          leaveDate: client.leaveDate,
          leaveDateStr: client.leaveDateStr,
          leaveReason: client.leaveReason,
          photo: client.photo,
          customerId: client.customerId,
          remark: client.remark,
          shelterId: client.shelterId,
          shelterName: client.shelterName,
        }));
        setClients(transformedClients);
        if (response.pagination) {
          setPagination(response.pagination);
        };
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch clients');
    } finally {
      setIsLoading(false);
    }
  };

  const normalizeStatus = (status: string): 'checked in' | 'checked out' | 'awol' => {
    const normalized = status.toLowerCase();
    if (normalized === 'checked in' || normalized === 'checkedin') return 'checked in';
    if (normalized === 'checked out' || normalized === 'checkedout') return 'checked out';
    if (normalized === 'awol') return 'awol';
    return 'checked in';
  };

  const handleSearch = () => {
    setFilters((prev) => ({ ...prev, pageNum: 1 }));
    fetchClients({ shelterId: selectedShelterId, search: searchQuery });
  };

  const handleResetSearch = () => {
    setSearchQuery('');
    setSelectedShelterId('');
    setFilters({ pageNum: 1, limit: 10, shelterId: undefined });
    fetchClients({ shelterId: '', search: '', page: 1 });
  };

  const handleSyncUsers = async () => {
    setIsSyncing(true);
    setError(null);
    try {
      const response = await syncUsers();
      if (response.error) {
        toast.error(response.error);
        setError(response.error);
      } else {
        // Refresh clients after successful sync
        await fetchClients();
        toast.success('Users synced successfully!');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync users');
    } finally {
      setIsSyncing(false);
    }
  };

  const filteredClients = clients
    .sort((a, b) => {
      const dir = sortOrder === 'asc' ? 1 : -1;
      const roomA = a.bed?.roomNumber || '';
      const roomB = b.bed?.roomNumber || '';
      const bedA = a.bed?.bedNumber || a.bedNumber || '';
      const bedB = b.bed?.bedNumber || b.bedNumber || '';
      const hasRoomBedA = roomA && bedA;
      const hasRoomBedB = roomB && bedB;
      if (!hasRoomBedA && !hasRoomBedB) return 0;
      if (!hasRoomBedA) return 1;
      if (!hasRoomBedB) return -1;
      const roomNumA = parseInt(roomA) || 0;
      const roomNumB = parseInt(roomB) || 0;
      if (roomNumA !== roomNumB) return dir * (roomNumA - roomNumB);
      const bedNumA = parseInt(bedA.match(/\d+/)?.[0] || '0');
      const bedNumB = parseInt(bedB.match(/\d+/)?.[0] || '0');
      if (bedNumA !== bedNumB) return dir * (bedNumA - bedNumB);
      const bedCharA = bedA.replace(/\d+/, '');
      const bedCharB = bedB.replace(/\d+/, '');
      return dir * bedCharA.localeCompare(bedCharB);
    });

  const handleOpenModal = (client?: Client) => {
    if (client) {
      setEditingClient(client);
      // Split name into firstName and lastName if available, otherwise use firstName and lastName from client
      let firstName = client.firstName || '';
      let lastName = client.lastName || '';

      // If name exists but firstName/lastName don't, try to split the name
      if (!firstName && !lastName && client.name) {
        const nameParts = client.name.trim().split(/\s+/);
        firstName = nameParts[0] || '';
        lastName = nameParts.slice(1).join(' ') || '';
      }

      // Use shelterId directly from client data, or find from customerId if not available
      let shelterId = client.shelterId || '';
      if (!shelterId && client.customerId) {
        const matchingShelter = shelters.find(s => s.customerId === client.customerId);
        shelterId = matchingShelter?._id || '';
      }
      // For shelter/staff users, auto-select their shelter
      if ((user?.role === 'shelter' || user?.role === 'staff') && !shelterId) {
        const userShelter = shelters.find(s => s.name === user.name);
        shelterId = userShelter?._id || '';
      }
      // Format phone number for display
      const phoneValue = client.phone || client.mobile || '';
      const formattedPhone = phoneValue ? formatPhoneNumber(phoneValue) : '';

      // Split enrollId if it's 6 digits and user is shelter/staff (first 3 = shelter code, last 3 = manual)
      let enrollIdFull = client.enrollId?.toString() || '';
      let enrollIdManual = '';
      if ((user?.role === 'shelter' || user?.role === 'staff') && user?.shelterCode && enrollIdFull.length === 6) {
        const shelterCode = user.shelterCode.padStart(3, '0'); // Ensure 3 digits
        if (enrollIdFull.startsWith(shelterCode)) {
          enrollIdManual = enrollIdFull.slice(3);
        } else {
          enrollIdFull = client.enrollId?.toString() || '';
        }
      }

      // Convert sex/gender to form format ('0' for male, '1' for female)
      // Handle both formats: sex as number (0/1) or string ("0"/"1"), and gender as string ("male"/"female")
      let sexValue: '' | '0' | '1' = '';
      if (client.sex !== undefined && client.sex !== null) {
        const sexStr = client.sex.toString();
        if (sexStr === '0' || sexStr === 'male') {
          sexValue = '0';
        } else if (sexStr === '1' || sexStr === 'female') {
          sexValue = '1';
        }
      }
      // Also check if there's a gender field in the client object
      if (!sexValue && (client as any).gender) {
        const gender = (client as any).gender.toString().toLowerCase();
        if (gender === 'male') {
          sexValue = '0';
        } else if (gender === 'female') {
          sexValue = '1';
        }
      }

      setFormData({
        enrollId: enrollIdFull,
        enrollIdManual: enrollIdManual,
        staffNumber: client.staffNumber || client.caresId || '',
        firstName: firstName,
        lastName: lastName,
        name: `${firstName} ${lastName}`.trim(), // Concatenate for API
        departmentId: client.departmentId?.toString() || '28581', // Use client's departmentId or default
        punchPwd: client.punchPwd || '',
        sex: sexValue, // Set gender field by default
        shelterId: shelterId,
        email: client.email || '',
        phone: formattedPhone,
        caresId: client.caresId ?? '', // Use nullish coalescing to ensure it's always a string
      });
    } else {
      setEditingClient(null);
      // For shelter/staff users, auto-select their shelter
      let shelterId = '';
      if (user?.role === 'shelter' || user?.role === 'staff') {
        const userShelter = shelters.find(s => s.name === user.name);
        shelterId = userShelter?._id || '';
      }
      setFormData({
        enrollId: '',
        enrollIdManual: '',
        staffNumber: '',
        firstName: '',
        lastName: '',
        name: '',
        departmentId: '28581', // Default department ID
        punchPwd: '',
        sex: '',
        shelterId: shelterId,
        email: '',
        phone: '',
        caresId: '',
      });
    }
    setIsModalOpen(true);
  };

  const fetchPassList = async (enrollId: string | number) => {
    setPassListLoading(true);
    const res = await getPassesByClient(enrollId);
    setPassList(res.data ?? []);
    setPassListLoading(false);
  };

  useEffect(() => {
    if (isPassModalOpen && selectedClientForPass?.enrollId != null) {
      fetchPassList(selectedClientForPass.enrollId);
    } else {
      setPassList([]);
    }
  }, [isPassModalOpen, selectedClientForPass?.enrollId]);

  const handleOpenPassModal = (client: Client) => {
    setSelectedClientForPass(client);
    setPassListFilter('all');
    const t = new Date().toISOString().split('T')[0];
    setPassFormData({
      startDate: t,
      startTime: '09:00',
      endDate: t,
      endTime: '10:00',
    });
    setIsPassModalOpen(true);
  };

  const handleClosePassModal = () => {
    setIsPassModalOpen(false);
    setSelectedClientForPass(null);
    const t = new Date().toISOString().split('T')[0];
    setPassFormData({ startDate: t, startTime: '09:00', endDate: t, endTime: '10:00' });
  };

  const handleAddPass = async (e: React.FormEvent) => {
    e.preventDefault();
    const enrollId = selectedClientForPass?.enrollId != null
      ? (typeof selectedClientForPass.enrollId === 'string' ? parseInt(selectedClientForPass.enrollId, 10) : selectedClientForPass.enrollId)
      : NaN;
    if (!selectedClientForPass || isNaN(enrollId)) {
      toast.error('Client has no Enroll ID');
      return;
    }
    setIsPassSubmitting(true);
    try {
      const res = await createPass({
        enrollId,
        startDate: passFormData.startDate,
        startTime: passFormData.startTime,
        endDate: passFormData.endDate,
        endTime: passFormData.endTime,
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success('Pass created successfully');
      fetchClients();
      if (selectedClientForPass?.enrollId != null) fetchPassList(selectedClientForPass.enrollId);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create pass');
    } finally {
      setIsPassSubmitting(false);
    }
  };

  const handleDeletePass = (clientId: string, passId: string) => {
    if (confirm('Are you sure you want to delete this pass?')) {
      setClients(
        clients.map((c) =>
          c._id === clientId
            ? { ...c, passes: c.passes?.filter((p) => p.id !== passId) || [] }
            : c
        )
      );
    }
  };


  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Check file size (10MB limit)
    const maxSize = 10 * 1024 * 1024; // 10MB
    if (file.size > maxSize) {
      setError('File size exceeds 10MB limit. Please upload a smaller file.');
      toast.error('File size exceeds 10MB limit');
      return;
    }

    // Check if file is Excel
    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
    ];
    // if (!validTypes.includes(file.type)) {
    //   setError('Please upload a valid Excel file (.xlsx or .xls)');
    //   toast.error('Invalid file type. Please upload .xlsx or .xls file');
    //   return;
    // }

    setIsUploading(true);
    setError(null);

    try {
      // Convert file to base64
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64String = reader.result as string;
        // Remove data URL prefix if present
        const base64Data = base64String.includes(',') ? base64String.split(',')[1] : base64String;

        const response = await uploadClientExcel(base64Data);
        if (response.error) {
          setError(response.error);
          toast.error(response.error);
        } else {
          setIsUploadModalOpen(false);
          toast.success('Clients uploaded successfully!');
          // Refresh clients list
          await fetchClients();
        }
      };
      reader.readAsDataURL(file);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to upload file';
      setError(errorMessage);
      toast.error(errorMessage);
    } finally {
      setIsUploading(false);
    }
  };

  const handleEnrollIdBlur = async (enrollId: string) => {
    if (!enrollId || enrollId.length < 1) {
      setEnrollIdStatus(null);
      return;
    }
    setEnrollIdStatus('checking');
    try {
      const res = await getClientByEnrollId(enrollId);
      if (res.data) {
        // Found an existing user with this enroll ID
        setEnrollIdStatus('taken');
      } else {
        // Not found = free to use
        setEnrollIdStatus('available');
      }
    } catch {
      setEnrollIdStatus(null);
    }
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingClient(null);
    setEnrollIdStatus(null);
    // For shelter/staff users, auto-select their shelter
    let shelterId = '';
    if (user?.role === 'shelter' || user?.role === 'staff') {
      const userShelter = shelters.find(s => s.name === user.name);
      shelterId = userShelter?._id || '';
    }
    setFormData({
      enrollId: '',
      enrollIdManual: '',
      staffNumber: '',
      firstName: '',
      lastName: '',
      name: '',
      departmentId: '28581', // Default department ID
      punchPwd: '',
      sex: '',
      shelterId: shelterId,
      email: '',
      phone: '',
      caresId: '',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      // Concatenate firstName and lastName into name
      const fullName = `${formData.firstName} ${formData.lastName}`.trim();

      // For shelter/staff users, combine shelter code + manual part for enrollId
      let finalEnrollId = formData.enrollId;
      if ((user?.role === 'shelter' || user?.role === 'staff') && user?.shelterCode && !editingClient) {
        const shelterCode = (user.shelterCode || '').padStart(3, '0'); // Ensure 3 digits
        if (formData.enrollIdManual.length < 3) {
          setError('Enroll ID manual part must be exactly 3 digits');
          setIsSubmitting(false);
          return;
        }
        if (formData.enrollIdManual.length > 3) {
          setError('Enroll ID manual part cannot be more than 3 digits');
          setIsSubmitting(false);
          return;
        }
        const manualPart = formData.enrollIdManual.padStart(3, '0'); // Ensure 3 digits
        finalEnrollId = shelterCode + manualPart;
      }

      // Validate required fields
      if (!finalEnrollId || !formData.staffNumber || !formData.firstName || !formData.lastName || !formData.departmentId || !formData.email || !formData.phone || !formData.punchPwd || !formData.sex) {
        setError('Please fill in all required fields: Enroll ID, Staff Number, First Name, Last Name, Department, Email, Phone, Gender, and Punch Password');
        setIsSubmitting(false);
        return;
      }

      // Validate phone number (must have 10 digits)
      const phoneDigits = removePhoneFormatting(formData.phone.trim());
      if (phoneDigits.length !== 10) {
        setError(`Phone number must be exactly 10 digits. Found: ${phoneDigits.length} digits`);
        setIsSubmitting(false);
        return;
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(formData.email)) {
        setError('Please enter a valid email address');
        setIsSubmitting(false);
        return;
      }

      // Validate punch password (required, must be numbers only, 4-6 digits)
      const punchPwdDigits = formData.punchPwd.replace(/\D/g, '');
      if (punchPwdDigits.length !== formData.punchPwd.length) {
        setError('Punch Password must contain only numbers');
        setIsSubmitting(false);
        return;
      }
      if (punchPwdDigits.length < 4) {
        setError('Punch Password must be at least 4 digits');
        setIsSubmitting(false);
        return;
      }
      if (punchPwdDigits.length > 6) {
        setError('Punch Password cannot be more than 6 digits');
        setIsSubmitting(false);
        return;
      }

      // If editing, use update API
      if (editingClient) {
        // Convert sex (0/1) to gender string ("male"/"female")
        const genderValue = formData.sex === '0' ? 'male' : formData.sex === '1' ? 'female' : undefined;

        const updateData: UpdateUserRequest = {
          enrollId: parseInt(finalEnrollId),
          name: fullName, // Use concatenated name
          staffNumber: formData.staffNumber,
          departmentId: parseInt(formData.departmentId),
          punchPwd: formData.punchPwd, // Required field
          gender: genderValue, // Send as "male" or "female" string
          ...(formData.shelterId && { shelterId: formData.shelterId }),
          email: formData.email,
          phone: removePhoneFormatting(formData.phone.trim()),
          caresId: formData.caresId?.trim() || '', // Always include caresId (empty string if not provided)
        };

        const response = await updateUser(updateData);
        if (response.error) {
          toast.error(response.error);
          setError(response.error);
          return;
        }

        toast.success('Client updated successfully!');
        handleCloseModal();
        await fetchClients();
        return;
      }

      // Add new client
      // Convert sex (0/1) to gender string ("male"/"female")
      const genderValue = formData.sex === '0' ? 'male' : formData.sex === '1' ? 'female' : undefined;

      const employeeData: AddEmployeeRequest = {
        enrollId: parseInt(finalEnrollId),
        staffNumber: formData.staffNumber,
        name: fullName, // Use concatenated name
        departmentId: parseInt(formData.departmentId),
        punchPwd: formData.punchPwd, // Required field
        gender: genderValue, // Send as "male" or "female" string
        ...(formData.shelterId && { shelterId: formData.shelterId }),
        email: formData.email,
        phone: removePhoneFormatting(formData.phone.trim()),
        caresId: formData.caresId?.trim() || '', // Always include caresId (empty string if not provided)
      };

      const response = await addEmployee(employeeData);
      if (response.error) {
        toast.error(response.error);
        setError(response.error);
        return;
      }

      // Show success message
      toast.success('Client added successfully!');
      handleCloseModal();
      await fetchClients();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save client');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteClick = (client: Client) => {
    if (!client || !client.enrollId) {
      setError('Cannot delete client: Invalid Enroll ID');
      return;
    }
    setClientToDelete(client);
    setIsDeleteModalOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!clientToDelete || !clientToDelete.enrollId) {
      setError('Cannot delete client: Invalid Enroll ID');
      setIsDeleteModalOpen(false);
      setClientToDelete(null);
      return;
    }

    // Show confirmation alert
    const confirmMessage = `Are you sure you want to delete client with Enroll ID: ${clientToDelete.enrollId}?`;
    if (!window.confirm(confirmMessage)) {
      return; // User cancelled
    }

    setIsDeleting(true);
    setError(null);

    try {
      const enrollId = typeof clientToDelete.enrollId === 'string'
        ? parseInt(clientToDelete.enrollId)
        : clientToDelete.enrollId;

      if (isNaN(enrollId)) {
        throw new Error('Invalid Enroll ID');
      }

      // Prepare clientIds array with MongoDB _id
      const clientIds = clientToDelete._id ? [clientToDelete._id] : undefined;

      // Pass both enrollId array and clientIds array (MongoDB _id)
      const response = await removeEmployee([enrollId], clientIds);

      if (response.error) {
        console.error('Delete API error:', response.error);
        toast.error(response.error);
        setError(response.error);
        setIsDeleting(false);
        return;
      }

      // Success - close modal and refresh list
      console.log('Client deleted successfully');
      toast.success('Client deleted successfully!');
      setIsDeleting(false);
      setIsDeleteModalOpen(false);
      setClientToDelete(null);
      await fetchClients();
    } catch (err) {
      console.error('Delete error:', err);
      const errorMsg = err instanceof Error ? err.message : 'Failed to delete client';
      toast.error(errorMsg);
      setError(errorMsg);
      setIsDeleting(false);
    }
  };

  const [isExportingPDF, setIsExportingPDF] = useState(false);

  const handleExportPDF = async () => {
    try {
      setIsExportingPDF(true);
      toast.loading('Generating PDF...', { id: 'pdf-export' });

      // Fetch ALL clients for PDF (ignore current page / pagination)
      const pdfParams: GetEmployeesParams & { shelterId?: string } = {
        pageNum: 1,
        limit: 10000,
        ...(searchQuery && searchQuery.trim() !== '' && { search: searchQuery.trim() }),
        ...(selectedShelterId && { shelterId: selectedShelterId }),
      };
      const pdfResponse = await getAllClients(pdfParams);
      const allClientsForPDF = (Array.isArray(pdfResponse.data) ? pdfResponse.data : [])
        .sort((a: any, b: any) => {
          const roomA = a.bed?.roomNumber || '';
          const roomB = b.bed?.roomNumber || '';
          const bedA = a.bed?.bedNumber || a.bedNumber || '';
          const bedB = b.bed?.bedNumber || b.bedNumber || '';
          const hasA = roomA && bedA;
          const hasB = roomB && bedB;
          if (!hasA && !hasB) return 0;
          if (!hasA) return 1;
          if (!hasB) return -1;
          const roomCmp = String(roomA).localeCompare(String(roomB), undefined, { numeric: true });
          return roomCmp !== 0 ? roomCmp : String(bedA).localeCompare(String(bedB), undefined, { numeric: true });
        });

      if (allClientsForPDF.length === 0) {
        toast.error('No clients to export', { id: 'pdf-export' });
        setIsExportingPDF(false);
        return;
      }

      // Create PDF in portrait mode
      const doc = new jsPDF('portrait', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      // Get user name from context
      const generatedByName = user?.name || 'Admin';

      let employeeShelterLogo: string | null = null;
      let employeeOrganisationLogo: string | null = null;
      let employeeOrganisationName: string | null = null;
      let employeeShelterDetails: ShelterApi | null = null;
      if (user?.role === 'employee' || user?.role === 'staff') {
        try {
          const employeeProfileResponse = await getMe();
          if (employeeProfileResponse.data?.shelterId && typeof employeeProfileResponse.data.shelterId === 'object') {
            const shelterId = employeeProfileResponse.data.shelterId as any;
            employeeShelterLogo = shelterId.logo || null;
            employeeOrganisationLogo = shelterId.organisationId?.logo || null;
            employeeOrganisationName = shelterId.organisationId?.name || null;
            // Fetch full shelter details so header shows shelter name/address/phone/email on top (same as shelter user)
            if (shelterId._id) {
              try {
                const shelterRes = await getShelterById(shelterId._id);
                if (shelterRes.data) employeeShelterDetails = shelterRes.data as ShelterApi;
              } catch {
                // Use shelterId as fallback if it has name, address, etc.
                if (shelterId.name) employeeShelterDetails = shelterId as ShelterApi;
              }
            } else if (shelterId.name) {
              employeeShelterDetails = shelterId as ShelterApi;
            }
          }
        } catch (error) {
          console.error('Failed to fetch employee profile for logo:', error);
        }
      }

      let adminOrganisationLogo: string | null = null;
      let adminShelterLogo: string | null = null;
      let adminOrganisationName: string | null = null;
      if (user?.role === 'admin' && selectedShelterId) {
        try {
          const { getShelterLogo } = await import('@/lib/api/logos');
          const shelterLogoResponse = await getShelterLogo(selectedShelterId);
          if (shelterLogoResponse.data) {
            adminOrganisationLogo = (shelterLogoResponse.data as any).organisationLogo || null;
            adminShelterLogo = shelterLogoResponse.data.logo || shelterLogoResponse.data.file || null;
            adminOrganisationName = (shelterLogoResponse.data as any).organisationName || null;
          }
        } catch (error) {
          console.error('Failed to fetch shelter logos for admin:', error);
        }
      }

      // Shelter user: fetch shelter details, right-side logo, and organisation name (from organisationId) for PDF
      let shelterUserLogo: string | null = null;
      let shelterUserDetails: ShelterApi | null = null;
      let shelterOrganisationName: string | null = null;
      if (user?.role === 'shelter' && user?.shelterId) {
        try {
          const shelterRes = await getCurrentShelter();
          if (shelterRes.data) {
            shelterUserDetails = shelterRes.data as ShelterApi;
            shelterUserLogo = (shelterRes.data as any).logo || null;
            shelterOrganisationName = (shelterRes.data as any).organisationId?.name || null;
          }
          if (!shelterUserLogo && user.shelterId) {
            const { getShelterLogo } = await import('@/lib/api/logos');
            const logoRes = await getShelterLogo(user.shelterId);
            if (logoRes.data) shelterUserLogo = logoRes.data.logo || logoRes.data.file || null;
          }
        } catch (error) {
          console.error('Failed to fetch shelter logo for PDF:', error);
        }
      }

      const { yPos: headerYPos, currentShelter } = await setupPDFHeader({
        doc,
        user,
        reportTitle: 'Clients Report',
        pageWidth,
        pageHeight,
        headerY: 15,
        hideAdminLogo: true,
        useShelterLogoOnLeft: user?.role === 'shelter' || user?.role === 'employee' || user?.role === 'staff',
        customLeftLogo: adminOrganisationLogo || employeeOrganisationLogo || null,
        customRightLogo: adminShelterLogo || employeeShelterLogo || shelterUserLogo || null,
        customOrganisationName: adminOrganisationName || employeeOrganisationName || shelterOrganisationName || null,
        selectedShelterId: selectedShelterId || undefined,
        customShelter: selectedShelterDetails || shelterUserDetails || employeeShelterDetails || undefined,
      });

      // Get organization name for footer
      const organizationName = user?.role === 'admin'
        ? 'Ezattain'
        : (currentShelter?.name || 'Ezattain');

      // Report details section – right-aligned (same as attendance)
      const rightMargin = 10;
      let yPos = headerYPos;
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');

      const reportTypeText = `Report type: Clients Report`;
      doc.text(reportTypeText, pageWidth - rightMargin - doc.getTextWidth(reportTypeText), yPos);
      yPos += 5;

      const totalRecordsText = `Total Records: ${allClientsForPDF.length}`;
      doc.text(totalRecordsText, pageWidth - rightMargin - doc.getTextWidth(totalRecordsText), yPos);
      yPos += 5;

      const generatedText = `Generated: ${moment().format('MM/DD/YYYY HH:mm:ss')}`;
      doc.text(generatedText, pageWidth - rightMargin - doc.getTextWidth(generatedText), yPos);
      yPos += 5;

      const generatedByText = `Generated by: ${generatedByName}`;
      doc.text(generatedByText, pageWidth - rightMargin - doc.getTextWidth(generatedByText), yPos);
      yPos += 8;

      // Prepare table data
      const tableData = allClientsForPDF.map((client: any, index: number) => {
        const name = `${client.firstName || ''} ${client.lastName || ''}`.trim() || '-';
        const mobile = client.phone || client.mobile ? formatPhoneNumber(client.phone || client.mobile || '') : '-';
        const email = client.email || '-';
        const roomNumber = client.bed?.roomNumber || '-';
        const bedNumber = client.bed?.bedNumber || client.bedNumber || '-';
        const shelterName = client.shelterName || '-';

        const row: any[] = [
          index + 1, // S. No
          roomNumber, // Room Number
          bedNumber, // Bed Number
          name, // Client Name
          client.enrollId || '-',
          mobile, // Mobile Number
          email, // Email
        ];

        return row;
      });

      // Define column headers - Room No, Bed No, Client Name first
      const headers: string[] = ['S. No', 'Room no.', 'Bed no.', 'Client Name', 'Client ID', 'Mobile Number', 'Email'];

      // Max table width 175mm, centered (same as attendance)
      const isAdmin = user?.role === 'admin';
      const pageMargin = 10;
      const maxTableWidth = pageWidth - pageMargin * 2;
      const rawWidthsAdmin = [15, 20, 20, 50, 20, 25, 55];
      const rawWidthsNonAdmin = [15, 20, 20, 50, 20, 25, 55];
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
          halign: (i === 0 ? 'center' : (i === 1 || i === 2 ? 'left' : (i === 4 ? 'center' : 'left'))) as 'left' | 'center',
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
      const filename = `clients-report-${moment().format('YYYYMMDD-HHmmss')}.pdf`;

      // Add Footer with column format
      addPDFFooter(doc, {
        organizationName,
        reportType: 'Clients Report',
        format: 'column',
      });

      // Save PDF
      doc.save(filename);

      toast.success(`PDF exported successfully! (${allClientsForPDF.length} records)`, { id: 'pdf-export' });
    } catch (err: any) {
      console.error('PDF export error:', err);
      toast.error('Failed to export PDF: ' + (err?.message || 'Unknown error'), { id: 'pdf-export' });
    } finally {
      setIsExportingPDF(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'checked in':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200';
      case 'awol':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200';
      case 'checked out':
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300';
    }
  };


  return (
    <div>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Clients</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage client information and status</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {permissions.canUploadClientExcel && (
            <button
              onClick={() => setIsUploadModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
              </svg>
              Upload Excel
            </button>
          )}
          {permissions.canAddClient && (
            <button
              onClick={() => handleOpenModal()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Client
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
          <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
        </div>
      )}

      {/* Filters Section */}
      <div className="mb-6 bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 p-4">
        <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-${user?.role === 'admin' ? 3 : 2} gap-4`}>
          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Search
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Client ID, Name, Mobile, Room Number, etc..."
                className="w-full pl-10 pr-10 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
              />
              {searchQuery && (
                <button
                  onClick={handleResetSearch}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                  title="Clear search"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
          </div>

          {/* Shelter filter for admin users */}
          {user?.role === 'admin' && (
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Facility
              </label>
              <select
                value={selectedShelterId}
                onChange={(e) => setSelectedShelterId(e.target.value)}
                className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              >
                <option value="">All Facilities</option>
                {shelters.map((shelter) => (
                  <option key={shelter._id} value={shelter._id}>
                    {shelter.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Filter Actions */}
          <div className="flex gap-3 mt-4 items-center justify-end flex-wrap">
            <button
              onClick={() => { setSearchQuery(''); setSelectedShelterId(''); }}
              className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Reset
            </button>
            <button
              onClick={handleExportPDF}
              disabled={isExportingPDF || filteredClients.length === 0 || (user?.role === 'admin' && !selectedShelterId)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              title={user?.role === 'admin' && !selectedShelterId ? 'Please select a shelter first' : ''}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              {isExportingPDF ? 'Exporting...' : 'Export PDF'}
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Clients</h2>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Total: {pagination.total} records | Page {pagination.page} of {pagination.totalPages || 1}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">Show:</label>
              <select
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); fetchClients({ page: 1 }); }}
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
              <button
                onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
                className="flex items-center gap-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 text-sm hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
                title={`Sort by room: ${sortOrder === 'asc' ? 'Room 1 first' : 'Room last first'}`}
              >
                {sortOrder === 'asc' ? '↑' : '↓'} Room {sortOrder === 'asc' ? '↑' : '↓'}
              </button>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
              <svg className="animate-spin h-8 w-8 mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Loading clients...
            </div>
          ) : (
            <table className="w-full min-w-full">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider whitespace-nowrap">
                    S. No
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider whitespace-nowrap">
                    Room no.
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider whitespace-nowrap">
                    Bed no.
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider whitespace-nowrap">
                    Client Name
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider whitespace-nowrap">
                    Client ID
                  </th>
                  {user?.role === 'admin' && (
                    <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider whitespace-nowrap">
                      Facility
                    </th>
                  )}
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider whitespace-nowrap">
                    Mobile Number
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider whitespace-nowrap">
                    Email
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 tracking-wider whitespace-nowrap">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {filteredClients.length === 0 ? (
                  <tr>
                    <td colSpan={user?.role === 'admin' ? 10 : 9} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                      No clients found
                    </td>
                  </tr>
                ) : (
                  filteredClients.map((client, index) => (
                    <tr key={client._id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {index + 1}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {client.bed?.roomNumber || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {client.bed?.bedNumber || client.bedNumber || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                        {client.firstName} {client.lastName}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {client.enrollId || '-'}
                      </td>
                      {user?.role === 'admin' && (
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          {client.shelterName || '-'}
                        </td>
                      )}
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {client.phone || client.mobile ? formatPhoneNumber(client.phone || client.mobile || '') : '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {client.email || '-'}
                      </td>

                      {/* <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(
                            client.status
                          )}`}
                        >
                          Active
                        </span>
                      </td> */}
                      <td className=" py-3 whitespace-nowrap text-sm flex justify-center">
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/clients/bed-history/${client.enrollId || client.id || client._id}`}
                            className="inline-flex items-center gap-1  py-1.5 text-sm font-medium text-purple-600 dark:text-purple-400 hover:text-purple-800 dark:hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded-md transition-colors"
                            title="View bed history"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                              />
                            </svg>
                          </Link>
                          {(user?.role === 'shelter' || user?.role === 'admin') && (
                            <button
                              onClick={() => handleOpenPassModal(client)}
                              disabled={!client.enrollId}
                              className="inline-flex items-center gap-1 py-1.5 text-sm font-medium text-amber-600 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              title={client.enrollId ? 'Passes' : 'Cannot manage passes: No Enroll ID'}
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z" />
                              </svg>
                            </button>
                          )}
                          {user?.role !== 'admin' && (
                            <><button
                              onClick={() => handleOpenModal(client)}
                              disabled={!client.enrollId}
                              className="inline-flex items-center gap-1  py-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              title={client.enrollId ? 'Update client' : 'Cannot update: No Enroll ID'}
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                />
                              </svg>
                            </button>
                              <button
                                onClick={() => handleDeleteClick(client)}
                                disabled={!client.enrollId}
                                className="inline-flex items-center gap-1  py-1.5 text-sm font-medium text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                title={client.enrollId ? 'Delete client' : 'Cannot delete: No Enroll ID'}
                              >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={2}
                                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                  />
                                </svg>
                              </button></>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {pagination.total > 0 && (
          <Pagination
            currentPage={pagination.page}
            total={pagination.total}
            pageSize={pagination.limit}
            totalPages={pagination.totalPages}
            onPageChange={(page) => {
              setFilters(prev => ({ ...prev, pageNum: page }));
              fetchClients({ page });
            }}
          />
        )}
      </div>

      {/* Upload Excel Modal */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        title="Bulk Upload Clients"
        description="Upload an Excel file to import clients in bulk"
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
              href="/user_bulk_upload_template.csv"
              download="client_upload_template.csv"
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
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3">
              <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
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
              onClick={() => setIsUploadModalOpen(false)}
              disabled={isUploading}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
            >
              Close
            </button>
          </div>
        </div>
      </Modal>

      {/* Add/Edit Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={editingClient ? 'Edit Client' : 'Add New Client'}
        description="Enter the client's information below"
      >
        <form onSubmit={handleSubmit} className="space-y-4 max-h-[80vh] overflow-y-auto pr-2">
          {/* Required Fields */}
          <div className="grid grid-cols-2 gap-4">
            {(user?.role === 'shelter' || user?.role === 'staff') && user?.shelterCode && !editingClient ? (
              // Split Enroll ID for shelter/staff users (shelter code + manual 3 digits)
              <div className="w-full">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Enroll ID <span className="text-red-500">*</span>
                </label>
                <div className="flex items-center gap-2 w-full">
                  {/* Shelter Code (disabled, 3 digits) */}
                  <input
                    type="text"
                    value={(user?.shelterCode || '').padStart(3, '0')}
                    disabled
                    readOnly
                    maxLength={3}
                    className="w-[50px] shrink-0 px-1 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed text-center font-mono text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={formData.enrollIdManual}
                    onChange={(e) => {
                      // Only allow numbers, max 3 digits
                      const value = e.target.value.replace(/\D/g, '').slice(0, 3);
                      const shelterCode = (user?.shelterCode || '').padStart(3, '0');
                      const combinedEnrollId = value.length === 3 ? shelterCode + value : '';
                      setEnrollIdStatus(null);
                      setFormData({
                        ...formData,
                        enrollIdManual: value,
                        enrollId: combinedEnrollId,
                        staffNumber: editingClient ? formData.staffNumber : (combinedEnrollId || formData.staffNumber) // Auto-fill Client Number with Enroll ID only when adding
                      });
                    }}
                    onBlur={() => {
                      const shelterCode = (user?.shelterCode || '').padStart(3, '0');
                      const combined = formData.enrollIdManual.length === 3 ? shelterCode + formData.enrollIdManual : '';
                      if (combined) handleEnrollIdBlur(combined);
                    }}
                    placeholder="123"
                    maxLength={3}
                    className="w-1/2 shrink-0  py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-center font-mono text-sm"
                  />
                  {/* Enroll ID status icon */}
                  {enrollIdStatus === 'checking' && (
                    <svg className="animate-spin h-5 w-5 text-blue-500 shrink-0" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                  )}
                  {enrollIdStatus === 'available' && (
                    <svg className="h-5 w-5 text-green-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" title="Enroll ID is available">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                  {enrollIdStatus === 'taken' && (
                    <svg className="h-5 w-5 text-red-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" title="Enroll ID already exists">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  )}
                </div>
                {enrollIdStatus === 'taken' && (
                  <p className="mt-1 text-xs text-red-500">This Enroll ID is already registered.</p>
                )}
                {enrollIdStatus === 'available' && (
                  <p className="mt-1 text-xs text-green-600">Enroll ID is available.</p>
                )}
                {enrollIdStatus === null || enrollIdStatus === 'checking' ? (
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">Enter 3 digits (minimum required)</p>
                ) : null}
              </div>
            ) : (
              // Regular Enroll ID for admin or when editing
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Enroll ID <span className="text-red-500">*</span>
                </label>
                <div className="relative flex items-center">
                  <input
                    type="number"
                    required
                    value={formData.enrollId}
                    onChange={(e) => {
                      const enrollIdValue = e.target.value;
                      setEnrollIdStatus(null);
                      setFormData({
                        ...formData,
                        enrollId: enrollIdValue,
                        staffNumber: editingClient ? formData.staffNumber : enrollIdValue // Auto-fill Client Number with Enroll ID only when adding
                      });
                    }}
                    onBlur={() => {
                      if (!editingClient && formData.enrollId) handleEnrollIdBlur(formData.enrollId);
                    }}
                    disabled={!!editingClient}
                    readOnly={!!editingClient}
                    placeholder="Client registration number"
                    className={`w-full px-3 py-2 pr-9 border border-gray-300 dark:border-gray-600 rounded-md ${editingClient
                      ? 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed'
                      : 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white'
                      } focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none`}
                  />
                  {/* Status icon positioned inside the input on the right */}
                  <span className="absolute right-2 flex items-center pointer-events-none">
                    {enrollIdStatus === 'checking' && (
                      <svg className="animate-spin h-4 w-4 text-blue-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                    )}
                    {enrollIdStatus === 'available' && (
                      <svg className="h-4 w-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" title="Enroll ID is available">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                    )}
                    {enrollIdStatus === 'taken' && (
                      <svg className="h-4 w-4 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" title="Enroll ID already exists">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    )}
                  </span>
                </div>
                {enrollIdStatus === 'taken' && (
                  <p className="mt-1 text-xs text-red-500">This Enroll ID is already registered.</p>
                )}
                {enrollIdStatus === 'available' && (
                  <p className="mt-1 text-xs text-green-600">Enroll ID is available.</p>
                )}
                {editingClient && (
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                    Enroll ID cannot be changed
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Client Number <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.staffNumber}
                onChange={(e) => setFormData({ ...formData, staffNumber: e.target.value })}
                placeholder="Client ID"
                disabled={!!formData.enrollId}
                readOnly={!!formData.enrollId}
                className={`w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md ${formData.enrollId
                  ? 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed'
                  : 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white'
                  } focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none`}
              />
              {formData.enrollId && (
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Client Number is automatically set from Enroll ID
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.firstName}
                onChange={(e) => {
                  const firstName = filterNumbersFromName(e.target.value);
                  const fullName = `${firstName} ${formData.lastName}`.trim();
                  setFormData({ ...formData, firstName, name: fullName });
                }}
                placeholder="First name"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Last Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.lastName}
                onChange={(e) => {
                  const lastName = filterNumbersFromName(e.target.value);
                  const fullName = `${formData.firstName} ${lastName}`.trim();
                  setFormData({ ...formData, lastName, name: fullName });
                }}
                placeholder="Last name"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="client@example.com"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Phone <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.phone}
                onChange={(e) => {
                  const formatted = formatPhoneNumber(e.target.value);
                  setFormData({ ...formData, phone: formatted });
                }}
                placeholder="XXX-XXX-XXXX"
                maxLength={12}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              CARES ID *
            </label>
            <input
              type="text"
              value={formData.caresId}
              minLength={7}
              maxLength={7}
              onChange={(e) => {
                // Only allow numbers and limit to 6 digits
                const value = e.target.value.replace(/\D/g, '').slice(0, 7);
                setFormData({ ...formData, caresId: value });
              }}
              placeholder="Enter CARES ID"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
          </div>

          {/* Department - dynamic dropdown (same behavior as Employees) */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Department <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={formData.departmentId}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  departmentId: e.target.value,
                })
              }
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            >
              <option value="">Select department</option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name} ({dept.id})
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Choose the department for this client. This will be sent as Department ID in the request.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Gender <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={formData.sex}
              onChange={(e) => setFormData({ ...formData, sex: e.target.value as '' | '0' | '1' })}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            >
              <option value="">Select gender</option>
              <option value="0">Male</option>
              <option value="1">Female</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Punch Password <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.punchPwd}
              minLength={4}
              onChange={(e) => {
                // Only allow numbers and limit to 6 digits
                const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                setFormData({ ...formData, punchPwd: value });
              }}
              placeholder="Card-punch password (4-6 digits, numbers only)"
              maxLength={6}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Must be 4-6 digits, numbers only
            </p>
          </div>

          {user?.role === 'admin' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Facility
              </label>
              <select
                value={formData.shelterId}
                onChange={(e) => setFormData({ ...formData, shelterId: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              >

                <option value="">Select Facility</option>
                {shelters.map((shelter) => (
                  <option key={shelter._id} value={shelter._id}>
                    {shelter.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {(user?.role === 'shelter' || user?.role === 'staff') && formData.shelterId && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Shelter
              </label>
              <input
                type="text"
                value={shelters.find(s => s._id === formData.shelterId)?.name || ''}
                disabled
                readOnly
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed"
              />
            </div>
          )}




          <div className="flex justify-end gap-3 pt-4">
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
                  {editingClient ? 'Updating...' : 'Creating...'}
                </span>
              ) : (
                editingClient ? 'Update Client' : 'Add Client'
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Pass Modal: list of passes for client + Add pass form */}
      {isPassModalOpen && selectedClientForPass && (
        <Modal
          isOpen={isPassModalOpen}
          onClose={handleClosePassModal}
          title="Passes"
          description={`${selectedClientForPass.firstName} ${selectedClientForPass.lastName}`}
          maxWidth="2xl"
        >
          <div className="space-y-6">
            {/* List of passes */}
            <div>
              <div className="flex items-center justify-between gap-2 mb-3">
                <h4 className="text-sm font-semibold text-gray-900 dark:text-white">Pass history</h4>
                <div className="flex items-center gap-1">
                  {(['all', 'active', 'expired'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setPassListFilter(f)}
                      className={`px-2 py-1 rounded text-xs font-medium ${passListFilter === f
                        ? f === 'expired'
                          ? 'bg-amber-600 text-white'
                          : f === 'active'
                            ? 'bg-green-600 text-white'
                            : 'bg-blue-600 text-white'
                        : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                        }`}
                    >
                      {f === 'all' ? 'All' : f === 'active' ? 'Active' : 'Expired'}
                    </button>
                  ))}
                </div>
              </div>
              {passListLoading ? (
                <p className="text-sm text-gray-500 dark:text-gray-400 py-4">Loading passes...</p>
              ) : (() => {
                const filtered =
                  passListFilter === 'all'
                    ? passList
                    : passListFilter === 'expired'
                      ? passList.filter((p) => p.isExpired)
                      : passList.filter((p) => !p.isExpired);
                const shelterName = (p: PassRecord) =>
                  typeof p.shelterId === 'object' && p.shelterId?.name ? p.shelterId.name : typeof p.shelterId === 'string' ? p.shelterId : '—';
                const formatPassDate = (iso: string) => (iso ? moment(iso).format('MM/DD/YYYY') : '—');
                if (filtered.length === 0) {
                  return (
                    <p className="text-sm text-gray-500 dark:text-gray-400 py-4">
                      {passList.length === 0 ? 'No passes for this client.' : `No ${passListFilter} passes.`}
                    </p>
                  );
                }
                return (
                  <div className="overflow-x-auto rounded border border-gray-200 dark:border-gray-700 max-h-48 overflow-y-auto">
                    <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700 text-sm">
                      <thead className="bg-gray-50 dark:bg-gray-900 sticky top-0">
                        <tr>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Facility</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Start</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">End</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Created</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-800">
                        {filtered.map((p) => (
                          <tr key={p._id}>
                            <td className="px-3 py-2 text-gray-900 dark:text-white">{shelterName(p)}</td>
                            <td className="px-3 py-2 text-gray-600 dark:text-gray-300">{formatPassDate(p.startDate)} {p.startTime || ''}</td>
                            <td className="px-3 py-2 text-gray-600 dark:text-gray-300">{formatPassDate(p.endDate)} {p.endTime || ''}</td>
                            <td className="px-3 py-2 text-gray-600 dark:text-gray-300">{p.createdAt ? formatPassDate(p.createdAt) : '—'}</td>
                            <td className="px-3 py-2">
                              <span
                                className={`inline-flex px-1.5 py-0.5 text-xs font-medium rounded ${p.isExpired ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300' : 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300'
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
                );
              })()}
            </div>

            {/* Add pass form */}
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-3">Add pass</h4>
              <form onSubmit={handleAddPass} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Start Date *</label>
                    <input
                      type="date"
                      required
                      value={passFormData.startDate}
                      onChange={(e) => setPassFormData({ ...passFormData, startDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Start Time *</label>
                    <input
                      type="time"
                      required
                      value={passFormData.startTime}
                      onChange={(e) => setPassFormData({ ...passFormData, startTime: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">End Date *</label>
                    <input
                      type="date"
                      required
                      value={passFormData.endDate}
                      onChange={(e) => setPassFormData({ ...passFormData, endDate: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">End Time *</label>
                    <input
                      type="time"
                      required
                      value={passFormData.endTime}
                      onChange={(e) => setPassFormData({ ...passFormData, endTime: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={isPassSubmitting || !selectedClientForPass?.enrollId}
                  className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium rounded-md transition-colors"
                >
                  {isPassSubmitting ? 'Creating...' : 'Create pass'}
                </button>
              </form>
            </div>
          </div>
        </Modal>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setClientToDelete(null);
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete Client"
        message={
          clientToDelete
            ? `Are you sure you want to delete ${clientToDelete.firstName} ${clientToDelete.lastName}? This action cannot be undone.`
            : 'Are you sure you want to delete this client?'
        }
        confirmText="Delete"
        cancelText="Cancel"
        confirmButtonColor="red"
        isLoading={isDeleting}
      />
    </div>
  );
}
