'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

/** Survives React Strict Mode remounts — prevents duplicate /users list calls */
const clientsListFetchState = {
  inflightKey: null as string | null,
  inflightPromise: null as Promise<void> | null,
};
import { SortableHeader, SortOrder } from '@/components/SortableHeader';
import toast from 'react-hot-toast';
import Link from 'next/link';
import Modal from '@/components/Modal';
import ConfirmationModal from '@/components/ConfirmationModal';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { formatFullDateTimeInTimezone, formatFilenameTimestamp, getTodayISOInTimezone, formatDateInTimezone, formatTimeInTimezone, formatDateTimeInTimezone } from '@/lib/utils/timezone';
import { getPermissions } from '@/lib/permissions';
import { getShelterProfile } from '@/lib/api/profile';
import { Upload, Plus, Search, X, RefreshCw, FileDown, Loader2, ClipboardList, Ticket, Pencil, Trash2, Download, FileText, Check, UserX } from 'lucide-react';
import {
  getAllClients,
  addEmployee,
  updateUser,
  removeEmployee,
  uploadClientExcel,
  syncUsers,
  sendClientPhoneOtp,
  validateAddClient,
  inactivateClient,
  type ExtendedClient as ApiClient,
  type GetEmployeesParams,
  type AddEmployeeRequest,
  type UpdateUserRequest,
} from '@/lib/api/clients';
import OTPVerifyScreen from '@/components/OTPVerifyScreen';
import { createPass, getPassesByClient, type PassRecord } from '@/lib/api/passes';
import { getDepartments, syncDepartments } from '@/lib/api/departments';
import { getShelters, getShelterById, getCurrentShelter, type Shelter as ShelterApi } from '@/lib/api/shelters';
import { formatPhoneNumber, removePhoneFormatting } from '@/lib/utils/phone';
import { filterNumbersFromName } from '@/lib/utils/nameValidation';
import SearchablePhoneDropdown from '@/components/SearchablePhoneDropdown';
import { setupPDFHeader, addPDFFooter } from '@/lib/utils/pdfHelpers';
import Pagination from '@/components/Pagination';
import { getMe } from '@/lib/api/employees';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import moment from 'moment';
import CompanyDropdown from '@/components/CompanyDropdown';
import { type Company } from '@/lib/api/companies';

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
  countryCode?: string;
  mobile?: string;
  email?: string;
  isEmailVerified?: boolean;
  isActive?: boolean;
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

