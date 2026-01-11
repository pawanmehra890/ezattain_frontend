'use client';

import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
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

interface Pass {
  _id: string;
  passNumber: string;
  issueDate: string;
  expiryDate: string;
  status: 'active' | 'expired' | 'revoked';
}

interface Client {
  _id: string;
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
  const [filters, setFilters] = useState<GetEmployeesParams>({
    enrollId: undefined,
    staffNumber: '',
    name: '',
    mobile: '',
    departmentIds: [],
    customerId: undefined,
    pageNum: 1,
    limit: 50,
  });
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
    staffNumber: '',
    name: '',
    departmentId: '28581', // Default department ID
    punchPwd: '',
    sex: '' as '' | '0' | '1',
    shelterId: '',
    email: '',
    phone: '',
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
      const filterParams: GetEmployeesParams = {
        ...(filters.enrollId && { enrollId: filters.enrollId }),
        ...(filters.staffNumber && filters.staffNumber.trim() !== '' && { staffNumber: filters.staffNumber }),
        ...(filters.name && filters.name.trim() !== '' && { name: filters.name }),
        ...(filters.mobile && filters.mobile.trim() !== '' && { mobile: filters.mobile }),
        ...(filters.departmentIds && filters.departmentIds.length > 0 && { departmentIds: filters.departmentIds }),
        ...(filters.customerId && { customerId: filters.customerId }),
        pageNum: filters.pageNum || 1,
        limit: filters.limit || 50,
      };

