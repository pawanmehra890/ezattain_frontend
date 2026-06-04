'use client';

import { useState, useEffect } from 'react';
import { SortableHeader, SortOrder } from '@/components/SortableHeader';
import toast from 'react-hot-toast';
import {
  getEmployees,
  getMe,
  createEmployee,
  updateEmployeePassword,
  updateEmployee,
  deleteEmployee,
  assignEmployeeRole,
  type Employee,
  type CreateEmployeeRequest,
  type UpdateEmployeePasswordRequest,
  type UpdateEmployeeRequest,
} from '@/lib/api/employees';
import { getRoles, type Role } from '@/lib/api/roles';
import { getShelters, getCurrentShelter, getShelterById, type Shelter } from '@/lib/api/shelters';
import { getDepartments as getDepartmentsApi, syncDepartments, type Department as DepartmentApi } from '@/lib/api/departments';
import { createEmployeeInvitation, getEmployeeInvitations, cancelEmployeeInvitation } from '@/lib/api/employeeInvitations';
import { formatDateMDY } from '@/lib/utils/date';
import { useTimezone } from '@/hooks/useTimezone';
import { formatFullDateTimeInTimezone, formatFilenameTimestamp } from '@/lib/utils/timezone';
import { formatPhoneNumber, removePhoneFormatting } from '@/lib/utils/phone';
import { filterNumbersFromName } from '@/lib/utils/nameValidation';
import { generateSecurePassword, validatePasswordStrength } from '@/lib/utils/password';
import { setupPDFHeader, addPDFFooter } from '@/lib/utils/pdfHelpers';
import Modal from '@/components/Modal';
import SearchablePhoneDropdown from '@/components/SearchablePhoneDropdown';
import { useAuth } from '@/contexts/AuthContext';
import { getPermissions } from '@/lib/permissions';
import { getShelterProfile } from '@/lib/api/profile';
import Pagination from '@/components/Pagination';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import CompanyDropdown from '@/components/CompanyDropdown';
import CompanyFacilityFilters from '@/components/CompanyFacilityFilters';
import { type Company } from '@/lib/api/companies';
import { supabase } from '@/integrations/supabase/client';
import { ReviewInvitationDialog } from '@/components/ReviewInvitationDialog';
import VerificationWizardModal, { type VerificationSubject } from '@/components/VerificationWizardModal';
import { ShieldCheck, Phone, MessageCircle, Check } from 'lucide-react';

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

const formatEmployeePhone = (phone: string, countryCode?: string) => {
  if (!phone) return '-';
  if (countryCode) {
    return `${countryCode} ${formatPhoneNumber(phone)}`;
  }
  return formatPhoneNumber(phone);
};

const renderEmployeeMobileCell = (
  phone?: string,
  countryCode?: string,
  whatsappNumber?: string,
  whatsappCountryCode?: string,
) => {
  const phoneNumber = phone || '';
  const hasPhone = !!phoneNumber.trim();
  const hasWhatsapp = !!whatsappNumber?.trim();
  if (!hasPhone && !hasWhatsapp) return <span className="text-gray-400 dark:text-gray-500">—</span>;
  return (
    <div className="flex flex-col gap-1">
      {hasPhone && (
        <span className="inline-flex items-center gap-1.5" title="Phone number">
          <Phone className="w-3.5 h-3.5 shrink-0 text-blue-500" />
          {formatEmployeePhone(phoneNumber, countryCode)}
        </span>
      )}
      {hasWhatsapp && (
        <span className="inline-flex items-center gap-1.5" title="WhatsApp number">
          <MessageCircle className="w-3.5 h-3.5 shrink-0 text-green-500" />
          {formatEmployeePhone(whatsappNumber || '', whatsappCountryCode)}
        </span>
      )}
    </div>
  );
};

const renderEmployeeEmailCell = (email?: string, isEmailVerified?: boolean) => {
  if (!email?.trim()) return <span className="text-gray-400 dark:text-gray-500">—</span>;
  if (isEmailVerified) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-full bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300">
        <Check className="w-3 h-3 shrink-0" />
        {email}
      </span>
    );
  }
  return (
    <span className="inline-flex px-2 py-0.5 text-xs font-semibold rounded-full bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
      {email}
    </span>
  );
};