const COUNTRY_CODES = [
  { code: '+1', flag: '🇺🇸', name: 'United States' },
  { code: '+1', flag: '🇨🇦', name: 'Canada' },
  { code: '+91', flag: '🇮🇳', name: 'India' },
  { code: '+44', flag: '🇬🇧', name: 'United Kingdom' },
  { code: '+61', flag: '🇦🇺', name: 'Australia' },
  { code: '+971', flag: '🇦🇪', name: 'United Arab Emirates' },
  { code: '+55', flag: '🇧🇷', name: 'Brazil' },
  { code: '+86', flag: '🇨🇳', name: 'China' },
  { code: '+33', flag: '🇫🇷', name: 'France' },
  { code: '+49', flag: '🇩🇪', name: 'Germany' },
  { code: '+39', flag: '🇮🇹', name: 'Italy' },
  { code: '+81', flag: '🇯🇵', name: 'Japan' },
  { code: '+52', flag: '🇲🇽', name: 'Mexico' },
  { code: '+7', flag: '🇷🇺', name: 'Russia' },
  { code: '+27', flag: '🇿🇦', name: 'South Africa' },
  { code: '+34', flag: '🇪🇸', name: 'Spain' },
  { code: '+41', flag: '🇨🇭', name: 'Switzerland' },
  { code: '+90', flag: '🇹🇷', name: 'Turkey' },
  { code: '+54', flag: '🇦🇷', name: 'Argentina' },
  { code: '+43', flag: '🇦🇹', name: 'Austria' },
  { code: '+32', flag: '🇧🇪', name: 'Belgium' },
  { code: '+56', flag: '🇨🇱', name: 'Chile' },
  { code: '+57', flag: '🇨🇴', name: 'Colombia' },
  { code: '+385', flag: '🇭🇷', name: 'Croatia' },
  { code: '+420', flag: '🇨🇿', name: 'Czech Republic' },
  { code: '+45', flag: '🇩🇰', name: 'Denmark' },
  { code: '+20', flag: '🇪🇬', name: 'Egypt' },
  { code: '+358', flag: '🇫🇮', name: 'Finland' },
  { code: '+30', flag: '🇬🇷', name: 'Greece' },
  { code: '+852', flag: '🇭🇰', name: 'Hong Kong' },
  { code: '+36', flag: '🇭🇺', name: 'Hungary' },
  { code: '+62', flag: '🇮🇩', name: 'Indonesia' },
  { code: '+353', flag: '🇮🇪', name: 'Ireland' },
  { code: '+972', flag: '🇮🇱', name: 'Israel' },
  { code: '+60', flag: '🇲🇾', name: 'Malaysia' },
  { code: '+31', flag: '🇳🇱', name: 'Netherlands' },
  { code: '+64', flag: '🇳🇿', name: 'New Zealand' },
  { code: '+47', flag: '🇳🇴', name: 'Norway' },
  { code: '+63', flag: '🇵🇭', name: 'Philippines' },
  { code: '+48', flag: '🇵🇱', name: 'Poland' },
  { code: '+351', flag: '🇵🇹', name: 'Portugal' },
  { code: '+65', flag: '🇸🇬', name: 'Singapore' },
  { code: '+82', flag: '🇰🇷', name: 'South Korea' },
  { code: '+46', flag: '🇸🇪', name: 'Sweden' },
  { code: '+66', flag: '🇹🇭', name: 'Thailand' },
  { code: '+380', flag: '🇺🇦', name: 'Ukraine' },
  { code: '+58', flag: '🇻🇪', name: 'Venezuela' },
  { code: '+84', flag: '🇻🇳', name: 'Vietnam' },
  { code: '+93', flag: '🇦🇫', name: 'Afghanistan' },
  { code: '+355', flag: '🇦🇱', name: 'Albania' },
  { code: '+213', flag: '🇩🇿', name: 'Algeria' },
  { code: '+376', flag: '🇦🇩', name: 'Andorra' },
  { code: '+244', flag: '🇦🇴', name: 'Angola' },
  { code: '+1-264', flag: '🇦🇮', name: 'Anguilla' },
  { code: '+1-268', flag: '🇦🇬', name: 'Antigua and Barbuda' },
  { code: '+374', flag: '🇦🇲', name: 'Armenia' },
  { code: '+297', flag: '🇦🇼', name: 'Aruba' },
  { code: '+994', flag: '🇦🇿', name: 'Azerbaijan' },
  { code: '+1-242', flag: '🇧🇸', name: 'Bahamas' },
  { code: '+973', flag: '🇧🇭', name: 'Bahrain' },
  { code: '+880', flag: '🇧🇩', name: 'Bangladesh' },
  { code: '+1-246', flag: '🇧🇧', name: 'Barbados' },
  { code: '+375', flag: '🇧🇾', name: 'Belarus' },
  { code: '+501', flag: '🇧🇿', name: 'Belize' },
  { code: '+229', flag: '🇧🇯', name: 'Benin' },
  { code: '+1-441', flag: '🇧🇲', name: 'Bermuda' },
  { code: '+975', flag: '🇧🇹', name: 'Bhutan' },
  { code: '+591', flag: '🇧🇴', name: 'Bolivia' },
  { code: '+387', flag: '🇧🇦', name: 'Bosnia and Herzegovina' },
  { code: '+267', flag: '🇧🇼', name: 'Botswana' },
  { code: '+1-284', flag: '🇻🇬', name: 'British Virgin Islands' },
  { code: '+673', flag: '🇧🇳', name: 'Brunei' },
  { code: '+359', flag: '🇧🇬', name: 'Bulgaria' },
  { code: '+226', flag: '🇧🇫', name: 'Burkina Faso' },
  { code: '+257', flag: '🇧🇮', name: 'Burundi' },
  { code: '+855', flag: '🇰🇭', name: 'Cambodia' },
  { code: '+237', flag: '🇨🇲', name: 'Cameroon' },
  { code: '+238', flag: '🇨🇻', name: 'Cape Verde' },
  { code: '+1-345', flag: '🇰🇾', name: 'Cayman Islands' },
  { code: '+236', flag: '🇨🇫', name: 'Central African Republic' },
  { code: '+235', flag: '🇹🇩', name: 'Chad' },
  { code: '+243', flag: '🇨🇩', name: 'DR Congo' },
  { code: '+242', flag: '🇨🇬', name: 'Republic of the Congo' },
  { code: '+506', flag: '🇨🇷', name: 'Costa Rica' },
  { code: '+225', flag: '🇨🇮', name: 'Ivory Coast' },
  { code: '+53', flag: '🇨🇺', name: 'Cuba' },
  { code: '+357', flag: '🇨🇾', name: 'Cyprus' },
  { code: '+253', flag: '🇩🇯', name: 'Djibouti' },
  { code: '+1-767', flag: '🇩🇲', name: 'Dominica' },
  { code: '+1-809', flag: '🇩🇴', name: 'Dominican Republic' },
  { code: '+593', flag: '🇪🇨', name: 'Ecuador' },
  { code: '+503', flag: '🇸🇻', name: 'El Salvador' },
  { code: '+240', flag: '🇬🇶', name: 'Equatorial Guinea' },
  { code: '+291', flag: '🇪🇷', name: 'Eritrea' },
  { code: '+372', flag: '🇪🇪', name: 'Estonia' },
  { code: '+251', flag: '🇪🇹', name: 'Ethiopia' },
  { code: '+679', flag: '🇫🇯', name: 'Fiji' },
  { code: '+594', flag: '🇬🇫', name: 'French Guiana' },
  { code: '+241', flag: '🇬🇦', name: 'Gabon' },
  { code: '+220', flag: '🇬🇲', name: 'Gambia' },
  { code: '+995', flag: '🇬🇪', name: 'Georgia' },
  { code: '+233', flag: '🇬🇭', name: 'Ghana' },
  { code: '+350', flag: '🇬🇮', name: 'Gibraltar' },
  { code: '+1-473', flag: '🇬🇩', name: 'Grenada' },
  { code: '+590', flag: '🇬🇵', name: 'Guadeloupe' },
  { code: '+502', flag: '🇬🇹', name: 'Guatemala' },
  { code: '+224', flag: '🇬🇳', name: 'Guinea' },
  { code: '+245', flag: '🇬🇼', name: 'Guinea-Bissau' },
  { code: '+592', flag: '🇬🇾', name: 'Guyana' },
  { code: '+509', flag: '🇭🇹', name: 'Haiti' },
  { code: '+504', flag: '🇭🇳', name: 'Honduras' },
  { code: '+354', flag: '🇮🇸', name: 'Iceland' },
  { code: '+964', flag: '🇮🇶', name: 'Iraq' },
  { code: '+98', flag: '🇮🇷', name: 'Iran' },
  { code: '+1-876', flag: '🇯🇲', name: 'Jamaica' },
  { code: '+962', flag: '🇯🇴', name: 'Jordan' },
  { code: '+7', flag: '🇰🇿', name: 'Kazakhstan' },
  { code: '+254', flag: '🇰🇪', name: 'Kenya' },
  { code: '+965', flag: '🇰🇼', name: 'Kuwait' },
  { code: '+996', flag: '🇰🇬', name: 'Kyrgyzstan' },
  { code: '+856', flag: '🇱🇦', name: 'Laos' },
  { code: '+371', flag: '🇱🇻', name: 'Latvia' },
  { code: '+961', flag: '🇱🇧', name: 'Lebanon' },
  { code: '+266', flag: '🇱🇸', name: 'Lesotho' },
  { code: '+231', flag: '🇱🇷', name: 'Liberia' },
  { code: '+218', flag: '🇱🇾', name: 'Libya' },
  { code: '+370', flag: '🇱🇹', name: 'Lithuania' },
  { code: '+352', flag: '🇱🇺', name: 'Luxembourg' },
  { code: '+853', flag: '🇲🇴', name: 'Macau' },
  { code: '+389', flag: '🇲🇰', name: 'North Macedonia' },
  { code: '+261', flag: '🇲🇬', name: 'Madagascar' },
  { code: '+265', flag: '🇲🇼', name: 'Malawi' },
  { code: '+960', flag: '🇲🇻', name: 'Maldives' },
  { code: '+223', flag: '🇲🇱', name: 'Mali' },
  { code: '+356', flag: '🇲🇹', name: 'Malta' },
  { code: '+596', flag: '🇲🇶', name: 'Martinique' },
  { code: '+222', flag: '🇲🇷', name: 'Mauritania' },
  { code: '+230', flag: '🇲🇺', name: 'Mauritius' },
  { code: '+373', flag: '🇲🇩', name: 'Moldova' },
  { code: '+377', flag: '🇲🇨', name: 'Monaco' },
  { code: '+976', flag: '🇲🇳', name: 'Mongolia' },
  { code: '+382', flag: '🇲🇪', name: 'Montenegro' },
  { code: '+1-664', flag: '🇲🇸', name: 'Montserrat' },
  { code: '+212', flag: '🇲🇦', name: 'Morocco' },
  { code: '+258', flag: '🇲🇿', name: 'Mozambique' },
  { code: '+95', flag: '🇲🇲', name: 'Myanmar' },
  { code: '+264', flag: '🇳🇦', name: 'Namibia' },
  { code: '+977', flag: '🇳🇵', name: 'Nepal' },
  { code: '+505', flag: '🇳🇮', name: 'Nicaragua' },
  { code: '+227', flag: '🇳🇪', name: 'Niger' },
  { code: '+234', flag: '🇳🇬', name: 'Nigeria' },
  { code: '+968', flag: '🇴🇲', name: 'Oman' },
  { code: '+92', flag: '🇵🇰', name: 'Pakistan' },
  { code: '+970', flag: '🇵🇸', name: 'Palestine' },
  { code: '+507', flag: '🇵🇦', name: 'Panama' },
  { code: '+675', flag: '🇵🇬', name: 'Papua New Guinea' },
  { code: '+595', flag: '🇵🇾', name: 'Paraguay' },
  { code: '+51', flag: '🇵🇪', name: 'Peru' },
  { code: '+974', flag: '🇶🇦', name: 'Qatar' },
  { code: '+262', flag: '🇷🇪', name: 'Reunion' },
  { code: '+40', flag: '🇷🇴', name: 'Romania' },
  { code: '+250', flag: '🇷🇼', name: 'Rwanda' },
  { code: '+1-869', flag: '🇰🇳', name: 'Saint Kitts and Nevis' },
  { code: '+1-758', flag: '🇱🇨', name: 'Saint Lucia' },
  { code: '+1-784', flag: '🇻🇨', name: 'Saint Vincent' },
  { code: '+685', flag: '🇼🇸', name: 'Samoa' },
  { code: '+378', flag: '🇸🇲', name: 'San Marino' },
  { code: '+966', flag: '🇸🇦', name: 'Saudi Arabia' },
  { code: '+221', flag: '🇸🇳', name: 'Senegal' },
  { code: '+381', flag: '🇷🇸', name: 'Serbia' },
  { code: '+248', flag: '🇸🇨', name: 'Seychelles' },
  { code: '+232', flag: '🇸🇱', name: 'Sierra Leone' },
  { code: '+421', flag: '🇸🇰', name: 'Slovakia' },
  { code: '+386', flag: '🇸🇮', name: 'Slovenia' },
  { code: '+252', flag: '🇸🇴', name: 'Somalia' },
  { code: '+94', flag: '🇱🇰', name: 'Sri Lanka' },
  { code: '+249', flag: '🇸🇩', name: 'Sudan' },
  { code: '+597', flag: '🇸🇷', name: 'Suriname' },
  { code: '+268', flag: '🇸🇿', name: 'Eswatini' },
  { code: '+963', flag: '🇸🇾', name: 'Syria' },
  { code: '+886', flag: '🇹🇼', name: 'Taiwan' },
  { code: '+992', flag: '🇹🇯', name: 'Tajikistan' },
  { code: '+255', flag: '🇹🇿', name: 'Tanzania' },
  { code: '+228', flag: '🇹🇬', name: 'Togo' },
  { code: '+1-868', flag: '🇹🇹', name: 'Trinidad and Tobago' },
  { code: '+216', flag: '🇹🇳', name: 'Tunisia' },
  { code: '+993', flag: '🇹🇲', name: 'Turkmenistan' },
  { code: '+1-649', flag: '🇹🇨', name: 'Turks and Caicos' },
  { code: '+256', flag: '🇺🇬', name: 'Uganda' },
  { code: '+598', flag: '🇺🇾', name: 'Uruguay' },
  { code: '+998', flag: '🇺🇿', name: 'Uzbekistan' },
  { code: '+967', flag: '🇾🇪', name: 'Yemen' },
  { code: '+260', flag: '🇿🇲', name: 'Zambia' },
  { code: '+263', flag: '🇿🇼', name: 'Zimbabwe' },
];