      const response = await getAllClients(filterParams);
      if (response.error) {
        setError(response.error);
      } else if (response.data) {
        const transformedClients = response.data.map((client: ApiClient) => ({
          _id: client._id || '',
          firstName: client.firstName,
          lastName: client.lastName,
          phone: client.phone,
          email: client.email,
          caresId: client.caresId,
          language: client.language,
          country: client.country,
          bedNumber: client.bedNumber,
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

  const filteredClients = clients.filter(
    (client) =>
      `${client.firstName} ${client.lastName}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
      client.phone.includes(searchQuery) ||
      client.bedNumber?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      client.caresId?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleOpenModal = (client?: Client) => {
    if (client) {
      setEditingClient(client);
      // Combine firstName and lastName into name
      const fullName = `${client.firstName} ${client.lastName}`.trim();
      // Use shelterId directly from client data, or find from customerId if not available
      let shelterId = client.shelterId || '';
      if (!shelterId && client.customerId) {
        const matchingShelter = shelters.find(s => s.customerId === client.customerId);
        shelterId = matchingShelter?._id || '';
      }
      // For shelter users, auto-select their shelter
      if (user?.role === 'shelter' && !shelterId) {
        const userShelter = shelters.find(s => s.name === user.name);
        shelterId = userShelter?._id || '';
      }
      // Format phone number for display
      const phoneValue = client.phone || client.mobile || '';
      const formattedPhone = phoneValue ? formatPhoneNumber(phoneValue) : '';
      setFormData({
        enrollId: client.enrollId || '',
        staffNumber: client.staffNumber || client.caresId || '',
        name: fullName || client.name || '',
        departmentId: client.departmentId?.toString() || '28581', // Use client's departmentId or default
        punchPwd: client.punchPwd || '',
        sex: client.sex?.toString() === '0' || client.sex?.toString() === '1' ? (client.sex.toString() as '0' | '1') : '',
        shelterId: shelterId,
        email: client.email || '',
        phone: formattedPhone,
      });
    } else {
      setEditingClient(null);
      // For shelter users, auto-select their shelter
      let shelterId = '';
      if (user?.role === 'shelter') {
        const userShelter = shelters.find(s => s.name === user.name);
        shelterId = userShelter?._id || '';
      }
      setFormData({
        enrollId: '',
        staffNumber: '',
        name: '',
        departmentId: '28581', // Default department ID
        punchPwd: '',
        sex: '',
        shelterId: shelterId,
        email: '',
        phone: '',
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
      _id: Date.now().toString(),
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
            ? { ...c, passes: c.passes?.filter((p) => p._id !== passId) || [] }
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
    // For shelter users, auto-select their shelter
    let shelterId = '';
    if (user?.role === 'shelter') {
      const userShelter = shelters.find(s => s.name === user.name);
      shelterId = userShelter?._id || '';
    }
    setFormData({
      enrollId: '',
      staffNumber: '',
      name: '',
      departmentId: '28581', // Default department ID
      punchPwd: '',
      sex: '',
      shelterId: shelterId,
      email: '',
      phone: '',
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      // Validate required fields
      if (!formData.enrollId || !formData.staffNumber || !formData.name || !formData.departmentId || !formData.email || !formData.phone) {
        setError('Please fill in all required fields: Enroll ID, Staff Number, Name, Department, Email, and Phone');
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

      // Validate punch password (if provided, must be numbers only and max 6 digits)
      if (formData.punchPwd) {
        const punchPwdDigits = formData.punchPwd.replace(/\D/g, '');
        if (punchPwdDigits.length !== formData.punchPwd.length) {
          setError('Punch Password must contain only numbers');
          setIsSubmitting(false);
          return;
        }
        if (punchPwdDigits.length > 6) {
          setError('Punch Password cannot be more than 6 digits');
          setIsSubmitting(false);
          return;
        }
      }

      // If editing, use update API
      if (editingClient) {
        const updateData: UpdateUserRequest = {
          enrollId: parseInt(formData.enrollId),
          name: formData.name,
          staffNumber: formData.staffNumber,
          departmentId: parseInt(formData.departmentId),
          ...(formData.punchPwd && { punchPwd: formData.punchPwd }),
          ...(formData.sex && { gender: parseInt(formData.sex) as 0 | 1 }),
          ...(formData.shelterId && { shelterId: formData.shelterId }),
          email: formData.email,
          phone: removePhoneFormatting(formData.phone.trim()),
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
        enrollId: parseInt(formData.enrollId),
        staffNumber: formData.staffNumber,
        name: formData.name,
        departmentId: parseInt(formData.departmentId),
        ...(formData.punchPwd && { punchPwd: formData.punchPwd }),
        ...(formData.sex && { sex: parseInt(formData.sex) as 0 | 1 }),
        ...(formData.shelterId && { shelterId: formData.shelterId }),
        email: formData.email,
        phone: removePhoneFormatting(formData.phone.trim()),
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

      {/* Filters Section - Commented Out */}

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
            <button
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
            </button>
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
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    S.No.
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Client ID
                  </th>

                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Mobile
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Email
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Shelter
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Sign-in/Sign-out
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {filteredClients.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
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

                      <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                        {client.firstName} {client.lastName}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {client.phone || client.mobile ? formatPhoneNumber(client.phone || client.mobile || '') : '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {client.email || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {client.shelterName || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getStatusColor(
                            client.status
                          )}`}
                        >
                          {client.status}

                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleOpenModal(client)}
                            disabled={!client.enrollId}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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
                            Update
                          </button>
                          <button
                            onClick={() => handleDeleteClick(client)}
                            disabled={!client.enrollId}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-sm font-medium text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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
                            Delete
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

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Client name"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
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
              Gender
            </label>
            <select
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
              Punch Password
            </label>
            <input
              type="text"
              value={formData.punchPwd}
              onChange={(e) => {
                // Only allow numbers and limit to 6 digits
                const value = e.target.value.replace(/\D/g, '').slice(0, 6);
                setFormData({ ...formData, punchPwd: value });
              }}
              placeholder="Card-punch password (max 6 digits, numbers only)"
              maxLength={6}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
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

          {user?.role === 'shelter' && formData.shelterId && (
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
                      key={pass._id}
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
                        onClick={() => handleDeletePass(selectedClientForPass._id, pass._id)}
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