export default function EmployeesPage() {
  const { user } = useAuth();
  const timezone = useTimezone();
  const permissions = getPermissions(user);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isExportingPDF, setIsExportingPDF] = useState(false);
  const [shelters, setShelters] = useState<Shelter[]>([]);
  // For company users, do not select a shelter by default
  const [selectedShelterId, setSelectedShelterId] = useState<string>('');
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [shelterHasCredentials, setShelterHasCredentials] = useState<boolean>(true);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [mobileSearchQuery, setMobileSearchQuery] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [isUpdatingEmployee, setIsUpdatingEmployee] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [passwordData, setPasswordData] = useState<UpdateEmployeePasswordRequest>({
    password: '',
  });
  const [addPasswordValidation, setAddPasswordValidation] = useState<{
    isValid: boolean;
    strength: 'weak' | 'medium' | 'strong';
    message: string;
    errors: string[];
  } | null>(null);
  const [updatePasswordValidation, setUpdatePasswordValidation] = useState<{
    isValid: boolean;
    strength: 'weak' | 'medium' | 'strong';
    message: string;
    errors: string[];
  } | null>(null);
  const [updateEmployeePasswordValidation, setUpdateEmployeePasswordValidation] = useState<{
    isValid: boolean;
    strength: 'weak' | 'medium' | 'strong';
    message: string;
    errors: string[];
  } | null>(null);
  const [updateFormData, setUpdateFormData] = useState<UpdateEmployeeRequest>({
    fullName: '',
    email: '',
    phone: '',
    department: '',
    sex: 0,
    status: 'active',
    isActive: true,
    password: '',
  });
  const [departments, setDepartments] = useState<DepartmentApi[]>([]);
  const [activeTab, setActiveTab] = useState<'active' | 'invited' | 'deleted'>('active');
  const [isVerifyModalOpen, setIsVerifyModalOpen] = useState(false);
  const [employeeToVerify, setEmployeeToVerify] = useState<VerificationSubject | null>(null);
  const [invitations, setInvitations] = useState<any[]>([]);
  const [isLoadingInvitations, setIsLoadingInvitations] = useState(false);
  const [selectedInvitation, setSelectedInvitation] = useState<any | null>(null);
  const [isReviewOpen, setIsReviewOpen] = useState(false);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState({ firstName: '', lastName: '', email: '' });
  const [isInviteSubmitting, setIsInviteSubmitting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize, setPageSize] = useState(15);
  const [isInitializing, setIsInitializing] = useState(true);

  // Shelter users without departments cannot create or edit employees
  const isShelterUser = user?.role === 'shelter';
  const noDepartments = isShelterUser && !isInitializing && departments.length === 0;

  // For company role, always scope to the selected shelter from context
  const isCompany = user?.role === 'company';

  // Name split states
  const [addName, setAddName] = useState({ first: '', last: '' });
  const [updateName, setUpdateName] = useState({ first: '', last: '' });

  // Assign Role modal
  const [isAssignRoleOpen, setIsAssignRoleOpen] = useState(false);
  const [assignRoleEmployee, setAssignRoleEmployee] = useState<Employee | null>(null);
  const [assignRoleValue, setAssignRoleValue] = useState<string>('');
  const [isAssigningRole, setIsAssigningRole] = useState(false);
  const [roles, setRoles] = useState<Role[]>([]);

  const [addPhoneCode, setAddPhoneCode] = useState('+1');
  const [editPhoneCode, setEditPhoneCode] = useState('+1');

  const [formData, setFormData] = useState<CreateEmployeeRequest>({
    fullName: '',
    email: '',
    phone: '',
    countryCode: '+1',
    department: '',
    status: 'active', // Keep for API but not shown in form
    sex: 0,
    password: '',
    customRole: '',
  });

  // fetchEmployees must be defined before the useEffects that call it
  const fetchEmployees = async (filters?: { shelterId?: string; departmentId?: string | number; search?: string; mobile?: string; phone?: string; isDeleted?: boolean; page?: number; sortBy?: string; sortOrder?: string }) => {
    setIsLoading(true);
    try {
      const page = filters?.page ?? 1;
      const response = await getEmployees({
        shelterId: filters?.shelterId,
        departmentId: filters?.departmentId,
        search: filters?.search,
        mobile: filters?.mobile,
        phone: filters?.phone,
        isDeleted: filters?.isDeleted,
        page,
        limit: pageSize,
        sortBy: filters?.sortBy,
        sortOrder: filters?.sortOrder,
      });
      if (response.error) {
        toast.error(response.error);
        return;
      }
      if (response.data?.data) {
        const { data: employeesData, total } = response.data.data;
        const isDeletedFilter = filters?.isDeleted;
        const filtered = isDeletedFilter === undefined
          ? employeesData
          : employeesData.filter((emp) => {
            return isDeletedFilter ? emp.isDeleted === true : emp.isDeleted !== true;
          });
        setEmployees(filtered);
        setTotalCount(total);
        setCurrentPage(page);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to fetch employees');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchInvitations = async () => {
    if (!user || user.role !== 'company') return;
    setIsLoadingInvitations(true);
    try {
      const res = await getEmployeeInvitations();
      if (res.error) {
        toast.error(res.error);
        return;
      }
      const rawData = res.data;
      let dataArray: any[] = [];
      if (rawData) {
        if (Array.isArray(rawData)) {
          dataArray = rawData;
        } else if ((rawData as any).data) {
          if (Array.isArray((rawData as any).data)) {
            dataArray = (rawData as any).data;
          } else if ((rawData as any).data.data && Array.isArray((rawData as any).data.data)) {
            dataArray = (rawData as any).data.data;
          }
        }
      }

      // Map REST API camelCase field names to the snake_case expected by page/ReviewInvitationDialog
      const mapped = dataArray.map((x: any) => ({
        id: x.id,
        first_name: x.firstName,
        last_name: x.lastName,
        invited_email: x.invitedEmail,
        mobile: x.mobile,
        country_code: x.countryCode,
        mobile_verified: x.mobileVerified,
        is_phone_verified: x.isPhoneVerified === true,
        is_whatsapp_verified: x.isWhatsappVerified === true,
        is_email_verified: x.isEmailVerified === true,
        whatsapp_number: x.whatsappNumber,
        whatsapp_country_code: x.whatsappCountryCode,
        country: x.country,
        state: x.state,
        city: x.city,
        address: x.address,
        zipcode: x.zipcode,
        status: x.status,
        token: x.token,
        created_at: x.createdAt,
      }));
      setInvitations(mapped);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to fetch invitations');
    } finally {
      setIsLoadingInvitations(false);
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || user.role !== 'company') return;

    if (!inviteForm.firstName.trim() || !inviteForm.lastName.trim() || !inviteForm.email.trim()) {
      toast.error('All fields are required');
      return;
    }

    setIsInviteSubmitting(true);
    try {
      const res = await createEmployeeInvitation({
        firstName: inviteForm.firstName.trim(),
        lastName: inviteForm.lastName.trim(),
        invitedEmail: inviteForm.email.trim(),
      });

      if (res.error) {
        toast.error(res.error);
        return;
      }

      toast.success('Employee invited successfully!');
      setIsInviteModalOpen(false);
      setInviteForm({ firstName: '', lastName: '', email: '' });
      await fetchInvitations();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to send invitation');
    } finally {
      setIsInviteSubmitting(false);
    }
  };

  const handleCancelInvitation = async (id: string) => {
    if (!confirm('Are you sure you want to cancel and delete this invitation?')) return;
    try {
      const res = await cancelEmployeeInvitation(id);
      if (res.error) {
        toast.error(res.error);
        return;
      }
      toast.success('Invitation cancelled successfully!');
      await fetchInvitations();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to cancel invitation');
    }
  };

  useEffect(() => {
    if (activeTab === 'invited' && user?.role === 'company') {
      fetchInvitations();
    }
  }, [activeTab, user]);

  // Fetch employees and shelters on mount
  useEffect(() => {
    // Sync departments first, then fetch data
    const initializeData = async () => {
      setIsInitializing(true);
      // Shelter users: sync departments on load. Admin must sync per facility from System Settings → Sync.
      if (user?.role === 'shelter') {
        try {
          syncDepartments();
        } catch (err) {
          console.error('Failed to sync departments:', err);
        }
      }
      // Fetch data after sync
      // For non-admin users, fetch their departments (scoped by JWT on BE)
      // For admin, departments start empty until a facility is selected
      if (user?.role !== 'admin') {
        await fetchDepartments(user?.shelterId || undefined);
      }
      // Only fetch shelters if user is admin
      // if (user?.role === 'admin') {
      await fetchShelters();
      // }
      // Fetch roles for assign-role modal (shelter and admin)
      await fetchRoles();
      setIsInitializing(false);
    };
    initializeData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.role]);

  const fetchRoles = async () => {
    try {
      const data = await getRoles();
      setRoles(Array.isArray(data) ? data : []);
    } catch (err) {
      // non-fatal — roles dropdown will just be empty
      console.error('Failed to load roles:', err);
    }
  };

  // Fetch employees when search query, shelter, department, or tab changes (with debounce for search)
  // Only run after initialization is complete
  useEffect(() => {
    if (user?.role === 'shelter') {
      getShelterProfile()
        .then((profile) => setShelterHasCredentials(!!(profile.token && profile.customerId)))
        .catch(() => setShelterHasCredentials(false));
    }
  }, [user?.role]);

  useEffect(() => {
    if (isInitializing) return;
    if (!user) return;
    if (user.role === 'company' && user.shelterId && !selectedShelterId) return;
    if ((user.role === 'shelter' || user.role === 'staff') && user.shelterId && !selectedShelterId) return;

    fetchEmployees({
      shelterId: selectedShelterId ? selectedShelterId : undefined,
      departmentId: selectedDepartmentId ? Number(selectedDepartmentId) : undefined,
      isDeleted: activeTab === 'deleted',
      page: 1,
    });
    setCurrentPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedShelterId, activeTab, pageSize, user, isInitializing]);

  // Synchronize selectedShelterId with the globally active facility (user.shelterId)
  useEffect(() => {
    if (user?.role === 'company') {
      const newShelterId = user.shelterId || '';
      setSelectedDepartmentId('');
      void fetchDepartments(newShelterId || undefined);
      setSelectedShelterId(newShelterId);
    } else if (user?.shelterId) {
      const newShelterId = user.shelterId;
      setSelectedDepartmentId('');
      void fetchDepartments(newShelterId);
      setSelectedShelterId(newShelterId);
    }
  }, [user?.shelterId, user?.role]);

  const fetchShelters = async () => {
    try {
      const response = await getShelters({ noPagination: true });
      if (response.error) {
        toast.error(response.error);
        return;
      }
      const sheltersData = response.data?.data;
      if (sheltersData && Array.isArray(sheltersData)) {
        const all = sheltersData as Shelter[];
        // Only show facilities that have both token and customerId configured
        const withDepartments = all.filter(
          (s) => s.token && s.token.trim() !== '' && s.customerId
        );
        setShelters(withDepartments);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to fetch facilities');
    }
  };

  const fetchDepartments = async (shelterId?: string) => {
    try {
      // Prefer calling departments API with customerId when the shelter has it configured
      const matched = shelterId ? shelters.find((s) => s._id === shelterId) : undefined;
      let response;
      if (matched && matched.customerId) {
        const cid = typeof matched.customerId === 'string' ? parseInt(matched.customerId, 10) : matched.customerId;
        response = await getDepartmentsApi({ customerId: Number(cid) });
      } else {
        response = await getDepartmentsApi({ shelterId });
      }
      if (response.error) {
        toast.error(response.error);
        return;
      }
      const departmentsData = response.data?.data as any;
      console.log('Raw departments response:', departmentsData);
      console.log('Is departmentsData an object?', typeof departmentsData === 'object');
      console.log('Does it have departments array?', Array.isArray((departmentsData as any)?.departments));

      // API returns { departments: [...], rooms: [...], categories: [...] } structure
      const depts = (departmentsData && typeof departmentsData === 'object' && Array.isArray((departmentsData as any).departments))
        ? (departmentsData as any).departments
        : Array.isArray(departmentsData)
          ? departmentsData
          : [];

      console.log('Extracted departments (raw):', depts);
      console.log('Extracted departments count:', depts.length);

      if (depts.length > 0) {
        // Deduplicate by id
        const seen = new Set();
        const unique = depts
          .filter((dept: any) => {
            console.log(`Filtering dept: ${dept.name}, parentId: ${dept.parentId}`);
            return dept.parentId;
          })
          .filter((dept: any) => {
            if (seen.has(dept.id)) return false;
            seen.add(dept.id);
            return true;
          });
        console.log('Departments after filtering:', unique);
        setDepartments(unique);
      } else {
        setDepartments([]);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to fetch departments');
    }
  };

  // Shelter selected inside the Add Employee modal (admin only)
  const [modalShelterId, setModalShelterId] = useState<string>('');
  const [modalCompanyId, setModalCompanyId] = useState<string>('');

  const handleOpenModal = () => {
    // Allow shelter and staff users to open the modal even if credentials aren't configured
    setFormData({
      fullName: '',
      email: '',
      phone: '',
      countryCode: '+1',
      department: '',
      status: 'active', // Keep for API but not shown in form
      sex: 0,
      password: '',
    });
    setAddName({ first: '', last: '' });
    // Pre-seed with the currently-filtered shelter (if any) or the user's shelter for shelter/staff
    const preselected = selectedShelterId || ((user?.role === 'shelter' || user?.role === 'staff') ? (user?.shelterId || '') : '');
    setModalShelterId(preselected);
    setModalCompanyId(selectedCompany?.id || '');
    if (preselected) {
      fetchDepartments(preselected);
    } else if (user?.role !== 'admin') {
      // Non-admin: departments already loaded globally
    }
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setFormData({
      fullName: '',
      email: '',
      phone: '',
      countryCode: '+1',
      department: '',
      status: 'active',
      sex: 0,
      password: '',
      customRole: '',
    });
    setAddName({ first: '', last: '' });
    setAddPasswordValidation(null);
    setAddPhoneCode('+1');
    setModalCompanyId('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const phoneDigits = formData.phone.replace(/\D/g, '');
      if (phoneDigits.length !== 10) {
        toast.error('Phone number must be exactly 10 digits');
        setIsSubmitting(false);
        return;
      }

      // Validate password strength
      const passwordValidation = validatePasswordStrength(formData.password);
      setAddPasswordValidation(passwordValidation);

      if (!passwordValidation.isValid) {
        toast.error(passwordValidation.message);
        setIsSubmitting(false);
        return;
      }

      const resolvedShelterId = modalShelterId || ((user?.role === 'shelter' || user?.role === 'staff') ? user?.shelterId : undefined);
      if (!resolvedShelterId) {
        toast.error('Please select a facility');
        setIsSubmitting(false);
        return;
      }

      const response = await createEmployee({
        ...formData,
        phone: phoneDigits,
        countryCode: addPhoneCode,
        customRole: formData.customRole || undefined,
        shelterId: resolvedShelterId,
      });
      if (response.error) {
        toast.error(response.error);
        return;
      }

      toast.success('Employee created successfully!');
      handleCloseModal();
      await fetchEmployees({ shelterId: selectedShelterId || undefined, departmentId: selectedDepartmentId ? Number(selectedDepartmentId) : undefined, search: searchQuery || undefined, isDeleted: activeTab === 'deleted' });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create employee');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getShelterName = (shelterId: Employee['shelterId']): string => {
    if (typeof shelterId === 'object' && shelterId !== null) {
      return shelterId.name || '-';
    }
    return '-';
  };

  const handleOpenPasswordModal = (employee: Employee) => {
    setSelectedEmployee(employee);
    setPasswordData({ password: '' });
    setIsPasswordModalOpen(true);
  };

  const handleClosePasswordModal = () => {
    setIsPasswordModalOpen(false);
    setSelectedEmployee(null);
    setPasswordData({ password: '' });
    setUpdatePasswordValidation(null);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) return;

    // Validate password strength
    const passwordValidation = validatePasswordStrength(passwordData.password);
    setUpdatePasswordValidation(passwordValidation);

    if (!passwordValidation.isValid) {
      toast.error(passwordValidation.message);
      return;
    }

    setIsUpdatingPassword(true);

    try {
      const response = await updateEmployeePassword(selectedEmployee.id, passwordData);
      if (response.error) {
        toast.error(response.error);
        return;
      }

      toast.success('Employee password updated successfully!');
      handleClosePasswordModal();
      await fetchEmployees({ shelterId: selectedShelterId || undefined, departmentId: selectedDepartmentId ? Number(selectedDepartmentId) : undefined, search: searchQuery || undefined, isDeleted: activeTab === 'deleted' });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update employee password');
    } finally {
      setIsUpdatingPassword(false);
    }
  };

  const handleVerifyClick = (employee: Employee) => {
    setEmployeeToVerify({
      id: employee.id,
      displayName: employee.fullName,
      phone: employee.phone,
      countryCode: employee.countryCode,
      email: employee.email,
    });
    setIsVerifyModalOpen(true);
  };

  const handleVerifyInvitationClick = (invite: {
    id: string;
    first_name?: string;
    last_name?: string;
    invited_email?: string;
    mobile?: string;
    country_code?: string;
  }) => {
    setEmployeeToVerify({
      id: invite.id,
      displayName: `${invite.first_name || ''} ${invite.last_name || ''}`.trim(),
      phone: invite.mobile,
      countryCode: invite.country_code,
      email: invite.invited_email,
    });
    setIsVerifyModalOpen(true);
  };

  const handleOpenUpdateModal = async (employee: Employee) => {
    setSelectedEmployee(employee);
    const employeeShelterId = typeof employee.shelterId === 'object' && employee.shelterId !== null
      ? (employee.shelterId as any)._id || ''
      : (employee.shelterId || '');

    const parsedPhone = employee.countryCode
      ? { code: employee.countryCode, number: employee.phone.replace(/\D/g, '') }
      : parsePhone(employee.phone || '');

    setUpdateFormData({
      fullName: employee.fullName,
      email: employee.email,
      phone: parsedPhone.number,
      countryCode: parsedPhone.code,
      department: employee.department,
      sex: employee.sex ?? 0,
      status: (employee.status === 'deleted' || employee.isDeleted) ? 'active' : employee.status,
      isActive: employee.isActive ?? true,
      password: '', // Don't pre-fill password
    });

    setEditPhoneCode(parsedPhone.code);

    const names = employee.fullName.split(' ');
    const firstName = names[0] || '';
    const lastName = names.slice(1).join(' ') || '';
    setUpdateName({ first: firstName, last: lastName });

    if (employeeShelterId) {
      await fetchDepartments(employeeShelterId);
    }

    setIsUpdateModalOpen(true);
  };

  const handleCloseUpdateModal = () => {
    setIsUpdateModalOpen(false);
    setSelectedEmployee(null);
    setUpdateFormData({
      fullName: '',
      email: '',
      phone: '',
      department: '',
      sex: 0,
      status: 'active',
      isActive: true,
      password: '',
    });
    setUpdateEmployeePasswordValidation(null);
    setUpdateName({ first: '', last: '' });
    setEditPhoneCode('+1');
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmployee) return;

    setIsUpdatingEmployee(true);

    try {
      const phoneDigits = updateFormData.phone.replace(/\D/g, '');
      if (phoneDigits.length !== 10) {
        toast.error('Phone number must be exactly 10 digits');
        setIsUpdatingEmployee(false);
        return;
      }

      // If password is empty, don't include it in the request
      const payload: UpdateEmployeeRequest = {
        fullName: updateFormData.fullName,
        email: updateFormData.email,
        phone: phoneDigits,
        countryCode: editPhoneCode,
        department: updateFormData.department,
        sex: updateFormData.sex,
        status: updateFormData.status,
        isActive: updateFormData.isActive,
      };

      // Only include password if it's provided
      if (updateFormData.password && updateFormData.password.trim() !== '') {
        // Validate password strength if provided
        const passwordValidation = validatePasswordStrength(updateFormData.password);
        setUpdateEmployeePasswordValidation(passwordValidation);

        if (!passwordValidation.isValid) {
          toast.error(passwordValidation.message);
          setIsUpdatingEmployee(false);
          return;
        }

        payload.password = updateFormData.password;
      }

      const response = await updateEmployee(selectedEmployee.id, payload);
      if (response.error) {
        toast.error(response.error);
        return;
      }

      toast.success('Employee updated successfully!');
      handleCloseUpdateModal();
      await fetchEmployees({ shelterId: selectedShelterId || undefined, departmentId: selectedDepartmentId ? Number(selectedDepartmentId) : undefined, search: searchQuery || undefined, isDeleted: activeTab === 'deleted' });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update employee');
    } finally {
      setIsUpdatingEmployee(false);
    }
  };

  const handleOpenAssignRole = (employee: Employee) => {
    setAssignRoleEmployee(employee);
    setAssignRoleValue(employee.customRole ?? '');
    setIsAssignRoleOpen(true);
  };

  const handleCloseAssignRole = () => {
    setIsAssignRoleOpen(false);
    setAssignRoleEmployee(null);
    setAssignRoleValue('');
  };

  const handleSaveAssignRole = async () => {
    if (!assignRoleEmployee) return;
    if (!assignRoleValue) {
      toast.error('Please select a role to assign');
      return;
    }
    setIsAssigningRole(true);
    try {
      const result = await assignEmployeeRole(
        assignRoleEmployee.id,
        assignRoleValue || null,
      );
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(assignRoleValue ? `Role "${assignRoleValue}" assigned successfully` : 'Role removed successfully');
      handleCloseAssignRole();
      await fetchEmployees({
        shelterId: selectedShelterId || undefined,
        departmentId: selectedDepartmentId ? Number(selectedDepartmentId) : undefined,
        search: searchQuery || undefined,
        isDeleted: activeTab === 'deleted',
      });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to assign role');
    } finally {
      setIsAssigningRole(false);
    }
  };

  const handleDeleteEmployee = async (employee: Employee) => {
    if (!window.confirm(`Are you sure you want to delete employee "${employee.fullName}"?`)) {
      return;
    }

    try {
      const response = await deleteEmployee(employee.id);
      if (response.error) {
        toast.error(response.error);
        return;
      }

      toast.success('Employee deleted successfully!');
      await fetchEmployees({ shelterId: selectedShelterId || undefined, departmentId: selectedDepartmentId ? Number(selectedDepartmentId) : undefined, search: searchQuery || undefined, isDeleted: activeTab === 'deleted' });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to delete employee');
    }
  };

  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<SortOrder>('DESC');

  const handleSort = (field: string, order: SortOrder) => {
    setSortBy(field);
    setSortOrder(order);
    setCurrentPage(1);
    fetchEmployees({
      shelterId: selectedShelterId || undefined,
      departmentId: selectedDepartmentId ? Number(selectedDepartmentId) : undefined,
      search: searchQuery || undefined,
      isDeleted: activeTab === 'deleted',
      page: 1,
      sortBy: field,
      sortOrder: order,
    });
  };

  const handleSearch = () => {
    setCurrentPage(1);
    fetchEmployees({
      shelterId: selectedShelterId || undefined,
      departmentId: selectedDepartmentId ? Number(selectedDepartmentId) : undefined,
      search: searchQuery || undefined,
      mobile: mobileSearchQuery || undefined,
      phone: mobileSearchQuery || undefined,
      isDeleted: activeTab === 'deleted',
      page: 1,
      sortBy,
      sortOrder,
    });
  };

  const handleExportPDF = async () => {
    try {
      setIsExportingPDF(true);
      toast.loading('Generating PDF...', { id: 'pdf-export' });

      if (employees.length === 0) {
        toast.error('No employees to export', { id: 'pdf-export' });
        setIsExportingPDF(false);
        return;
      }

      // Create PDF in portrait mode
      const doc = new jsPDF('portrait', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      // Get user name from context
      const generatedByName = user?.name || 'Admin';

      // Fetch shelter details for PDF header center (same as attendance) and logos
      let customShelter: Shelter | undefined;
      let adminOrganisationLogo: string | null = null;
      let adminShelterLogo: string | null = null;
      let adminOrganisationName: string | null = null;
      let employeeOrganisationLogo: string | null = null;
      let employeeShelterLogo: string | null = null;
      let employeeOrganisationName: string | null = null;
      let shelterUserLogo: string | null = null;
      let shelterOrganisationName: string | null = null;

      if (selectedShelterId) {
        try {
          const shelterRes = await getShelterById(selectedShelterId);
          if (shelterRes.data) customShelter = shelterRes.data;
          const { getShelterLogo } = await import('@/lib/api/logos');
          const shelterLogoResponse = await getShelterLogo(selectedShelterId);
          if (shelterLogoResponse.data) {
            adminOrganisationLogo = (shelterLogoResponse.data as any).organisationLogo || null;
            adminShelterLogo = shelterLogoResponse.data.logo || shelterLogoResponse.data.file || null;
            adminOrganisationName = (shelterLogoResponse.data as any).organisationName || null;
          }
        } catch (error) {
          console.error('Failed to fetch shelter details/logos for PDF:', error);
        }
      } else if (user?.role === 'shelter' && user?.shelterId) {
        try {
          const shelterResponse = await getCurrentShelter();
          if (shelterResponse.data) {
            customShelter = shelterResponse.data;
            shelterUserLogo = (shelterResponse.data as any).logo || null;
            shelterOrganisationName = (shelterResponse.data as any).organisationId?.name || null;
          }
          // Always call getShelterLogo — returns both shelter logo AND organisation logo
          const { getShelterLogo } = await import('@/lib/api/logos');
          const logoRes = await getShelterLogo(user.shelterId);
          if (logoRes.data) {
            shelterUserLogo = shelterUserLogo || logoRes.data.logo || logoRes.data.file || null;
            shelterOrganisationName = shelterOrganisationName || (logoRes.data as any).organisationName || null;
            // Capture org logo for left side
            if (!(adminOrganisationLogo || employeeOrganisationLogo)) {
              adminOrganisationLogo = (logoRes.data as any).organisationLogo || null;
            }
          }
        } catch (error) {
          console.error('Failed to fetch shelter for PDF:', error);
        }
      } else if (user?.role === 'employee' || user?.role === 'staff') {
        try {
          const meRes = await getMe();
          if (meRes.data?.shelterId && typeof meRes.data.shelterId === 'object') {
            const shelterId = meRes.data.shelterId as any;
            customShelter = shelterId; // may have full details
            employeeOrganisationLogo = shelterId.organisationId?.logo || null;
            employeeShelterLogo = shelterId.logo || null;
            employeeOrganisationName = shelterId.organisationId?.name || null;
          }
          if (!customShelter?.address && meRes.data?.shelterId) {
            const sid = typeof meRes.data.shelterId === 'object' ? (meRes.data.shelterId as any)._id : meRes.data.shelterId;
            const shelterRes = await getShelterById(sid);
            if (shelterRes.data) customShelter = shelterRes.data;
          }
        } catch (error) {
          console.error('Failed to fetch employee profile for PDF:', error);
        }
      }

      // Setup PDF header with logos and shelter info (same as attendance)
      const { yPos: headerYPos, currentShelter } = await setupPDFHeader({
        doc,
        user,
        reportTitle: 'Employees Report',
        pageWidth,
        pageHeight,
        headerY: 30,
        hideAdminLogo: true,
        useShelterLogoOnLeft: user?.role === 'shelter' || user?.role === 'employee' || user?.role === 'staff',
        customLeftLogo: adminOrganisationLogo || employeeOrganisationLogo || shelterUserLogo || null,
        customRightLogo: adminShelterLogo || employeeShelterLogo || shelterUserLogo || adminOrganisationLogo || null,
        customOrganisationName: adminOrganisationName || employeeOrganisationName || shelterOrganisationName || null,
        selectedShelterId: selectedShelterId || undefined,
        customShelter: customShelter || undefined,
      });

      let companyName = currentShelter?.name || 'Company';

      // Get organization name for footer
      const organizationName = user?.role === 'admin'
        ? 'Ezattain'
        : (currentShelter?.name || companyName || 'Ezattain');

      // Report details section - small text, real-PDF style (same as attendance)
      let yPos = headerYPos;
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');

      const rightX = pageWidth - 10;
      doc.text(`Report type: Employees Report`, rightX, yPos, { align: 'right' });
      yPos += 5;

      doc.text(`Total Records: ${employees.length}`, rightX, yPos, { align: 'right' });
      yPos += 5;

      doc.text(`Generated: ${formatFullDateTimeInTimezone(new Date(), timezone)}`, rightX, yPos, { align: 'right' });
      yPos += 5;

      doc.text(`Generated by: ${generatedByName}`, rightX, yPos, { align: 'right' });
      yPos += 8;

      // Prepare table data (excluding Status and Action columns)
      const isAdmin = user?.role === 'admin';
      const tableData = employees.map((employee, index) => {
        const baseRow = [
          index + 1, // S. No
          employee.fullName || '-', // Employee Name
          formatEmployeePhone(employee.phone, employee.countryCode) || '-', // Phone
          employee.email || '-', // Login Email
          employee.departmentName || '-', // Department
        ];
        // Add shelter name for admin users
        if (isAdmin) {
          // Facility column excluded from PDF export
        }
        return baseRow;
      });

      // Table spans full page width with 10mm margins on each side
      const pageMargin = 10;
      const maxTableWidth = pageWidth - pageMargin * 2;
      const rawWidthsAdmin = [18, 40, 30, 40, 35];
      const rawWidthsNonAdmin = [18, 40, 30, 40, 35];
      const rawSum = isAdmin ? rawWidthsAdmin.reduce((a, b) => a + b, 0) : rawWidthsNonAdmin.reduce((a, b) => a + b, 0);
      const scale = maxTableWidth / rawSum;
      const colWidths = isAdmin
        ? rawWidthsAdmin.map((w) => Math.round(w * scale * 10) / 10)
        : rawWidthsNonAdmin.map((w) => Math.round(w * scale * 10) / 10);
      const equalMargin = pageMargin;
      const tableFontSize = 7;

      // Headers based on user role
      const headers = isAdmin
        ? [['S. No', 'Employee Name', 'Phone', 'Login Email', 'Department']]
        : [['S. No', 'Employee Name', 'Phone', 'Login Email', 'Department']];

      const columnStylesAdmin: Record<number, { cellWidth: number; halign: 'left' | 'center' }> = {};
      const columnStylesNonAdmin: Record<number, { cellWidth: number; halign: 'left' | 'center' }> = {};
      colWidths.forEach((w, i) => {
        const style = { cellWidth: w, halign: (i === 0 ? 'center' : 'left') as 'left' | 'center' };
        if (isAdmin) columnStylesAdmin[i] = style;
        else columnStylesNonAdmin[i] = style;
      });

      // Add table: small text, max width, centered; bottom margin to avoid footer overlap
      autoTable(doc, {
        startY: yPos,
        head: headers,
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
        alternateRowStyles: {
          fillColor: [255, 255, 255],
        },
        styles: {
          fontSize: tableFontSize,
          cellPadding: 2,
          lineColor: [229, 231, 235],
          lineWidth: 0.5,
          overflow: 'linebreak',
        },
        columnStyles: (isAdmin ? columnStylesAdmin : columnStylesNonAdmin) as any,
      });


      // Add Footer with column format
      addPDFFooter(doc, {
        organizationName,
        reportType: 'Employees Report',
        format: 'column',
      });
      // Save PDF
      const fileName = `employees-report-${formatFilenameTimestamp(new Date(), timezone)}.pdf`;
      doc.save(fileName);

      toast.success('PDF exported successfully!', { id: 'pdf-export' });
    } catch (error) {
      console.error('Error exporting PDF:', error);
      toast.error('Failed to export PDF', { id: 'pdf-export' });
    } finally {
      setIsExportingPDF(false);
    }
  };

  return (
    <div>
      {noDepartments && (
        <div className="mb-4 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-900/20 px-4 py-3">
          <svg className="mt-0.5 w-5 h-5 shrink-0 text-amber-600 dark:text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
          <p className="text-sm text-amber-800 dark:text-amber-300">
            <span className="font-semibold">No departments found.</span> Employees can only be created or edited once your facility has at least one department configured.
          </p>
        </div>
      )}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">Company Employees</h1>
          <p className="text-gray-600 dark:text-gray-400">Manage staff and supervisors</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExportPDF}
            disabled={isExportingPDF || employees.length === 0 || (user?.role === 'admin' && !selectedShelterId)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title={user?.role === 'admin' && !selectedShelterId ? 'Please select a shelter first' : ''}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            {isExportingPDF ? 'Generating…' : 'Generate Report'}
          </button>
          {/* {((user?.role === 'company' || user?.role === 'staff') || (!noDepartments && user?.role !== 'admin')) && activeTab !== 'invited' && (
            <button
              onClick={() => handleOpenModal()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add Employee
            </button>
          )} */}
          {activeTab === 'invited' && user?.role === 'company' && (
            <button
              onClick={() => setIsInviteModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors cursor-pointer"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
              </svg>
              Invite Employee
            </button>
          )}
        </div>
      </div>

      {/* Filters Section */}
      <div className="mb-6 bg-white dark:bg-gray-800 p-4 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 items-end">
          <CompanyFacilityFilters
            selectedCompanyId={selectedCompany?.id}
            onCompanyChange={async (company) => {
              setSelectedCompany(company);
              setSelectedShelterId('');
              setSelectedDepartmentId('');
              await fetchDepartments(undefined);
              setCurrentPage(1);
            }}
            selectedShelterId={selectedShelterId}
            onShelterChange={async (shelterId) => {
              setSelectedShelterId(shelterId);
              setSelectedDepartmentId('');
              await fetchDepartments(shelterId || undefined);
            }}
          />

          {/* Departments - single dropdown for all roles */}
          <div className="w-full">
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Department
            </label>
            <select
              value={selectedDepartmentId}
              disabled={user?.role === 'admin' && !selectedShelterId}
              onChange={(e) => setSelectedDepartmentId(e.target.value)}
              className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none disabled:opacity-50 disabled:cursor-not-allowed h-10 text-sm cursor-pointer"
            >
              <option value="">{user?.role === 'admin' && !selectedShelterId ? 'Select' : 'All Departments'}</option>
              {departments.map((dept, index) => (
                <option key={`${dept.id}-${index}`} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>

          <div className="w-full">
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Employee (Email, Name, Phone number)
            </label>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="Search"
              className="block w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none h-10 text-sm"
            />
          </div>

          {/* Filter Actions */}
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
              onClick={() => {
                setSearchQuery('');
                setMobileSearchQuery('');
                if (!isCompany) setSelectedShelterId('');
                setSelectedCompany(null);
                setSelectedDepartmentId('');
                setCurrentPage(1);
                fetchEmployees({
                  shelterId: isCompany ? (user?.shelterId || undefined) : undefined,
                  isDeleted: activeTab === 'deleted',
                  page: 1,
                });
              }}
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

      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        {/* Tabs */}
        <div className="flex border-b border-gray-200 dark:border-gray-700">
          {(isCompany ? (['active', 'invited', 'deleted'] as const) : (['active', 'deleted'] as const)).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-6 py-3 text-sm font-medium capitalize transition-colors border-b-2 -mb-px ${activeTab === tab
                ? 'border-blue-600 text-blue-600 dark:text-blue-400 dark:border-blue-400'
                : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
                }`}
            >
              {tab === 'invited' ? 'Invited' : tab === 'active' ? 'Active' : 'Deleted'} Employees
            </button>
          ))}
        </div>
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
                {activeTab === 'invited' ? 'Invited' : activeTab === 'active' ? 'Active' : 'Deleted'} Employees
              </h2>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Total: {activeTab === 'invited' ? invitations.length : totalCount} records {activeTab !== 'invited' && `| Page ${currentPage} of ${Math.ceil(totalCount / pageSize) || 1}`}
              </p>
            </div>
            {activeTab !== 'invited' && (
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
            )}
          </div>
        </div>
        <div className="overflow-x-auto">
          {activeTab === 'invited' ? (
            <table className="w-full min-w-full">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">S. No</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Name</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Mobile Number</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Email</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Action</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {isLoadingInvitations ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                      <svg className="animate-spin h-8 w-8 mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Loading invitations...
                    </td>
                  </tr>
                ) : invitations.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                      No invitations found
                    </td>
                  </tr>
                ) : (
                  invitations.map((invite, index) => (
                    <tr key={invite.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {index + 1}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                        {invite.first_name} {invite.last_name}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {renderEmployeeMobileCell(
                          invite.mobile,
                          invite.country_code,
                          invite.whatsapp_number,
                          invite.whatsapp_country_code,
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm">
                        {renderEmployeeEmailCell(invite.invited_email, invite.is_email_verified)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${invite.status === 'approved' || invite.status === 'verified'
                            ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                            : invite.status === 'submitted'
                              ? 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
                              : invite.status === 'rejected'
                                ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                                : 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
                            }`}
                        >
                          {invite.status === 'approved' || invite.status === 'verified'
                            ? 'Verified'
                            : invite.status === 'submitted'
                              ? 'Review'
                              : invite.status.charAt(0).toUpperCase() + invite.status.slice(1)}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm font-medium">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleVerifyInvitationClick(invite)}
                            className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-600"
                            title="Verify Employee (SMS, WhatsApp, Email)"
                          >
                            <ShieldCheck className="w-5 h-5" />
                          </button>
                          {invite.status === 'submitted' || invite.status === 'pending' ? (
                            <>
                              <button
                                onClick={() => {
                                  setSelectedInvitation(invite);
                                  setIsReviewOpen(true);
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-600 border border-blue-200 dark:border-blue-700 rounded-md bg-blue-50 dark:bg-blue-950/20 transition-colors animate-pulse"
                              >
                                Review Invite
                              </button>
                              <button
                                onClick={() => handleCancelInvitation(invite.id)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600 border border-red-200 dark:border-red-700 rounded-md bg-red-50 dark:bg-red-950/20 transition-colors"
                                title="Cancel invitation"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <span className="text-gray-400 dark:text-gray-500 text-sm">Reviewed</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full min-w-full">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">S. No</th>
                  <SortableHeader label="Employee Name" field="fullName" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Mobile Number</th>
                  <SortableHeader label="Email" field="email" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                  <SortableHeader label="Department" field="department" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Role</th>
                  {user?.role === 'admin' && (
                    <SortableHeader label="Facility" field="shelterId" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                  )}
                  <SortableHeader label="Status" field="status" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Action</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {isLoading ? (
                  <tr>
                    <td colSpan={user?.role === 'admin' ? 9 : 8} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                      <svg className="animate-spin h-8 w-8 mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Loading employees...
                    </td>
                  </tr>
                ) : employees.length === 0 ? (
                  <tr>
                    <td colSpan={user?.role === 'admin' ? 9 : 8} className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
                      No employees found
                    </td>
                  </tr>
                ) : (
                  employees.map((employee, index) => (
                    <tr key={employee.id} className="hover:bg-gray-50 dark:hover:bg-gray-700">
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {index + 1}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-white">
                        {employee.fullName}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {renderEmployeeMobileCell(
                          employee.phone,
                          employee.countryCode,
                          employee.whatsappNumber,
                          employee.whatsappCountryCode,
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm">
                        {renderEmployeeEmailCell(employee.email, employee.isEmailVerified)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                        {employee.departmentName}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm">
                        {employee.customRole ? (
                          <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300">
                            {employee.customRole}
                          </span>
                        ) : (
                          <span className="text-gray-400 dark:text-gray-500 text-xs italic">No role</span>
                        )}
                      </td>
                      {user?.role === 'admin' && (
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          {getShelterName(employee.shelterId)}
                        </td>
                      )}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${employee.status === 'deleted' || employee.isDeleted === true
                            ? 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-200'
                            : employee.isActive === true
                              ? 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
                              : 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
                            }`}
                        >
                          {employee.status === 'deleted' || employee.isDeleted === true
                            ? 'Deleted'
                            : employee.isActive === true
                              ? 'Active'
                              : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm font-medium">
                        <div className="flex items-center gap-2">
                          {activeTab === 'active' && permissions.canUpdateEmployee && (
                            <button
                              onClick={() => handleVerifyClick(employee)}
                              className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-600"
                              title="Verify Employee (SMS, WhatsApp, Email)"
                            >
                              <ShieldCheck className="w-5 h-5" />
                            </button>
                          )}
                          {permissions.canUpdateEmployee && !noDepartments && (
                            <button
                              onClick={() => handleOpenUpdateModal(employee)}
                              className="inline-flex items-center gap-1 px-2 py-1 text-sm font-medium text-yellow-600 dark:text-yellow-400 hover:text-yellow-800 dark:hover:text-yellow-600 border border-yellow-200 dark:border-yellow-700 rounded-md"
                              title="Edit Employee"
                            >
                              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                />
                              </svg>
                              <span>Edit</span>
                            </button>
                          )}
                          {permissions.canDeleteEmployee && !employee.isDeleted && employee.status !== 'deleted' && (
                            <button
                              onClick={() => handleDeleteEmployee(employee)}
                              className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-600"
                              title="Delete Employee"
                            >
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5-3h4m-6 0a1 1 0 011-1h4a1 1 0 011 1m-6 0H5m6 4v8m4-8v8"
                                />
                              </svg>
                            </button>
                          )}
                          {permissions.canUpdateEmployee && (
                            <button
                              onClick={() => handleOpenAssignRole(employee)}
                              className="text-purple-600 dark:text-purple-400 hover:text-purple-800 dark:hover:text-purple-600"
                              title="Assign Role"
                            >
                              <svg
                                className="w-5 h-5"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                                />
                              </svg>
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
        {activeTab !== 'invited' && totalCount > 0 && (
          <Pagination
            currentPage={currentPage}
            total={totalCount}
            pageSize={pageSize}
            onPageChange={(page) => fetchEmployees({ shelterId: selectedShelterId || undefined, departmentId: selectedDepartmentId ? Number(selectedDepartmentId) : undefined, search: searchQuery || undefined, mobile: mobileSearchQuery || undefined, phone: mobileSearchQuery || undefined, isDeleted: activeTab === 'deleted', page })}
          />
        )}
      </div>

      {/* Add Employee Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title="Add New Employee"
        description="Fill in the details to add a new employee"
        maxWidth="xl"
        accent="blue"
        footer={
          <div className="flex justify-end gap-3">
            <button
              type="button"
              form="add-employee-form"
              onClick={handleCloseModal}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-employee-form"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {isSubmitting && (
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              )}
              {isSubmitting ? 'Creating…' : 'Create Employee'}
            </button>
          </div>
        }
      >
        <form id="add-employee-form" onSubmit={handleSubmit}>

          {/* ── Company (admin only) ── */}
          {user?.role === 'admin' && (
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Company <span className="text-red-500">*</span>
              </label>
              <CompanyDropdown
                value={modalCompanyId}
                onChange={(company) => {
                  setModalCompanyId(company?.id || '');
                  setModalShelterId('');
                  setFormData((prev) => ({ ...prev, department: '' }));
                  setDepartments([]);
                }}
                placeholder="Select company"
              />
            </div>
          )}

          {/* ── Facility (admin/company/shelter) ── */}
          <div className="mb-4">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Facility <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={modalShelterId}
              onChange={async (e) => {
                const val = e.target.value;
                setModalShelterId(val);
                setFormData((prev) => ({ ...prev, department: '' }));
                setDepartments([]);
                if (val) await fetchDepartments(val);
              }}
              disabled={user?.role === 'admin' && !modalCompanyId}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <option value="" disabled>
                {user?.role === 'admin' && !modalCompanyId ? 'Select company first' : 'Select facility'}
              </option>
              {shelters
                .filter((s) => !modalCompanyId || s.organisationId === modalCompanyId)
                .map((s) => (
                  <option key={s._id} value={s._id}>{s.name}</option>
                ))}
            </select>
          </div>

          {/* ── Section: Personal Info ── */}
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Personal Info</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 mb-5">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={addName.first}
                onChange={(e) => {
                  const first = filterNumbersFromName(e.target.value);
                  setAddName((prev) => ({ ...prev, first }));
                  setFormData((prev) => ({ ...prev, fullName: `${first} ${addName.last}`.trim() }));
                }}
                placeholder="e.g., John"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Last Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={addName.last}
                onChange={(e) => {
                  const last = filterNumbersFromName(e.target.value);
                  setAddName((prev) => ({ ...prev, last }));
                  setFormData((prev) => ({ ...prev, fullName: `${addName.first} ${last}`.trim() }));
                }}
                placeholder="e.g., Doe"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Gender <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={formData.sex ?? 0}
                onChange={(e) => setFormData({ ...formData, sex: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
              >
                <option value={0}>Male</option>
                <option value={1}>Female</option>
              </select>
            </div>
          </div>

          {/* ── Section: Contact ── */}
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Contact</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-4 mb-5">
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Email <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="john.doe@example.com"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Phone <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2">
                <SearchablePhoneDropdown
                  value={addPhoneCode}
                  onChange={(code) => setAddPhoneCode(code)}
                />
                <input
                  type="text"
                  required
                  value={formData.phone}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                    setFormData({ ...formData, phone: digits });
                  }}
                  placeholder="Enter phone number"
                  className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                />
              </div>
              {formData.phone && formData.phone.length !== 10 && (
                <p className="mt-1 text-xs text-red-500 font-medium font-sans">Phone number must be exactly 10 digits</p>
              )}
            </div>
          </div>

          {/* ── Section: Assignment ── */}
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Assignment</p>
          <div className="grid  gap-x-4 gap-y-4 mb-5">

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Department <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                disabled={user?.role === 'admin' && !modalShelterId}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <option value="" disabled>
                  {user?.role === 'admin' && !modalShelterId ? 'Select' : 'Select department'}
                </option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id.toString()}>{dept.name}</option>
                ))}
              </select>
            </div>
          </div>

          {/* ── Section: Role Assignment (team_member/shelter with role permissions) ── */}
          {permissions.canManageRoles && roles.length > 0 && (
            <>
              <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Role Assignment</p>
              <div className="mb-5">
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Assign Role <span className="text-gray-400 text-xs font-normal">(optional)</span>
                </label>
                <select
                  value={formData.customRole ?? ''}
                  onChange={(e) => setFormData({ ...formData, customRole: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                >
                  <option value="">No role assigned</option>
                  {roles.map((role) => (
                    <option key={role.id} value={role.name}>{role.name}</option>
                  ))}
                </select>
              </div>
            </>
          )}

          {/* ── Section: Security ── */}
          <p className="text-xs font-semibold uppercase tracking-widest text-gray-400 dark:text-gray-500 mb-3">Security</p>
          <div className="mb-2">
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Password <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  const newPassword = generateSecurePassword(16);
                  setFormData({ ...formData, password: newPassword });
                  setAddPasswordValidation(validatePasswordStrength(newPassword));
                  toast.success('Secure password generated!');
                }}
                className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 font-medium flex items-center gap-1"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Generate Password
              </button>
            </div>
            <input
              type={user?.role === 'admin' || user?.role === 'shelter' ? 'text' : 'password'}
              required
              value={formData.password}
              onChange={(e) => {
                setFormData({ ...formData, password: e.target.value });
                setAddPasswordValidation(e.target.value ? validatePasswordStrength(e.target.value) : null);
              }}
              placeholder="Enter secure password or click 'Generate Password'"
              className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:border-transparent outline-none transition ${addPasswordValidation && !addPasswordValidation.isValid
                ? 'border-red-500 focus:ring-red-500'
                : addPasswordValidation?.isValid
                  ? 'border-green-500 focus:ring-green-500'
                  : 'border-gray-300 dark:border-gray-600 focus:ring-blue-500'
                }`}
            />
            {addPasswordValidation && (
              <div className="mt-2 space-y-1">
                {addPasswordValidation.isValid ? (
                  <p className={`text-xs font-medium flex items-center gap-1 ${addPasswordValidation.strength === 'strong' ? 'text-green-600 dark:text-green-400' : 'text-yellow-600 dark:text-yellow-400'}`}>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    {addPasswordValidation.strength === 'strong' ? 'Strong password' : 'Password meets all requirements'}
                  </p>
                ) : (
                  <ul className="space-y-0.5">
                    {addPasswordValidation.errors.map((err, i) => (
                      <li key={i} className="text-xs text-red-600 dark:text-red-400 flex items-start gap-1">
                        <svg className="w-3.5 h-3.5 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                        {err}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

        </form>
      </Modal>

      {/* Update Password Modal */}
      <Modal
        isOpen={isPasswordModalOpen}
        onClose={handleClosePasswordModal}
        title="Update Employee Password"
        description={`Update password for ${selectedEmployee?.fullName || ''}`}
      >
        <form onSubmit={handleUpdatePassword} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                New Password <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => {
                  const newPassword = generateSecurePassword(16);
                  setPasswordData({ password: newPassword });
                  const validation = validatePasswordStrength(newPassword);
                  setUpdatePasswordValidation(validation);
                  toast.success('Secure password generated!');
                }}
                className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-600 font-medium flex items-center gap-1"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
                Generate Password
              </button>
            </div>
            <input
              type={user?.role === 'admin' ? 'text' : 'password'}
              required
              value={passwordData.password}
              onChange={(e) => {
                setPasswordData({ password: e.target.value });
                // Real-time validation
                if (e.target.value) {
                  const validation = validatePasswordStrength(e.target.value);
                  setUpdatePasswordValidation(validation);
                } else {
                  setUpdatePasswordValidation(null);
                }
              }}
              placeholder="Enter new password or click 'Generate Password'"
              className={`w-full px-3 py-2 border rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:border-transparent outline-none ${updatePasswordValidation && !updatePasswordValidation.isValid
                ? 'border-red-500 dark:border-red-500 focus:ring-red-500'
                : updatePasswordValidation?.isValid
                  ? 'border-green-500 dark:border-green-500 focus:ring-green-500'
                  : 'border-gray-300 dark:border-gray-600 focus:ring-blue-500'
                }`}
            />
            {updatePasswordValidation && (
              <div className="mt-2 space-y-1">
                {updatePasswordValidation.isValid ? (
                  <p className={`text-xs font-medium flex items-center gap-1 ${updatePasswordValidation.strength === 'strong' ? 'text-green-600 dark:text-green-400' : 'text-yellow-600 dark:text-yellow-400'}`}>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    {updatePasswordValidation.strength === 'strong' ? 'Strong password' : 'Password meets all requirements'}
                  </p>
                ) : (
                  <ul className="space-y-0.5">
                    {updatePasswordValidation.errors.map((err, i) => (
                      <li key={i} className="text-xs text-red-600 dark:text-red-400 flex items-start gap-1">
                        <svg className="w-3.5 h-3.5 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                        {err}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={handleClosePasswordModal}
              disabled={isUpdatingPassword}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUpdatingPassword}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isUpdatingPassword ? (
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
                'Update Password'
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Update Employee Modal */}
      <Modal
        isOpen={isUpdateModalOpen}
        onClose={handleCloseUpdateModal}
        title="Update Employee"
        description={`Update details for ${selectedEmployee?.fullName || ''}`}
      >
        <form onSubmit={handleUpdateEmployee} className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={updateName.first}
                onChange={(e) => {
                  const first = filterNumbersFromName(e.target.value);
                  setUpdateName((prev) => ({ ...prev, first }));
                  setUpdateFormData((prev) => ({ ...prev, fullName: `${first} ${updateName.last}`.trim() }));
                }}
                placeholder="e.g., John"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Last Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={updateName.last}
                onChange={(e) => {
                  const last = filterNumbersFromName(e.target.value);
                  setUpdateName((prev) => ({ ...prev, last }));
                  setUpdateFormData((prev) => ({ ...prev, fullName: `${updateName.first} ${last}`.trim() }));
                }}
                placeholder="e.g., Doe"
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Email <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              required
              value={updateFormData.email}
              onChange={(e) => setUpdateFormData({ ...updateFormData, email: e.target.value })}
              placeholder="john.doe@example.com"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Phone <span className="text-red-500">*</span>
            </label>
            <div className="flex gap-2">
              <SearchablePhoneDropdown
                value={editPhoneCode}
                onChange={(code) => setEditPhoneCode(code)}
              />
              <input
                type="text"
                required
                value={updateFormData.phone}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                  setUpdateFormData({ ...updateFormData, phone: digits });
                }}
                placeholder="Enter phone number"
                className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
              />
            </div>
            {updateFormData.phone && updateFormData.phone.length !== 10 && (
              <p className="mt-1 text-xs text-red-500 font-medium font-sans">Phone number must be exactly 10 digits</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Department <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={updateFormData.department}
              onChange={(e) => setUpdateFormData({ ...updateFormData, department: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            >
              <option value="" disabled>
                Select department
              </option>
              {departments.map((dept) => (
                <option key={dept.id} value={dept.id.toString()}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Sex <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={updateFormData.sex}
              onChange={(e) => setUpdateFormData({ ...updateFormData, sex: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            >
              <option value={0}>Male</option>
              <option value={1}>Female</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Is Active <span className="text-red-500">*</span>
            </label>
            <select
              required
              value={updateFormData.isActive ? 'true' : 'false'}
              onChange={(e) => setUpdateFormData({ ...updateFormData, isActive: e.target.value === 'true' })}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                Password (leave blank to keep current password)
              </label>
              <button
                type="button"
                onClick={() => {
                  const newPassword = generateSecurePassword(16);
                  setUpdateFormData({ ...updateFormData, password: newPassword });
                  const validation = validatePasswordStrength(newPassword);
                  setUpdateEmployeePasswordValidation(validation);
                  toast.success('Secure password generated!');
                }}
                className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-600 font-medium flex items-center gap-1"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
                Generate Password
              </button>
            </div>
            <input
              type={user?.role === 'admin' || user?.role === 'shelter' ? 'text' : 'password'}
              value={updateFormData.password}
              onChange={(e) => {
                setUpdateFormData({ ...updateFormData, password: e.target.value });
                // Real-time validation (only if password is provided)
                if (e.target.value) {
                  const validation = validatePasswordStrength(e.target.value);
                  setUpdateEmployeePasswordValidation(validation);
                } else {
                  setUpdateEmployeePasswordValidation(null);
                }
              }}
              placeholder="Enter new password (optional) or click 'Generate Password'"
              className={`w-full px-3 py-2 border rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:border-transparent outline-none ${updateEmployeePasswordValidation && !updateEmployeePasswordValidation.isValid
                ? 'border-red-500 dark:border-red-500 focus:ring-red-500'
                : updateEmployeePasswordValidation?.isValid
                  ? 'border-green-500 dark:border-green-500 focus:ring-green-500'
                  : 'border-gray-300 dark:border-gray-600 focus:ring-blue-500'
                }`}
            />
            {updateEmployeePasswordValidation && (
              <div className="mt-2 space-y-1">
                {updateEmployeePasswordValidation.isValid ? (
                  <p className={`text-xs font-medium flex items-center gap-1 ${updateEmployeePasswordValidation.strength === 'strong' ? 'text-green-600 dark:text-green-400' : 'text-yellow-600 dark:text-yellow-400'}`}>
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    {updateEmployeePasswordValidation.strength === 'strong' ? 'Strong password' : 'Password meets all requirements'}
                  </p>
                ) : (
                  <ul className="space-y-0.5">
                    {updateEmployeePasswordValidation.errors.map((err, i) => (
                      <li key={i} className="text-xs text-red-600 dark:text-red-400 flex items-start gap-1">
                        <svg className="w-3.5 h-3.5 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                        {err}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button
              type="button"
              onClick={handleCloseUpdateModal}
              disabled={isUpdatingEmployee}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isUpdatingEmployee}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isUpdatingEmployee ? 'Updating...' : 'Update Employee'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Assign Role Modal */}
      <Modal
        isOpen={isAssignRoleOpen}
        onClose={handleCloseAssignRole}
        title={assignRoleEmployee ? `Assign Role — ${assignRoleEmployee.fullName}` : 'Assign Role'}
        description="Select a role to assign to this employee, or clear to remove their current role."
        maxWidth="md"
        accent="blue"
        footer={
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={handleCloseAssignRole}
              disabled={isAssigningRole}
              className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveAssignRole}
              disabled={isAssigningRole || !assignRoleValue}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-purple-600 hover:bg-purple-700 text-white rounded-lg transition-colors disabled:opacity-50 shadow-sm"
            >
              {isAssigningRole && (
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              )}
              {isAssigningRole ? 'Saving…' : 'Save Role'}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          {/* Current role badge */}
          {assignRoleEmployee?.customRole && (
            <div className="flex items-center gap-2 p-3 bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800 rounded-lg">
              <svg className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              <span className="text-sm text-purple-700 dark:text-purple-300">
                Current role: <span className="font-semibold">{assignRoleEmployee.customRole}</span>
              </span>
            </div>
          )}

          {/* Role dropdown */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Role <span className="text-red-500">*</span>
            </label>
            <select
              value={assignRoleValue}
              onChange={(e) => setAssignRoleValue(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition"
            >
              <option value="" disabled>— Select a role —</option>
              {roles.map((r) => (
                <option key={r.id} value={r.name}>{r.name}</option>
              ))}
            </select>
            {roles.length === 0 && (
              <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                No roles found. Create roles in Roles &amp; Permissions first.
              </p>
            )}
          </div>
        </div>
      </Modal>

      {/* Invite Employee Modal */}
      <Modal
        isOpen={isInviteModalOpen}
        onClose={() => {
          setIsInviteModalOpen(false);
          setInviteForm({ firstName: '', lastName: '', email: '' });
        }}
        title="Invite Employee"
        description="Enter the employee details to send an invitation"
        maxWidth="md"
      >
        <form onSubmit={handleInviteSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={inviteForm.firstName}
                onChange={(e) => setInviteForm({ ...inviteForm, firstName: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Last Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={inviteForm.lastName}
                onChange={(e) => setInviteForm({ ...inviteForm, lastName: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Email <span className="text-red-500">*</span>
            </label>
            <input
              type="email"
              required
              value={inviteForm.email}
              onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={() => {
                setIsInviteModalOpen(false);
                setInviteForm({ firstName: '', lastName: '', email: '' });
              }}
              disabled={isInviteSubmitting}
              className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isInviteSubmitting}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isInviteSubmitting ? 'Inviting...' : 'Invite'}
            </button>
          </div>
        </form>
      </Modal>

      <VerificationWizardModal
        isOpen={isVerifyModalOpen}
        onClose={() => {
          setIsVerifyModalOpen(false);
          setEmployeeToVerify(null);
        }}
        subject={employeeToVerify}
        targetType="employee"
        onVerificationComplete={async () => {
          if (activeTab === 'invited') {
            await fetchInvitations();
          } else {
            await fetchEmployees({
              shelterId: selectedShelterId || undefined,
              departmentId: selectedDepartmentId ? Number(selectedDepartmentId) : undefined,
              search: searchQuery || undefined,
              isDeleted: activeTab === 'deleted',
            });
          }
        }}
      />

      {/* Review Invitation Dialog */}
      {selectedInvitation && (
        <ReviewInvitationDialog
          invitation={selectedInvitation}
          open={isReviewOpen}
          onOpenChange={setIsReviewOpen}
          onDone={() => {
            fetchInvitations();
            // Also refresh employee list just in case
            fetchEmployees({
              shelterId: selectedShelterId || undefined,
              departmentId: selectedDepartmentId ? Number(selectedDepartmentId) : undefined,
              isDeleted: false,
              page: 1
            });
          }}
        />
      )}
    </div>
  );
}
