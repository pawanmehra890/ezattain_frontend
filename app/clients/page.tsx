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
  type ExtendedClient as ApiClient,
  type GetEmployeesParams,
  type AddEmployeeRequest,
  type UpdateUserRequest,
} from '@/lib/api/clients';
import { getDepartments } from '@/lib/api/departments';
import { getShelters } from '@/lib/api/shelters';
import { formatPhoneNumber, removePhoneFormatting } from '@/lib/utils/phone';
import { getAdminLogo, getShelterLogo } from '@/lib/api/logos';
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
  const [showFilters, setShowFilters] = useState(true);
  const [filters, setFilters] = useState<GetEmployeesParams & { clientId?: string; roomNumber?: string; shelterId?: string }>({
    enrollId: undefined,
    staffNumber: '',
    name: '',
    mobile: '',
    departmentIds: [],
    customerId: undefined,
    pageNum: 1,
    limit: 50,
    clientId: '',
    roomNumber: '',
    shelterId: '',
  });
  const [selectedShelterId, setSelectedShelterId] = useState<string>('');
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
  const [isSyncing, setIsSyncing] = useState(false);
  const [passFormData, setPassFormData] = useState({
    passNumber: '',
    issueDate: new Date().toISOString().split('T')[0],
    expiryDate: '',
    status: 'active' as 'active' | 'expired' | 'revoked',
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
    fetchClients();
    fetchDepartments();
    fetchShelters();
  }, []);

  const fetchDepartments = async () => {
    try {
      const response = await getDepartments({});
      if (response.data && response.data.data) {
        // Flatten hierarchical departments
        const flattenDepartments = (depts: any[]): any[] => {
          const result: any[] = [];
          depts.forEach((dept) => {
            result.push({ id: dept.id, name: dept.name });
            if (dept.children && dept.children.length > 0) {
              result.push(...flattenDepartments(dept.children));
            }
          });
          return result;
        };
        setDepartments(flattenDepartments(response.data.data));
      }
    } catch (err) {
      console.error('Failed to fetch departments:', err);
    }
  };

  const fetchShelters = async () => {
    try {
      const response = await getShelters();
      if (response.data && response.data.data) {
        const sheltersData = Array.isArray(response.data.data) ? response.data.data : [response.data.data];
        setShelters(sheltersData.map(s => ({ _id: s._id, name: s.name, customerId: s.customerId })));
      }
    } catch (err) {
      console.error('Failed to fetch shelters:', err);
    }
  };

  const fetchClients = async () => {
    setIsLoading(true);
    setError(null);
    try {
      // Build filter params
      const filterParams: any = {
        ...(filters.enrollId && { enrollId: filters.enrollId }),
        ...(filters.staffNumber && filters.staffNumber.trim() !== '' && { staffNumber: filters.staffNumber }),
        ...(filters.name && filters.name.trim() !== '' && { name: filters.name }),
        ...(filters.mobile && filters.mobile.trim() !== '' && { mobile: filters.mobile }),
        ...(filters.departmentIds && filters.departmentIds.length > 0 && { departmentIds: filters.departmentIds }),
        ...(filters.customerId && { customerId: filters.customerId }),
        ...(filters.clientId && filters.clientId.trim() !== '' && { clientId: filters.clientId.trim() }),
        ...(filters.roomNumber && filters.roomNumber.trim() !== '' && { roomNumber: filters.roomNumber.trim() }),
        ...(filters.shelterId && filters.shelterId.trim() !== '' && { shelterId: filters.shelterId.trim() }),
        pageNum: filters.pageNum || 1,
        limit: filters.limit || 50,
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
          sex: client.sex,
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

  const handleFilterChange = (key: keyof GetEmployeesParams, value: any) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value === '' ? undefined : value,
    }));
  };

  const handleApplyFilters = () => {
    setFilters((prev) => ({ ...prev, pageNum: 1 }));
    fetchClients();
  };

  const handleResetFilters = () => {
    setFilters({
      enrollId: undefined,
      staffNumber: '',
      name: '',
      mobile: '',
      departmentIds: [],
      customerId: undefined,
      pageNum: 1,
      limit: 50,
      clientId: '',
      roomNumber: '',
      shelterId: '',
    });
    setTimeout(() => {
      fetchClients();
    }, 0);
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
    .filter(
      (client) =>
        `${client.firstName} ${client.lastName}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
        client.phone.includes(searchQuery) ||
        client.bedNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        client.caresId?.toLowerCase().includes(searchQuery.toLowerCase())
    )
    .sort((a, b) => {
      // Extract room numbers
      const roomA = a.bed?.roomNumber || '';
      const roomB = b.bed?.roomNumber || '';

      // Extract bed numbers
      const bedA = a.bed?.bedNumber || a.bedNumber || '';
      const bedB = b.bed?.bedNumber || b.bedNumber || '';

      // Check if either client has no room/bed data - push to end
      const hasRoomBedA = roomA && bedA;
      const hasRoomBedB = roomB && bedB;

      if (!hasRoomBedA && !hasRoomBedB) {
        // Both have no data, keep original order
        return 0;
      }
      if (!hasRoomBedA) {
        // A has no data, put it last
        return 1;
      }
      if (!hasRoomBedB) {
        // B has no data, put it last
        return -1;
      }

      // Both have data, sort by room number first (numeric)
      const roomNumA = parseInt(roomA) || 0;
      const roomNumB = parseInt(roomB) || 0;

      if (roomNumA !== roomNumB) {
        return roomNumA - roomNumB;
      }

      // If room numbers are equal, sort by bed number
      // Extract numeric part and alphabetic part for natural sorting
      const bedNumA = bedA.match(/\d+/)?.[0] || '';
      const bedNumB = bedB.match(/\d+/)?.[0] || '';
      const bedCharA = bedA.replace(/\d+/, '') || '';
      const bedCharB = bedB.replace(/\d+/, '') || '';

      // Compare numeric parts
      const bedNumAInt = parseInt(bedNumA) || 0;
      const bedNumBInt = parseInt(bedNumB) || 0;

      if (bedNumAInt !== bedNumBInt) {
        return bedNumAInt - bedNumBInt;
      }

      // If numeric parts are equal, compare alphabetic parts
      return bedCharA.localeCompare(bedCharB);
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

      setFormData({
        enrollId: enrollIdFull,
        enrollIdManual: enrollIdManual,
        staffNumber: client.staffNumber || client.caresId || '',
        firstName: firstName,
        lastName: lastName,
        name: `${firstName} ${lastName}`.trim(), // Concatenate for API
        departmentId: client.departmentId?.toString() || '28581', // Use client's departmentId or default
        punchPwd: client.punchPwd || '',
        sex: client.sex?.toString() === '0' || client.sex?.toString() === '1' ? (client.sex.toString() as '0' | '1') : '',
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

  const handleOpenPassModal = (client: Client) => {
    setSelectedClientForPass(client);
    setPassFormData({
      passNumber: '',
      issueDate: new Date().toISOString().split('T')[0],
      expiryDate: '',
      status: 'active',
    });
    setIsPassModalOpen(true);
  };

  const handleClosePassModal = () => {
    setIsPassModalOpen(false);
    setSelectedClientForPass(null);
    setPassFormData({
      passNumber: '',
      issueDate: new Date().toISOString().split('T')[0],
      expiryDate: '',
      status: 'active',
    });
  };

  const handleAddPass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClientForPass) return;

    const newPass: Pass = {
      id: Date.now().toString(),
      passNumber: passFormData.passNumber,
      issueDate: passFormData.issueDate,
      expiryDate: passFormData.expiryDate,
      status: passFormData.status,
    };

    setClients(
      clients.map((c) =>
        c._id === selectedClientForPass._id
          ? { ...c, passes: [...(c.passes || []), newPass] }
          : c
      )
    );
    handleClosePassModal();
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

  const handleCloseModal = () => {
    setIsModalOpen(false);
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
        const updateData: UpdateUserRequest = {
          enrollId: parseInt(finalEnrollId),
          name: fullName, // Use concatenated name
          staffNumber: formData.staffNumber,
          departmentId: parseInt(formData.departmentId),
          punchPwd: formData.punchPwd, // Required field
          gender: parseInt(formData.sex) as 0 | 1, // Required field
          ...(formData.shelterId && { shelterId: formData.shelterId }),
          email: formData.email,
          phone: removePhoneFormatting(formData.phone.trim()),
          ...(formData.caresId && formData.caresId.trim() !== '' && { caresId: formData.caresId.trim() }),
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
      const employeeData: AddEmployeeRequest = {
        enrollId: parseInt(finalEnrollId),
        staffNumber: formData.staffNumber,
        name: fullName, // Use concatenated name
        departmentId: parseInt(formData.departmentId),
        punchPwd: formData.punchPwd, // Required field
        sex: parseInt(formData.sex) as 0 | 1, // Required field
        ...(formData.shelterId && { shelterId: formData.shelterId }),
        email: formData.email,
        phone: removePhoneFormatting(formData.phone.trim()),
        ...(formData.caresId && formData.caresId.trim() !== '' && { caresId: formData.caresId.trim() }),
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

      // Pass as array: [enrollId] for single deletion
      const response = await removeEmployee([enrollId]);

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

  const handleExportPDF = async () => {
    try {
      setIsLoading(true);
      toast.loading('Generating PDF...', { id: 'pdf-export' });

      if (filteredClients.length === 0) {
        toast.error('No clients to export', { id: 'pdf-export' });
        setIsLoading(false);
        return;
      }

      // Helper function to convert image URL to base64
      const convertImageUrlToBase64 = async (imageUrl: string): Promise<string | null> => {
        try {
          const response = await fetch(imageUrl);
          const blob = await response.blob();
          return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onloadend = () => {
              const base64String = reader.result as string;
              resolve(base64String);
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });
        } catch (error) {
          console.error('Failed to convert image URL to base64:', error);
          return null;
        }
      };

      // Fetch admin logo only
      let adminLogoBase64: string | null = null;

      try {
        // Fetch admin logo for left side
        const adminLogoResponse = await getAdminLogo();
        if (adminLogoResponse.data) {
          if (adminLogoResponse.data.logo) {
            adminLogoBase64 = await convertImageUrlToBase64(adminLogoResponse.data.logo);
          } else if (adminLogoResponse.data.file) {
            adminLogoBase64 = adminLogoResponse.data.file;
          }
        }
      } catch (error) {
        console.error('Failed to fetch admin logo:', error);
      }

      // Create PDF in portrait mode
      const doc = new jsPDF('portrait', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      // Get user name from context
      const generatedByName = user?.name || 'Admin';

      // Header section with logo and title
      const headerY = 15;
      const leftLogoX = 20;
      const logoSize = 16;

      // Add admin logo on the left side if available
      if (adminLogoBase64) {
        try {
          doc.addImage(adminLogoBase64, 'PNG', leftLogoX, headerY - logoSize / 2, logoSize, logoSize);
        } catch (error) {
          console.error('Failed to add admin logo to PDF:', error);
          doc.setDrawColor(200, 200, 200);
          doc.setLineWidth(0.5);
          doc.circle(leftLogoX + logoSize / 2, headerY, logoSize / 2, 'S');
        }
      } else {
        doc.setDrawColor(200, 200, 200);
        doc.setLineWidth(0.5);
        doc.circle(leftLogoX + logoSize / 2, headerY, logoSize / 2, 'S');
      }

      // Title centered and underlined
      const title = 'Clients Report';
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      const titleWidth = doc.getTextWidth(title);
      const titleX = (pageWidth - titleWidth) / 2;
      doc.text(title, titleX, headerY);

      // Underline the title
      doc.setLineWidth(0.5);
      doc.setDrawColor(0, 0, 0);
      doc.line(titleX, headerY + 2, titleX + titleWidth, headerY + 2);

      // Report details section
      let yPos = headerY + 15;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');

      doc.text(`Report type: Clients Report`, 20, yPos);
      yPos += 6;

      doc.text(`Total Records: ${filteredClients.length}`, 20, yPos);

      // Generated timestamp on the same line, aligned right
      const generatedText = `Generated: ${moment().format('MM/DD/YYYY HH:mm:ss')}`;
      const generatedTextWidth = doc.getTextWidth(generatedText);
      doc.text(generatedText, pageWidth - 20 - generatedTextWidth, yPos);
      yPos += 6;

      // Generated by user name
      doc.text(`Generated by: ${generatedByName}`, 20, yPos);
      yPos += 10;

      // Prepare table data
      const tableData = filteredClients.map((client, index) => {
        const name = `${client.firstName || ''} ${client.lastName || ''}`.trim() || '-';
        const mobile = client.phone || client.mobile ? formatPhoneNumber(client.phone || client.mobile || '') : '-';
        const email = client.email || '-';
        const roomNumber = client.bed?.roomNumber || '-';
        const bedNumber = client.bed?.bedNumber || client.bedNumber || '-';
        const shelterName = client.shelterName || '-';

        const row: any[] = [
          index + 1, // S. No
          client.enrollId || '-', // Client ID
        ];

        // Add Shelter column only for admin
        if (user?.role === 'admin') {
          row.push(shelterName); // Shelter
        }

        row.push(
          roomNumber, // Room Number
          bedNumber, // Bed Number
          name, // Name
          mobile, // Mobile Number
          email, // Email
        );

        return row;
      });

      // Define column headers
      const headers: string[] = ['S. No', 'Client ID'];
      if (user?.role === 'admin') {
        headers.push('Shelter');
      }
      headers.push('Room no.', 'Bed no.', 'Client Name', 'Mobile Number', 'Email');

      // Calculate column widths
      const baseWidths = [18, 22]; // S. No, Client ID
      if (user?.role === 'admin') {
        baseWidths.push(30); // Shelter
      }
      baseWidths.push(25, 25, 35, 28, 35); // Room Number, Bed Number, Client Name, Mobile Number, Email

      const totalTableWidth = baseWidths.reduce((sum, width) => sum + width, 0);
      const equalMargin = (pageWidth - totalTableWidth) / 2; // Center the table

      // Add table with styling matching the UI table
      autoTable(doc, {
        startY: yPos,
        head: [headers],
        body: tableData,
        theme: 'grid',
        headStyles: {
          fillColor: [249, 250, 251], // bg-gray-50 - light gray background like table header
          textColor: [107, 114, 128], // text-gray-500 - medium gray text
          fontStyle: 'bold',
          fontSize: 9,
          lineColor: [229, 231, 235], // border-gray-200 - light gray borders
          lineWidth: 0.5,
          cellPadding: 3
        },
        bodyStyles: {
          fillColor: [255, 255, 255], // bg-white - white background
          textColor: [75, 85, 99], // text-gray-600 - darker gray text
          fontSize: 9,
          lineColor: [229, 231, 235], // border-gray-200 - light gray borders
          lineWidth: 0.5,
          cellPadding: 3
        },
        alternateRowStyles: {
          fillColor: [255, 255, 255], // Keep white for all rows
        },
        styles: {
          fontSize: 9,
          cellPadding: 3,
          lineColor: [229, 231, 235], // border-gray-200
          lineWidth: 0.5,
          overflow: 'linebreak'
        },
        margin: { left: equalMargin, right: equalMargin },
        columnStyles: (() => {
          const styles: any = {
            0: { cellWidth: 18, halign: 'center' }, // S. No
            1: { cellWidth: 22, halign: 'center' }, // Client ID
          };
          if (user?.role === 'admin') {
            styles[2] = { cellWidth: 30, halign: 'left' }; // Shelter
            styles[3] = { cellWidth: 25, halign: 'left' }; // Room Number
            styles[4] = { cellWidth: 25, halign: 'left' }; // Bed Number
            styles[5] = { cellWidth: 35, halign: 'left' }; // Client Name
            styles[6] = { cellWidth: 28, halign: 'left' }; // Mobile Number
            styles[7] = { cellWidth: 35, halign: 'left' }; // Email
          } else {
            styles[2] = { cellWidth: 25, halign: 'left' }; // Room Number
            styles[3] = { cellWidth: 25, halign: 'left' }; // Bed Number
            styles[4] = { cellWidth: 35, halign: 'left' }; // Client Name
            styles[5] = { cellWidth: 28, halign: 'left' }; // Mobile Number
            styles[6] = { cellWidth: 35, halign: 'left' }; // Email
          }
          return styles;
        })(),
      });

      // Generate filename with timestamp
      const filename = `clients-report-${moment().format('YYYYMMDD-HHmmss')}.pdf`;

      // Save PDF
      doc.save(filename);

      toast.success(`PDF exported successfully! (${filteredClients.length} records)`, { id: 'pdf-export' });
    } catch (err: any) {
      console.error('PDF export error:', err);
      toast.error('Failed to export PDF: ' + (err?.message || 'Unknown error'), { id: 'pdf-export' });
    } finally {
      setIsLoading(false);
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
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Clients</h1>
        <p className="text-gray-600 dark:text-gray-400">Manage client information and status</p>
      </div>

      {error && (
        <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md">
          <p className="text-sm text-red-800 dark:text-red-200">{error}</p>
        </div>
      )}

      {/* Filters Section */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700 mb-6">
        <div className="p-4">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Filters</h2>
          <div className="flex flex-wrap items-end gap-4">
            {user?.role === 'admin' && (
              <div className="flex-1 min-w-[150px]">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                  Shelter
                </label>
                <select
                  value={filters.shelterId || ''}
                  onChange={(e) => setFilters({ ...filters, shelterId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                >
                  <option value="">All Shelters</option>
                  {shelters.map((shelter) => (
                    <option key={shelter._id} value={shelter._id}>
                      {shelter.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Client ID
              </label>
              <input
                type="text"
                value={filters.clientId || ''}
                onChange={(e) => setFilters({ ...filters, clientId: e.target.value })}
                placeholder="Enter Client ID"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
              />
            </div>
            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Mobile Number
              </label>
              <input
                type="text"
                value={filters.mobile || ''}
                onChange={(e) => setFilters({ ...filters, mobile: e.target.value })}
                placeholder="Enter Mobile Number"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
              />
            </div>
            <div className="flex-1 min-w-[150px]">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Room Number
              </label>
              <input
                type="text"
                value={filters.roomNumber || ''}
                onChange={(e) => setFilters({ ...filters, roomNumber: e.target.value })}
                placeholder="Enter Room Number"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleApplyFilters}
                className="inline-flex items-center justify-center gap-2 px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-all shadow-sm hover:shadow-md"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                Search
              </button>
              <button
                onClick={handleResetFilters}
                className="inline-flex items-center justify-center gap-2 px-5 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-all shadow-sm hover:shadow-md"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Reset
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="relative flex-1 max-w-md">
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
              placeholder="Search clients..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white placeholder-gray-500 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
          </div>
          <div className="flex gap-2">
            {/* <button
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              View room History
            </button> */}
            {/* <button
              onClick={handleSyncUsers}
              disabled={isSyncing}
              className="inline-flex items-center gap-2 px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSyncing ? (
                <>
                  <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Syncing...
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Sync Users
                </>
              )}
            </button> */}
            {permissions.canUploadClientExcel && (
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
            <button
              onClick={handleExportPDF}
              disabled={isLoading || filteredClients.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              Export PDF
            </button>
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

        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
              Loading clients...
            </div>
          ) : (
            <table className="w-full min-w-full">
              <thead>
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold tracking-wider whitespace-nowrap">
                    S. No
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold tracking-wider whitespace-nowrap">
                    Room no.
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold tracking-wider whitespace-nowrap">
                    Bed no.
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold tracking-wider whitespace-nowrap">
                    Client ID
                  </th>
                  {user?.role === 'admin' && (
                    <th className="px-4 py-3 text-left text-xs font-bold tracking-wider whitespace-nowrap">
                      Shelter
                    </th>
                  )}

                  <th className="px-4 py-3 text-left text-xs font-bold tracking-wider whitespace-nowrap">
                    Client  Name
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold tracking-wider whitespace-nowrap">
                    Mobile Number
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold tracking-wider whitespace-nowrap">
                    Email
                  </th>

                  {/* <th className="px-4 py-3 text-left text-xs font-bold tracking-wider whitespace-nowrap">
                    Status
                  </th> */}
                  <th className="px-4 py-3 text-left text-xs font-bold tracking-wider whitespace-nowrap">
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
                        {client.enrollId || '-'}
                      </td>
                      {user?.role === 'admin' && (
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          {client.shelterName || '-'}
                        </td>
                      )}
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
                          <button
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
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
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
                      setFormData({
                        ...formData,
                        enrollIdManual: value,
                        enrollId: combinedEnrollId,
                        staffNumber: editingClient ? formData.staffNumber : (combinedEnrollId || formData.staffNumber) // Auto-fill Client Number with Enroll ID only when adding
                      });
                    }}
                    placeholder="123"
                    maxLength={3}
                    className="w-1/2 shrink-0  py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none text-center font-mono text-sm"
                  />
                </div>
                <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                  Enter 3 digits (minimum required)
                </p>
              </div>
            ) : (
              // Regular Enroll ID for admin or when editing
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Enroll ID <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  value={formData.enrollId}
                  onChange={(e) => {
                    const enrollIdValue = e.target.value;
                    setFormData({
                      ...formData,
                      enrollId: enrollIdValue,
                      staffNumber: editingClient ? formData.staffNumber : enrollIdValue // Auto-fill Client Number with Enroll ID only when adding
                    });
                  }}
                  disabled={!!editingClient}
                  readOnly={!!editingClient}
                  placeholder="Client registration number"
                  className={`w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md ${editingClient
                    ? 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed'
                    : 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white'
                    } focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none`}
                />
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
                  const firstName = e.target.value;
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
                  const lastName = e.target.value;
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

          {/* Department ID - Read-only preview */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Department ID
            </label>
            <input
              type="text"
              value="28581"
              disabled
              readOnly
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 cursor-not-allowed"
            />
            <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
              Department ID 28581 will be used for this client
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
                Shelter
              </label>
              <select
                value={formData.shelterId}
                onChange={(e) => setFormData({ ...formData, shelterId: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              >
                <option value="">Select Shelter</option>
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

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              CARES ID
            </label>
            <input
              type="text"
              value={formData.caresId}
              onChange={(e) => setFormData({ ...formData, caresId: e.target.value })}
              placeholder="Enter CARES ID"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
          </div>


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

      {/* Pass Management Modal */}
      {isPassModalOpen && selectedClientForPass && (
        <Modal
          isOpen={isPassModalOpen}
          onClose={handleClosePassModal}
          title="Pass Management"
          description={`${selectedClientForPass.firstName} ${selectedClientForPass.lastName}`}
          maxWidth="2xl"
        >

          <div>
            <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Add New Pass</h4>
            <form onSubmit={handleAddPass} className="space-y-4 mb-6">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Pass Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={passFormData.passNumber}
                    onChange={(e) => setPassFormData({ ...passFormData, passNumber: e.target.value })}
                    placeholder="e.g., PASS-001"
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Status
                  </label>
                  <select
                    value={passFormData.status}
                    onChange={(e) =>
                      setPassFormData({ ...passFormData, status: e.target.value as 'active' | 'expired' | 'revoked' })
                    }
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  >
                    <option value="active">Active</option>
                    <option value="expired">Expired</option>
                    <option value="revoked">Revoked</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Issue Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={passFormData.issueDate}
                    onChange={(e) => setPassFormData({ ...passFormData, issueDate: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Expiry Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={passFormData.expiryDate}
                    onChange={(e) => setPassFormData({ ...passFormData, expiryDate: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
              >
                Add Pass
              </button>
            </form>

            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <h4 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Existing Passes</h4>
              {selectedClientForPass.passes && selectedClientForPass.passes.length > 0 ? (
                <div className="space-y-2">
                  {selectedClientForPass.passes.map((pass) => (
                    <div
                      key={pass.id}
                      className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-700 rounded-md"
                    >
                      <div>
                        <p className="text-sm font-medium text-gray-900 dark:text-white">{pass.passNumber}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          Issued: {pass.issueDate} | Expires: {pass.expiryDate}
                        </p>
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full mt-1 ${pass.status === 'active'
                            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                            : pass.status === 'expired'
                              ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                              : 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300'
                            }`}
                        >
                          {pass.status}
                        </span>
                      </div>
                      <button
                        onClick={() => handleDeletePass(selectedClientForPass._id, pass.id)}
                        className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600"
                        title="Delete Pass"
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
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500 dark:text-gray-400">No passes found</p>
              )}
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