const parsePhone = (fullPhone: string) => {
  const clean = fullPhone.trim();
  if (clean.startsWith('+')) {
    // Check if it starts with +1, +91, +44, etc.
    const commonCodes = ['+1', '+91', '+44', '+61', '+971'];
    for (const code of commonCodes) {
      if (clean.startsWith(code)) {
        return {
          code,
          number: clean.slice(code.length).replace(/\D/g, '')
        };
      }
    }
    const match = clean.match(/^\+(\d{1,3})/);
    if (match) {
      return {
        code: `+${match[1]}`,
        number: clean.slice(match[0].length).replace(/\D/g, '')
      };
    }
  }
  return {
    code: '+1',
    number: clean.replace(/\D/g, '')
  };
};

const formatClientPhone = (phone: string, countryCode?: string) => {
  if (!phone) return '';
  if (countryCode) {
    return `${countryCode} ${formatPhoneNumber(phone)}`;
  }
  return formatPhoneNumber(phone);
};

export default function ClientsPage() {
  const { user } = useAuth();
  const timezone = useTimezone();
  const permissions = getPermissions(user);
  const [clients, setClients] = useState<Client[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const validateField = (name: string, value: string): string => {
    switch (name) {
      case 'enrollIdManual':
        if (!value) return 'Enroll ID is required';
        if (value.length < 3) return 'Must be exactly 3 digits';
        return '';
      case 'enrollId':
        if (!value) return 'Enroll ID is required';
        return '';
      case 'staffNumber':
        if (!value.trim()) return 'Client Number is required';
        return '';
      case 'caresId':
        if (value && value.length !== 7) return 'CARES ID must be exactly 7 digits';
        return '';
      case 'firstName':
        if (!value.trim()) return 'First Name is required';
        return '';
      case 'lastName':
        if (!value.trim()) return 'Last Name is required';
        return '';
      case 'sex':
        if (!value) return 'Gender is required';
        return '';
      case 'email':
        if (!value.trim()) return 'Email is required';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid email address';
        return '';
      case 'phone': {
        const digits = value.replace(/\D/g, '');
        if (!digits) return 'Phone is required';
        if (digits.length !== 10) return `Must be 10 digits (${digits.length} entered)`;
        return '';
      }
      case 'departmentId':
        if (!value) return 'Department is required';
        return '';
      case 'punchPwd':
        if (!value) return 'Punch Password is required';
        if (value.length < 4) return 'Must be at least 4 digits';
        if (value.length > 6) return 'Must be at most 6 digits';
        return '';
      default:
        return '';
    }
  };

  const setFieldError = (name: string, value: string) => {
    const msg = validateField(name, value);
    setFieldErrors(prev => ({ ...prev, [name]: msg }));
  };

  const clearFieldErrors = () => setFieldErrors({});
  const [shelterHasCredentials, setShelterHasCredentials] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearchQuery, setMobileSearchQuery] = useState('');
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
  const [activeTab, setActiveTab] = useState<'active' | 'inactive'>('active');
  const clientsInitRef = useRef(false);
  const deptSyncStartedRef = useRef(false);
  const lastFetchedClientsKeyRef = useRef<string | null>(null);
  const [selectedShelterId, setSelectedShelterId] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      const stored = localStorage.getItem('user');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.role === 'company' && parsed.shelterId) {
          return parsed.shelterId;
        }
      }
    } catch { /* ignore */ }
    return '';
  });
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [modalCompanyId, setModalCompanyId] = useState<string>('');
  const [selectedShelterDetails, setSelectedShelterDetails] = useState<ShelterApi | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [clientToDelete, setClientToDelete] = useState<Client | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isInactivateModalOpen, setIsInactivateModalOpen] = useState(false);
  const [clientToInactivate, setClientToInactivate] = useState<Client | null>(null);
  const [isInactivating, setIsInactivating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [editPhoneBaseline, setEditPhoneBaseline] = useState<{ phone: string; countryCode: string } | null>(null);
  const [editEmailBaseline, setEditEmailBaseline] = useState<string | null>(null);
  const [showPhoneOtpModal, setShowPhoneOtpModal] = useState(false);
  const [otpError, setOtpError] = useState('');
  const [otpSuccess, setOtpSuccess] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [isPassModalOpen, setIsPassModalOpen] = useState(false);
  const [selectedClientForPass, setSelectedClientForPass] = useState<Client | null>(null);
  const [passList, setPassList] = useState<PassRecord[]>([]);
  const [passListLoading, setPassListLoading] = useState(false);
  const [passListFilter, setPassListFilter] = useState<'all' | 'active' | 'expired'>('all');
  const [isPassSubmitting, setIsPassSubmitting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  // Enroll ID lookup state: null = not checked, 'checking' = loading, 'available' = not found (OK to use), 'taken' = already exists
  const today = getTodayISOInTimezone(timezone);
  const [passFormData, setPassFormData] = useState({
    startDate: today,
    startTime: '09:00',
    endDate: today,
    endTime: '10:00',
  });
  const [departments, setDepartments] = useState<Array<{ id: number; name: string }>>([]);
  const [shelters, setShelters] = useState<ShelterApi[]>([]);
  const [formData, setFormData] = useState({
    enrollId: '',
    enrollIdManual: '', // Manual 3 digits part (for shelter users and facilities with codes)
    staffNumber: '',
    firstName: '',
    lastName: '',
    name: '', // Will be concatenated from firstName + lastName
    departmentId: '', // Will be selected by user
    punchPwd: '',
    sex: '' as '' | '0' | '1',
    shelterId: '',
    email: '',
    phoneCode: '+1',
    phone: '',
    caresId: '',
  });

  // Available machines for assignment
  const availableMachines = [
    { id: 'MACH-001', name: 'MACH-001 (192.168.1.100)' },
    { id: 'MACH-002', name: 'MACH-002 (192.168.1.101)' },
    { id: 'MACH-003', name: 'MACH-003 (192.168.1.102)' },
  ];

  // Check if shelter has token and customerId configured
  useEffect(() => {
    if (user?.role === 'shelter') {
      getShelterProfile()
        .then((profile) => setShelterHasCredentials(!!(profile.token && profile.customerId)))
        .catch(() => setShelterHasCredentials(false));
    }
  }, [user?.role]);

  const fetchDepartments = async (shelterId?: string) => {
    try {
      // If we have a matching shelter with a customerId, call API with customerId
      const matched = shelterId ? shelters.find((s) => s._id === shelterId) : undefined;
      let response;
      if (matched && matched.customerId) {
        // customerId from API may be string; convert to number when possible
        const cid = typeof matched.customerId === 'string' ? parseInt(matched.customerId, 10) : matched.customerId;
        response = await getDepartments({ customerId: Number(cid) });
      } else {
        response = await getDepartments({ shelterId });
      }
      console.log('Departments API response:', response);
      if (response.error) {
        console.error('getDepartments error:', response.error);
        setDepartments([]);
        return;
      }
      console.log('Departments API response.data:', response.data);
      if (response.data && response.data.data) {
        const rawData = response.data.data as any;
        console.log('Raw departments response data:', rawData);
        console.log('Is rawData an object?', typeof rawData === 'object');
        console.log('Does it have departments array?', Array.isArray((rawData as any)?.departments));

        const depts = (typeof rawData === 'object' && Array.isArray((rawData as any).departments))
          ? (rawData as any).departments
          : Array.isArray(rawData)
            ? rawData
            : [];

        console.log('Extracted departments (raw):', depts);
        console.log('Extracted departments count:', depts.length);

        // Filter to show only sub-departments (those WITH a parentId)
        // This excludes the root/parent department
        const subDepartments = depts
          .filter((dept: any) => dept.parentId && dept.departmentId != null)
          .map((dept: any) => ({
            id: dept.departmentId ?? dept.id,
            name: dept.name,
          }));

        console.log('Departments after filtering:', subDepartments);
        setDepartments(subDepartments);
      } else {
        console.log('No departments data in response');
        setDepartments([]);
      }
    } catch (err) {
      console.error('Failed to fetch departments:', err);
      setDepartments([]);
    }
  };

  const fetchShelters = async () => {
    try {
      console.log('Fetching shelters...');
      const response = await getShelters({ noPagination: true });
      console.log('Shelters API response:', response);
      if (response.data && response.data.data) {
        const sheltersData: ShelterApi[] = Array.isArray(response.data.data) ? response.data.data as ShelterApi[] : [response.data.data as ShelterApi];
        console.log('Fetched shelters:', sheltersData);
        setShelters(sheltersData);
      }
    } catch (err) {
      console.error('Failed to fetch facilities:', err);
    }
  };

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

  const resolveShelterIdForFetch = useCallback(
    (overrideShelterId?: string) => {
      if (overrideShelterId !== undefined) return overrideShelterId;
      if (user?.role === 'company') return user.shelterId || selectedShelterId || undefined;
      return selectedShelterId || user?.shelterId || undefined;
    },
    [user?.role, user?.shelterId, selectedShelterId],
  );

  const fetchClients = async (overrides?: { shelterId?: string; search?: string; mobile?: string; page?: number; sortBy?: string; sortOrder?: string; isActive?: boolean }) => {
    const effectiveShelterId = resolveShelterIdForFetch(
      overrides && 'shelterId' in overrides ? overrides.shelterId : undefined,
    );
    const effectiveSearch = overrides && 'search' in overrides ? overrides.search : searchQuery;
    const effectiveMobile = overrides && 'mobile' in overrides ? overrides.mobile : mobileSearchQuery;
    const effectivePage = overrides?.page ?? filters.pageNum ?? 1;
    const effectiveIsActive = overrides && 'isActive' in overrides
      ? overrides.isActive
      : (activeTab === 'inactive' ? false : undefined);

    const filterParams: GetEmployeesParams & { shelterId?: string; sortBy?: string; sortOrder?: string; mobile?: string; isActive?: boolean } = {
      pageNum: effectivePage,
      limit: pageSize,
      ...(effectiveSearch && effectiveSearch.trim() !== '' && { search: effectiveSearch.trim() }),
      ...(effectiveMobile && effectiveMobile.trim() !== '' && { mobile: effectiveMobile.trim() }),
      ...(effectiveShelterId && { shelterId: effectiveShelterId }),
      sortBy: overrides?.sortBy ?? sortBy,
      sortOrder: overrides?.sortOrder ?? sortOrder,
      ...(effectiveIsActive === false && { isActive: false }),
    };

    const requestKey = JSON.stringify(filterParams);
    if (clientsListFetchState.inflightKey === requestKey && clientsListFetchState.inflightPromise) {
      return clientsListFetchState.inflightPromise;
    }

    const run = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await getAllClients(filterParams);
        if (response.error) {
          setError(response.error);
        } else if (response.data) {
          const transformedClients = response.data.map((client: ApiClient) => ({
            _id: (client as any).id || client._id || '',
            id: (client as any).id || client.enrollId || client._id,
            firstName: client.firstName,
            lastName: client.lastName,
            phone: client.phone,
            countryCode: client.countryCode,
            email: client.email,
            isEmailVerified: client.isEmailVerified === true,
            caresId: client.caresId || client.icCard || '',
            language: client.language,
            country: client.country,
            bedNumber: client.bedNumber,
            bed: client.bed || (client.bedNumber ? { bedNumber: client.bedNumber } : undefined),
            machineId: client.assignMachine || client.machineId,
            checkInDate: client.checkInDate || getTodayISOInTimezone(timezone),
            status: normalizeStatus(client.status),
            passes: [],
            enrollId: client.enrollId,
            staffNumber: client.staffNumber,
            idNumber: client.idNumber,
            icCard: client.icCard,
            punchPwd: client.punchPwd,
            departmentId: client.departmentId,
            staffTypeId: client.staffTypeId,
            staffType: client.staffType,
            staffStatus: client.staffStatus,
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
            isActive: client.isActive !== false,
          }));
          setClients(transformedClients);
          if (response.pagination) {
            setPagination(response.pagination);
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to fetch clients');
      } finally {
        setIsLoading(false);
      }
    };

    clientsListFetchState.inflightKey = requestKey;
    clientsListFetchState.inflightPromise = run();
    try {
      await clientsListFetchState.inflightPromise;
    } finally {
      if (clientsListFetchState.inflightKey === requestKey) {
        clientsListFetchState.inflightKey = null;
        clientsListFetchState.inflightPromise = null;
      }
    }
  };

  const normalizeStatus = (status: string): 'checked in' | 'checked out' | 'awol' => {
    const normalized = status.toLowerCase();
    if (normalized === 'checked in' || normalized === 'checkedin') return 'checked in';
    if (normalized === 'checked out' || normalized === 'checkedout') return 'checked out';
    if (normalized === 'awol') return 'awol';
    return 'checked in';
  };

  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<SortOrder>('DESC');

  const getClientsScopeKey = () => {
    const shelterPart =
      user?.role === 'company'
        ? user.shelterId || selectedShelterId || '__all__'
        : selectedShelterId || user?.shelterId || '';
    return `${user?.email}|${user?.role}|${shelterPart}|${activeTab}|${filters.pageNum ?? 1}|${pageSize}|${sortBy}|${sortOrder}`;
  };

  /** Admin: page facility dropdown; company: header facility dropdown */
  const getReportFacilityId = () => {
    if (user?.role === 'company') return user?.shelterId || '';
    if (user?.role === 'admin') return selectedShelterId || '';
    return selectedShelterId || user?.shelterId || '';
  };

  const hasReportFacility = !!getReportFacilityId();
  const reportRequiresFacility = user?.role === 'admin' || user?.role === 'company';

  // Company header dropdown: keep page state aligned with auth facility
  useEffect(() => {
    if (user?.role !== 'company') return;
    setSelectedShelterId(user?.shelterId || '');
  }, [user?.shelterId, user?.role]);

  // Shelters + departments once per session (not client list)
  useEffect(() => {
    if (!user?.email) return;
    if (clientsInitRef.current) return;
    clientsInitRef.current = true;

    (async () => {
      if (user.role === 'shelter' && !deptSyncStartedRef.current) {
        deptSyncStartedRef.current = true;
        try {
          await syncDepartments();
        } catch (err) {
          console.error('Failed to sync departments:', err);
        }
      }
      await fetchShelters();
      await fetchDepartments(user.shelterId || selectedShelterId || undefined);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.email]);

  // Single client fetch when list scope changes (pagination uses fetchClients directly)
  useEffect(() => {
    if (!user?.email) return;

    const scopeKey = getClientsScopeKey();
    if (lastFetchedClientsKeyRef.current === scopeKey) return;

    const prevShelter = lastFetchedClientsKeyRef.current?.split('|')[2];
    const nextShelter = scopeKey.split('|')[2];
    const shelterChanged = prevShelter != null && prevShelter !== nextShelter;
    lastFetchedClientsKeyRef.current = scopeKey;

    if (shelterChanged) {
      setFilters((prev) => ({ ...prev, pageNum: 1 }));
    }

    void fetchClients({
      page: shelterChanged ? 1 : (filters.pageNum ?? 1),
      sortBy,
      sortOrder,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.email, user?.role, user?.shelterId, selectedShelterId, pageSize, sortBy, sortOrder, activeTab]);

  const handleSort = (field: string, order: SortOrder) => {
    setSortBy(field);
    setSortOrder(order);
    fetchClients({ shelterId: selectedShelterId, search: searchQuery, mobile: mobileSearchQuery, sortBy: field, sortOrder: order });
  };

  const handleSearch = () => {
    setFilters((prev) => ({ ...prev, pageNum: 1 }));
    fetchClients({ shelterId: selectedShelterId, search: searchQuery, mobile: mobileSearchQuery, sortBy, sortOrder });
  };

  const handleResetSearch = () => {
    setSearchQuery('');
    setMobileSearchQuery('');
    setSelectedShelterId('');
    setSelectedCompany(null);
    setFilters({ pageNum: 1, limit: 10, shelterId: undefined });
    fetchClients({ shelterId: '', search: '', mobile: '', page: 1 });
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

  // Sorting is now server-side via sortBy/sortOrder params
  const filteredClients = clients;
  const selectedFacility = shelters.find((s) => s._id === formData.shelterId);
  const facilityCode =
    selectedFacility?.code?.toString() ||
    ((user?.role === 'shelter' || user?.role === 'staff') ? user?.shelterCode?.toString() : '');

  const stripFacilityPrefix = (value: string, code?: string) => {
    const prefix = code || '';
    if (!prefix) return value;
    return value.startsWith(prefix) ? value.slice(prefix.length) : value;
  };

  const displayedStaffNumber = facilityCode && !formData.enrollId
    ? stripFacilityPrefix(formData.staffNumber, facilityCode)
    : formData.staffNumber;

  const normalizeStaffNumber = (value: string, code?: string) => {
    const digits = value.replace(/\D/g, '');
    const prefix = code || '';
    if (!prefix) return digits;
    if (digits.startsWith(prefix)) return digits;
    return prefix + digits;
  };

  const handleOpenModal = (client?: Client) => {
    if (!client && user?.role === 'shelter' && !shelterHasCredentials) {
      toast.error('Please connect admin to add token and customer ID for this page to work');
      return;
    }
    if (client) {
      setEditingClient(client);
      const matchingShelter = client.shelterId ? shelters.find(s => s._id === client.shelterId) : undefined;
      setModalCompanyId(matchingShelter?.organisationId || '');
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
        shelterId = user?.shelterId || '';
      }
      // Format phone number for display
      const phoneValue = client.phone || client.mobile || '';
      const parsedPhone = client.countryCode
        ? { code: client.countryCode, number: phoneValue.replace(/\D/g, '') }
        : parsePhone(phoneValue);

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
        departmentId: client.departmentId?.toString() || '',
        punchPwd: client.punchPwd || '',
        sex: sexValue, // Set gender field by default
        shelterId: shelterId,
        email: client.email || '',
        phoneCode: parsedPhone.code,
        phone: parsedPhone.number,
        caresId: client.caresId ?? '', // Use nullish coalescing to ensure it's always a string
      });
      setEditPhoneBaseline({
        phone: parsedPhone.number.replace(/\D/g, ''),
        countryCode: parsedPhone.code,
      });
      setEditEmailBaseline((client.email || '').trim().toLowerCase());
      // Fetch departments for this shelter so department dropdown is populated
      if (shelterId) fetchDepartments(shelterId);
    } else {
      setEditingClient(null);
      setEditPhoneBaseline(null);
      setEditEmailBaseline(null);
      setModalCompanyId(selectedCompany?.id || '');
      // For shelter/staff users, auto-select their shelter; company users keep the selected facility if there is one
      let shelterId = '';
      let staffNumber = '';
      if (user?.role === 'shelter' || user?.role === 'staff') {
        shelterId = user?.shelterId || '';
      } else if (user?.role === 'company' && selectedShelterId) {
        shelterId = selectedShelterId;
        staffNumber = shelters.find((s) => s._id === selectedShelterId)?.code?.toString() || '';
      }
      setFormData({
        enrollId: '',
        enrollIdManual: '',
        staffNumber,
        firstName: '',
        lastName: '',
        name: '',
        departmentId: '', // Will be selected by user
        punchPwd: '',
        sex: '',
        shelterId: shelterId,
        email: '',
        phoneCode: '+1',
        phone: '',
        caresId: '',
      });
      // Fetch departments for this shelter so department dropdown is populated
      if (shelterId) fetchDepartments(shelterId);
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
    const t = getTodayISOInTimezone(timezone);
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
    const t = getTodayISOInTimezone(timezone);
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

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingClient(null);
    setEditPhoneBaseline(null);
    setEditEmailBaseline(null);
    setShowPhoneOtpModal(false);
    setOtpError('');
    setOtpSuccess('');
    setModalCompanyId('');
    // For shelter/staff users, auto-select their shelter; company users keep the selected facility if there is one
    let shelterId = '';
    let staffNumber = '';
    if (user?.role === 'shelter' || user?.role === 'staff') {
      shelterId = user?.shelterId || '';
    } else if (user?.role === 'company' && selectedShelterId) {
      shelterId = selectedShelterId;
      staffNumber = shelters.find((s) => s._id === selectedShelterId)?.code?.toString() || '';
    }
    setFormData({
      enrollId: '',
      enrollIdManual: '',
      staffNumber,
      firstName: '',
      lastName: '',
      name: '',
      departmentId: '', // Will be selected by user
      punchPwd: '',
      sex: '',
      shelterId: shelterId,
      email: '',
      phoneCode: '+1',
      phone: '',
      caresId: '',
    });
    clearFieldErrors();
    setError(null);
  };

  const isPhoneChangedForEdit = (phoneDigits: string) => {
    if (!editingClient || !editPhoneBaseline) return false;
    return (
      phoneDigits !== editPhoneBaseline.phone.replace(/\D/g, '') ||
      formData.phoneCode !== editPhoneBaseline.countryCode
    );
  };

  const buildAddClientPayload = (phoneOtp?: string): AddEmployeeRequest => {
    const fullName = `${formData.firstName} ${formData.lastName}`.trim();
    const phoneDigits = formData.phone.replace(/\D/g, '');
    const genderValue = formData.sex === '0' ? 'male' : formData.sex === '1' ? 'female' : undefined;
    return {
      name: fullName,
      departmentId: parseInt(formData.departmentId),
      punchPwd: formData.punchPwd,
      gender: genderValue,
      ...(formData.shelterId && { shelterId: formData.shelterId }),
      email: formData.email,
      phone: phoneDigits,
      countryCode: formData.phoneCode,
      caresId: formData.caresId?.trim() || '',
      ...(phoneOtp && { phoneOtp }),
    };
  };

  const performClientSave = async (phoneOtp?: string) => {
    const fullName = `${formData.firstName} ${formData.lastName}`.trim();
    const finalEnrollId = formData.enrollId;

    const phoneDigits = formData.phone.replace(/\D/g, '');
    const genderValue = formData.sex === '0' ? 'male' : formData.sex === '1' ? 'female' : undefined;
    const emailChanged =
      editingClient &&
      editEmailBaseline !== null &&
      formData.email.trim().toLowerCase() !== editEmailBaseline;

    if (editingClient) {
      const updateData: UpdateUserRequest = {
        enrollId: parseInt(finalEnrollId),
        name: fullName,
        staffNumber: formData.staffNumber,
        departmentId: parseInt(formData.departmentId),
        punchPwd: formData.punchPwd,
        gender: genderValue,
        ...(formData.shelterId && { shelterId: formData.shelterId }),
        email: formData.email,
        phone: phoneDigits,
        countryCode: formData.phoneCode,
        caresId: formData.caresId?.trim() || '',
        ...(phoneOtp && { phoneOtp }),
      };

      const response = await updateUser(updateData);
      if (response.error) {
        toast.error(response.error);
        setError(response.error);
        if (showPhoneOtpModal) setOtpError(response.error);
        return false;
      }

      toast.success('Client updated successfully!');
      if (emailChanged && formData.email.trim()) {
        toast.success('A verification email was sent to the new address.');
      }
      handleCloseModal();
      await fetchClients();
      return true;
    }

    const employeeData = buildAddClientPayload(phoneOtp);

    const response = await addEmployee(employeeData);
    if (response.error) {
      toast.error(response.error);
      setError(response.error);
      if (showPhoneOtpModal) setOtpError(response.error);
      return false;
    }

    const assignedEnrollId = response.data?.localUser?.enrollId ?? response.data?.localUser?.staffUserId;
    const assignedStaffNumber = response.data?.localUser?.staffNumber;
    if (assignedEnrollId != null && assignedStaffNumber) {
      toast.success(`Client added — Enroll ID ${assignedEnrollId}, Client Number ${assignedStaffNumber}`);
    } else {
      toast.success('Client added successfully!');
    }
    if (formData.email.trim()) {
      toast.success('A verification email was sent to the client.');
    }
    handleCloseModal();
    await fetchClients();
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    setOtpError('');
    setOtpSuccess('');

    try {
      const fieldsToValidate: Record<string, string> = {
        firstName: formData.firstName,
        lastName: formData.lastName,
        sex: String(formData.sex),
        email: formData.email,
        phone: formData.phone,
        departmentId: String(formData.departmentId),
        punchPwd: formData.punchPwd,
        caresId: formData.caresId || '',
      };
      if (editingClient) {
        fieldsToValidate.staffNumber = formData.staffNumber;
      }

      const errors: Record<string, string> = {};
      Object.entries(fieldsToValidate).forEach(([name, value]) => {
        const msg = validateField(name, value);
        if (msg) errors[name] = msg;
      });

      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors);
        setIsSubmitting(false);
        return;
      }

      const phoneDigits = formData.phone.replace(/\D/g, '');
      const needsPhoneOtp = !editingClient || isPhoneChangedForEdit(phoneDigits);

      if (needsPhoneOtp) {
        if (!editingClient) {
          const validation = await validateAddClient(buildAddClientPayload());
          if (validation.error) {
            toast.error(validation.error);
            setError(validation.error);
            setIsSubmitting(false);
            return;
          }
        }

        const otpRes = await sendClientPhoneOtp(phoneDigits, formData.phoneCode);
        if (otpRes.error) {
          toast.error(otpRes.error);
          setError(otpRes.error);
          setIsSubmitting(false);
          return;
        }
        setOtpSuccess(otpRes.message || 'OTP sent to phone number');
        setShowPhoneOtpModal(true);
        setIsSubmitting(false);
        return;
      }

      await performClientSave();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save client');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePhoneOtpSubmit = async (otpString: string) => {
    setOtpError('');
    setOtpSuccess('');
    setOtpLoading(true);
    try {
      const ok = await performClientSave(otpString);
      if (ok) {
        setShowPhoneOtpModal(false);
      }
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Failed to save client');
    } finally {
      setOtpLoading(false);
    }
  };

  const handleResendPhoneOtp = async () => {
    setOtpError('');
    setOtpSuccess('');
    setOtpLoading(true);
    try {
      const phoneDigits = formData.phone.replace(/\D/g, '');
      const otpRes = await sendClientPhoneOtp(phoneDigits, formData.phoneCode);
      if (otpRes.error) {
        setOtpError(otpRes.error);
        return;
      }
      setOtpSuccess(otpRes.message || 'OTP resent');
    } catch (err) {
      setOtpError(err instanceof Error ? err.message : 'Failed to resend OTP');
    } finally {
      setOtpLoading(false);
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

  const handleInactivateClick = (client: Client) => {
    if (!client?.enrollId) {
      setError('Cannot inactivate client: Invalid Enroll ID');
      return;
    }
    setClientToInactivate(client);
    setIsInactivateModalOpen(true);
  };

  const handleInactivateConfirm = async () => {
    if (!clientToInactivate?.enrollId) {
      setError('Cannot inactivate client: Invalid Enroll ID');
      setIsInactivateModalOpen(false);
      setClientToInactivate(null);
      return;
    }

    setIsInactivating(true);
    setError(null);
    try {
      const response = await inactivateClient(clientToInactivate.enrollId);
      if (response.error) {
        toast.error(response.error);
        setError(response.error);
        return;
      }
      toast.success(response.message || 'Client inactivated successfully');
      setIsInactivateModalOpen(false);
      setClientToInactivate(null);
      await fetchClients();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to inactivate client';
      toast.error(message);
      setError(message);
    } finally {
      setIsInactivating(false);
    }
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
      console.log("enrollId", enrollId);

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
      const reportFacilityId = getReportFacilityId();
      const pdfParams: GetEmployeesParams & { shelterId?: string; isActive?: boolean } = {
        pageNum: 1,
        limit: 10000,
        ...(searchQuery && searchQuery.trim() !== '' && { search: searchQuery.trim() }),
        ...(reportFacilityId && { shelterId: reportFacilityId }),
        ...(sortBy && { sortBy }),
        ...(sortOrder && { sortOrder }),
        ...(activeTab === 'inactive' && { isActive: false }),
      };
      const pdfResponse = await getAllClients(pdfParams);
      const allClientsForPDF = (Array.isArray(pdfResponse.data) ? pdfResponse.data : []);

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
        reportTitle: 'Clients Report',
        pageWidth,
        pageHeight,
        headerY: 30,
        hideAdminLogo: true,
        useShelterLogoOnLeft: user?.role === 'shelter' || user?.role === 'employee' || user?.role === 'staff',
        customLeftLogo: adminOrganisationLogo || employeeOrganisationLogo || shelterUserLogo || null,
        customRightLogo: adminShelterLogo || employeeShelterLogo || shelterUserLogo || adminOrganisationLogo || null,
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

      const generatedText = `Generated: ${formatFullDateTimeInTimezone(new Date(), timezone)}`;
      doc.text(generatedText, pageWidth - rightMargin - doc.getTextWidth(generatedText), yPos);
      yPos += 5;

      const generatedByText = `Generated by: ${generatedByName}`;
      doc.text(generatedByText, pageWidth - rightMargin - doc.getTextWidth(generatedByText), yPos);
      yPos += 8;

      // Prepare table data
      const tableData = allClientsForPDF.map((client: any, index: number) => {
        const name = `${client.firstName || ''} ${client.lastName || ''}`.trim() || '-';
        const mobile = client.phone || client.mobile
          ? formatClientPhone(client.phone || client.mobile || '', client.countryCode)
          : '-';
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
      const filename = `clients-report-${formatFilenameTimestamp(new Date(), timezone)}.pdf`;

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




  return (
    <div>
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Clients</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage client information and status</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleExportPDF}
            disabled={isExportingPDF || filteredClients.length === 0 || (reportRequiresFacility && !hasReportFacility)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title={reportRequiresFacility && !hasReportFacility ? 'Please select a facility first' : ''}
          >
            <FileDown className="w-5 h-5" />
            {isExportingPDF ? 'Generating…' : 'Generate Report'}
          </button>
          {permissions.canUploadClientExcel && (
            <button
              onClick={() => setIsUploadModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors cursor-pointer"
            >
              <Upload className="w-5 h-5" />
              Upload Excel
            </button>
          )}
          {user?.role === 'company' && (
            <button
              onClick={() => handleOpenModal()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
            >
              <Plus className="w-5 h-5" />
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
      <div className="mb-6">

        <div className="flex flex-wrap items-end gap-4">
          {/* Shelter filter for admin users */}
          {user?.role === 'admin' && (
            <>
              <div className="w-full sm:w-60">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Company
                </label>
                <CompanyDropdown
                  value={selectedCompany?.id}
                  onChange={(company) => {
                    setSelectedCompany(company);
                    setSelectedShelterId('');
                    // Clear departments or fetch for empty shelter
                    fetchDepartments(undefined);
                    // Refresh clients with reset shelter filter
                    fetchClients({ shelterId: undefined, page: 1 });
                  }}
                  placeholder="All Companies"
                />
              </div>

              <div className="w-full sm:w-60">
                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Facility
                </label>
                <select
                  value={selectedShelterId}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSelectedShelterId(val);
                    // Fetch departments for the selected facility (include customerId when available)
                    fetchDepartments(val || undefined);
                    // Refresh clients for the selected facility
                    fetchClients({ shelterId: val || undefined, page: 1 });
                  }}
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
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Client (Client ID, Name, CARES ID,Phone number)
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search className="w-5 h-5 text-gray-400" />
              </div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="Search by name, ID, CARES ID..."
                className="w-full pl-10 pr-10 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all text-sm sm:w-60"
              />
              {searchQuery && (
                <button
                  onClick={() => {
                    setSearchQuery('');
                    fetchClients({ search: '', page: 1 });
                  }}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
                  title="Clear search"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
          </div>



          {/* Filter Actions */}
          <div className="flex gap-3 mt-4 items-center justify-end flex-wrap">
            <button
              onClick={handleSearch}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#ff2d78] hover:bg-[#e0266a] text-white font-medium rounded-md transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              Search
            </button>
            <button
              onClick={handleResetSearch}
              className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
            >
              <RefreshCw className="w-5 h-5" />
              Reset
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="flex border-b border-gray-200 dark:border-gray-700">
          {(['active', 'inactive'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => {
                setActiveTab(tab);
                setFilters((prev) => ({ ...prev, pageNum: 1 }));
              }}
              className={`px-6 py-3 text-sm font-medium capitalize transition-colors border-b-2 -mb-px ${activeTab === tab
                ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                }`}
            >
              {tab === 'active' ? 'Active' : 'Inactive'} Clients
            </button>
          ))}
        </div>
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                {activeTab === 'active' ? 'Active' : 'Inactive'} Clients
              </h2>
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
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
              <Loader2 className="animate-spin h-8 w-8 mx-auto mb-2" />
              Loading clients...
            </div>
          ) : (
            <table className="w-full min-w-full">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">S. No</th>
                  <SortableHeader label="Room No." field="roomNumber" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Bed No.</th>
                  <SortableHeader label="Client Name" field="name" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">CARES ID</th>
                  <SortableHeader label="Enroll ID" field="enrollId" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                  <SortableHeader label="Client Number" field="staffNumber" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                  {user?.role === 'admin' && (
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Facility</th>
                  )}
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Mobile Number</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Email</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {filteredClients.length === 0 ? (
                  <tr>
                    <td colSpan={user?.role === 'admin' ? 12 : 11} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                      No {activeTab === 'inactive' ? 'inactive ' : ''}clients found
                    </td>
                  </tr>
                ) : (
                  filteredClients.map((client, index) => (
                    <tr key={client._id || client.id?.toString() || index} className="hover:bg-gray-50 dark:hover:bg-gray-700">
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
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400 font-mono">
                        {client.caresId || client.icCard || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400 font-mono">
                        {client.enrollId || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400 font-mono">
                        {client.staffNumber || '-'}
                      </td>
                      {user?.role === 'admin' && (
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          {client.shelterName || '-'}
                        </td>
                      )}
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {client.phone || client.mobile
                          ? formatClientPhone(client.phone || client.mobile || '', client.countryCode)
                          : '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm">
                        {!client.email?.trim() ? (
                          <span className="text-gray-400 dark:text-gray-500">—</span>
                        ) : client.isEmailVerified ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-full bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300">
                            <Check className="w-3 h-3 shrink-0" />
                            {client.email}
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                            {client.email}
                          </span>
                        )}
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
                            className="inline-flex items-center gap-1  py-1.5 text-sm font-medium text-purple-600 dark:text-purple-400 hover:text-purple-800 dark:hover:text-purple-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 rounded-md transition-colors cursor-pointer"
                            title="View bed history"
                          >
                            <ClipboardList className="w-4 h-4" />
                          </Link>
                          {activeTab === 'active' && (user?.role === 'shelter' || user?.role === 'admin') && (
                            <button
                              onClick={() => handleOpenPassModal(client)}
                              disabled={!client.enrollId}
                              className="inline-flex items-center gap-1 py-1.5 text-sm font-medium text-amber-600 dark:text-amber-400 hover:text-amber-800 dark:hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-900/20 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              title={client.enrollId ? 'Passes' : 'Cannot manage passes: No Enroll ID'}
                            >
                              <Ticket className="w-4 h-4" />
                            </button>
                          )}
                          {activeTab === 'active' && permissions.canEditClient && (
                            <button
                              onClick={() => handleInactivateClick(client)}
                              disabled={!client.enrollId || client.isActive === false}
                              className="inline-flex items-center gap-1 py-1.5 text-sm font-medium text-orange-600 dark:text-orange-400 hover:text-orange-800 dark:hover:text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/20 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              title={client.enrollId ? 'Inactivate client' : 'Cannot inactivate: No Enroll ID'}
                            >
                              <UserX className="w-4 h-4" />
                            </button>
                          )}
                          {activeTab === 'active' && permissions.canEditClient && (
                            <button
                              onClick={() => handleOpenModal(client)}
                              disabled={!client.enrollId}
                              className="inline-flex items-center gap-1  py-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              title={client.enrollId ? 'Update client' : 'Cannot update: No Enroll ID'}
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {activeTab === 'active' && permissions.canDeleteClient && (user?.role === 'company' || user?.role === 'staff') && (
                            <button
                              onClick={() => handleDeleteClick(client)}
                              disabled={!client.enrollId}
                              className="inline-flex items-center gap-1  py-1.5 text-sm font-medium text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                              title={client.enrollId ? 'Delete client' : 'Cannot delete: No Enroll ID'}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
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
              className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-medium rounded-md transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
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
              <Loader2 className="animate-spin h-4 w-4" />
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

      {/* Add/Edit Client Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title={editingClient ? 'Edit Client' : 'Add New Client'}
        description={editingClient ? 'Update the client information below' : 'Fill in the details to register a new client testing'}
        maxWidth="xl"
        accent="blue"
        footer={
          <div className="flex justify-end gap-3">
            <button
              type="button"
              form="client-form"
              onClick={handleCloseModal}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="client-form"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {isSubmitting && (
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              )}
              {isSubmitting
                ? (editingClient ? 'Updating…' : 'Creating…')
                : (editingClient ? 'Update Client' : 'Add Client')}
            </button>
          </div>
        }
      >
        <form id="client-form" onSubmit={handleSubmit}>

          {/* Company (admin only) */}
          {user?.role === 'admin' && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Company <span className="text-red-500">*</span>
              </label>
              <CompanyDropdown
                value={modalCompanyId}
                onChange={(company) => {
                  setModalCompanyId(company?.id || '');
                  setFormData((prev) => ({
                    ...prev,
                    shelterId: '',
                    departmentId: '',
                  }));
                }}
                placeholder="Select company"
              />
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 mb-5">
            {/* Enroll ID */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Facility <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={formData.shelterId || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  const selectedShelter = shelters.find((s) => s._id === val);
                  const oldFacilityCode = facilityCode;
                  const suffix = stripFacilityPrefix(formData.staffNumber, oldFacilityCode);
                  const staffNumber = normalizeStaffNumber(suffix, selectedShelter?.code?.toString());
                  setFormData({
                    ...formData,
                    shelterId: val,
                    departmentId: '',
                    staffNumber,
                  });
                  fetchDepartments(val || undefined);
                }}
                disabled={user?.role === 'admin' && !modalCompanyId}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <option value="">
                  {user?.role === 'admin' && !modalCompanyId ? 'Select company first' : 'Select Facility'}
                </option>
                {shelters
                  .filter((shelter) => !modalCompanyId || shelter.organisationId === modalCompanyId)
                  .map((shelter) => (
                    <option key={shelter._id} value={shelter._id}>
                      {shelter.name}
                    </option>
                  ))}
              </select>
            </div>
            {/* {editingClient && (
              (user?.role === 'shelter' || user?.role === 'staff') && user?.shelterCode ? (
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Enroll ID
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={(user?.shelterCode || '').padStart(3, '0')}
                      disabled readOnly maxLength={3}
                      className="w-16 px-2 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400 cursor-not-allowed text-center font-mono text-sm"
                    />
                    <span className="text-gray-400 font-mono">—</span>
                    <input
                      type="text"
                      value={formData.enrollIdManual}
                      disabled readOnly
                      className="w-24 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-500 cursor-not-allowed text-center font-mono text-sm"
                    />
                  </div>
                  <p className="mt-1 text-xs text-gray-400">Enroll ID cannot be changed</p>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Enroll ID
                  </label>
                  <input
                    type="text"
                    value={formData.enrollId}
                    disabled readOnly
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-500 cursor-not-allowed focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                  />
                  <p className="mt-1 text-xs text-gray-400">Enroll ID cannot be changed</p>
                </div>
              )
            )} */}

            {/* {editingClient && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Client Number <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center gap-2 ">
                <input
                  type="text" required
                  value={displayedStaffNumber}
                  onChange={(e) => {
                    const value = e.target.value;
                    const newStaffNumber = normalizeStaffNumber(value, facilityCode);
                    setFormData({ ...formData, staffNumber: newStaffNumber });
                  }}
                  placeholder={facilityCode ? `e.g. ${facilityCode}33` : 'Client ID'}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                />
              </div>
            </div>
            )} */}

            {/* CARES ID */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                CARES ID <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={formData.caresId}
                minLength={7} maxLength={7}
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 7);
                  setFormData({ ...formData, caresId: v });
                  setFieldError('caresId', v);
                }}
                placeholder="7-digit CARES ID"
                className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition ${fieldErrors.caresId ? 'border-red-500 dark:border-red-500' : 'border-gray-300 dark:border-gray-600'}`}
              />
              {fieldErrors.caresId && <p className="mt-1 text-xs text-red-500">{fieldErrors.caresId}</p>}
            </div>
          </div>

          {/* ── Section: Personal Info ── */}
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Personal Info</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 mb-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text" required
                value={formData.firstName}
                onChange={(e) => { const v = filterNumbersFromName(e.target.value); setFormData({ ...formData, firstName: v, name: `${v} ${formData.lastName}`.trim() }); setFieldError('firstName', v); }}
                placeholder="e.g., John"
                className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition ${fieldErrors.firstName ? 'border-red-500 dark:border-red-500' : 'border-gray-300 dark:border-gray-600'}`}
              />
              {fieldErrors.firstName && <p className="mt-1 text-xs text-red-500">{fieldErrors.firstName}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Last Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text" required
                value={formData.lastName}
                onChange={(e) => { const v = filterNumbersFromName(e.target.value); setFormData({ ...formData, lastName: v, name: `${formData.firstName} ${v}`.trim() }); setFieldError('lastName', v); }}
                placeholder="e.g., Doe"
                className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition ${fieldErrors.lastName ? 'border-red-500 dark:border-red-500' : 'border-gray-300 dark:border-gray-600'}`}
              />
              {fieldErrors.lastName && <p className="mt-1 text-xs text-red-500">{fieldErrors.lastName}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Gender <span className="text-red-500">*</span>
              </label>
              <select
                required value={formData.sex}
                onChange={(e) => { setFormData({ ...formData, sex: e.target.value as '' | '0' | '1' }); setFieldError('sex', e.target.value); }}
                className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition ${fieldErrors.sex ? 'border-red-500 dark:border-red-500' : 'border-gray-300 dark:border-gray-600'}`}
              >
                <option value="">Select gender</option>
                <option value="0">Male</option>
                <option value="1">Female</option>
              </select>
              {fieldErrors.sex && <p className="mt-1 text-xs text-red-500">{fieldErrors.sex}</p>}
            </div>
          </div>

          {/* ── Section: Contact ── */}
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Contact</p>
          <div className="space-y-4 mb-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                type="email" required
                value={formData.email}
                onChange={(e) => { setFormData({ ...formData, email: e.target.value }); setFieldError('email', e.target.value); }}
                placeholder="client@example.com"
                className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition ${fieldErrors.email ? 'border-red-500 dark:border-red-500' : 'border-gray-300 dark:border-gray-600'}`}
              />
              {fieldErrors.email && <p className="mt-1 text-xs text-red-500">{fieldErrors.email}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Phone <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2">
                <SearchablePhoneDropdown
                  value={formData.phoneCode}
                  onChange={(code) => setFormData({ ...formData, phoneCode: code })}
                />
                <input
                  type="text"
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setFormData({ ...formData, phone: digits });
                    setFieldError('phone', digits);
                  }}
                  placeholder="Enter phone number"
                  className={`flex-1 px-3 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition ${fieldErrors.phone ? 'border-red-500 dark:border-red-500' : 'border-gray-300 dark:border-gray-600'}`}
                />
              </div>
              {fieldErrors.phone && <p className="mt-1 text-xs text-red-500">{fieldErrors.phone}</p>}
            </div>
          </div>

          {/* ── Section: Facility Settings ── */}
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Facility Settings</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 mb-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Department <span className="text-red-500">*</span>
              </label>
              <select
                required value={formData.departmentId}
                onChange={(e) => { setFormData({ ...formData, departmentId: e.target.value }); setFieldError('departmentId', e.target.value); }}
                className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition ${fieldErrors.departmentId ? 'border-red-500 dark:border-red-500' : 'border-gray-300 dark:border-gray-600'}`}
              >
                <option value="">Select department</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>{dept.name}</option>
                ))}
              </select>
              {fieldErrors.departmentId && <p className="mt-1 text-xs text-red-500">{fieldErrors.departmentId}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Punch Password <span className="text-red-500">*</span>
              </label>
              <input
                type="text" required
                value={formData.punchPwd} minLength={4} maxLength={6}
                onChange={(e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 6); setFormData({ ...formData, punchPwd: v }); setFieldError('punchPwd', v); }}
                placeholder="4–6 digits"
                className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition ${fieldErrors.punchPwd ? 'border-red-500 dark:border-red-500' : 'border-gray-300 dark:border-gray-600'}`}
              />
              {fieldErrors.punchPwd
                ? <p className="mt-1 text-xs text-red-500">{fieldErrors.punchPwd}</p>
                : <p className="mt-1 text-xs text-gray-400">Numbers only, 4–6 digits</p>
              }
            </div>
            {user?.role === 'admin' && (
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Facility
                </label>
                <select
                  value={formData.shelterId}
                  onChange={(e) => {
                    const val = e.target.value;
                    const selectedShelter = shelters.find((s) => s._id === val);
                    const oldFacilityCode = facilityCode;
                    const suffix = stripFacilityPrefix(formData.staffNumber, oldFacilityCode);
                    const staffNumber = normalizeStaffNumber(suffix, selectedShelter?.code?.toString());
                    setFormData({
                      ...formData,
                      shelterId: val,
                      departmentId: '',
                      staffNumber,
                    });
                    fetchDepartments(val || undefined);
                  }}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                >
                  <option value="">Select Facility</option>
                  {shelters.map((shelter) => (
                    <option key={shelter._id} value={shelter._id}>{shelter.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

        </form>
      </Modal>

      <Modal
        isOpen={showPhoneOtpModal}
        onClose={() => {
          setShowPhoneOtpModal(false);
          setOtpError('');
          setOtpSuccess('');
        }}
        title="Verify Phone Number"
        description={`Enter the 6-digit code sent to ${formData.phoneCode}${formData.phone.replace(/\D/g, '')}`}
        maxWidth="md"
        accent="blue"
      >
        <OTPVerifyScreen
          email={formData.email}
          destinationLabel={`${formData.phoneCode}${formData.phone.replace(/\D/g, '')}`}
          onSubmit={handlePhoneOtpSubmit}
          onResend={handleResendPhoneOtp}
          onBack={() => {
            setShowPhoneOtpModal(false);
            setOtpError('');
            setOtpSuccess('');
          }}
          loading={otpLoading}
          error={otpError}
          success={otpSuccess}
          submitLabel={editingClient ? 'Verify & Update' : 'Verify & Save'}
          inputIdPrefix="client-phone-otp"
          otpExpiresInSeconds={120}
        />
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
                const formatPassDate = (iso: string) => (iso ? formatDateInTimezone(iso, timezone) : '—');
                // startDate/endDate are full UTC ISO datetimes — convert directly to display timezone
                const formatPassDateTime = (isoDate: string): string =>
                  isoDate ? formatDateTimeInTimezone(isoDate, timezone) : '—';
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
                          {user?.role === 'admin' && (
                            <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Facility</th>
                          )}
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Start</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">End</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Created</th>
                          <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700 bg-white dark:bg-gray-800">
                        {filtered.map((p, idx) => (
                          <tr key={p.id ?? p._id ?? idx}>
                            {user?.role === 'admin' && (
                              <td className="px-3 py-2 text-gray-900 dark:text-white">{shelterName(p)}</td>
                            )}
                            <td className="px-3 py-2 text-gray-600 dark:text-gray-300">{formatPassDateTime(p.startDate)}</td>
                            <td className="px-3 py-2 text-gray-600 dark:text-gray-300">{formatPassDateTime(p.endDate)}</td>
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
                  className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium rounded-md transition-colors cursor-pointer"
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

      {/* Inactivate Confirmation Modal */}
      <ConfirmationModal
        isOpen={isInactivateModalOpen}
        onClose={() => {
          setIsInactivateModalOpen(false);
          setClientToInactivate(null);
        }}
        onConfirm={handleInactivateConfirm}
        title="Inactivate Client"
        message={
          clientToInactivate
            ? `Inactivate ${clientToInactivate.firstName} ${clientToInactivate.lastName}? This client will be removed from the active list and cannot be reactivated.`
            : 'Are you sure you want to inactivate this client?'
        }
        confirmText="Inactivate"
        cancelText="Cancel"
        confirmButtonColor="red"
        isLoading={isInactivating}
      />
    </div>
  );
}
