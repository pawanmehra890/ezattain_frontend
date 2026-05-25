'use client';

import { useState, useEffect } from 'react';
import { SortableHeader, SortOrder } from '@/components/SortableHeader';
import { useSearchParams } from 'next/navigation';
import { getAnnouncements, createAnnouncement, deleteAnnouncement, Announcement } from '@/lib/api/announcements';
import { getActiveEmployeeEmails, getEmployees, getMe } from '@/lib/api/employees';
import { getShelters, getShelterById, getCurrentShelter, type Shelter } from '@/lib/api/shelters';
import { getAllClients } from '@/lib/api/clients';
import { toast } from 'react-hot-toast';
import { useAuth } from '@/contexts/AuthContext';
import { useTimezone } from '@/hooks/useTimezone';
import { formatFullDateTimeInTimezone, formatFilenameTimestamp, formatDateTimeMMDDYYYYHHmmInTimezone } from '@/lib/utils/timezone';
import { getPermissions } from '@/lib/permissions';
import { setupPDFHeader, addPDFFooter } from '@/lib/utils/pdfHelpers';
import Pagination from '@/components/Pagination';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import moment from 'moment';
import Modal from '@/components/Modal';
import CompanyDropdown from '@/components/CompanyDropdown';
import type { Company } from '@/lib/api/companies';

interface Recipient {
  id: string;
  name: string;
  email: string;
  type: 'client' | 'employee';
}

export default function AnnouncementsPage() {
  const { user } = useAuth();
  const timezone = useTimezone();
  const permissions = getPermissions(user);
  const searchParams = useSearchParams();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [isExportingPDF, setIsExportingPDF] = useState(false);
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [shelters, setShelters] = useState<Shelter[]>([]); // New state for shelters
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formData, setFormData] = useState({
    subject: '',
    message: '',
    selectedRecipients: [] as string[], // Array of emails
    selectedShelterId: '', // New field for shelter selection
  });
  const [sending, setSending] = useState(false);
  const [recipientView, setRecipientView] = useState<'client' | 'employee'>('client');
  const [viewRecipientsModalOpen, setViewRecipientsModalOpen] = useState(false);
  const [viewRecipientsList, setViewRecipientsList] = useState<string[]>([]);

  // View Announcement Details State
  const [viewAnnouncement, setViewAnnouncement] = useState<Announcement | null>(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);

  const handleViewAnnouncement = (announcement: Announcement) => {
    setViewAnnouncement(announcement);
    setIsViewModalOpen(true);
  };

  // Pagination state
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 15,
    total: 0,
    totalPages: 1,
  });

  // Date filter states
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  // Shelter filter state — initialised empty; synced from user once auth context loads
  const [selectedShelterId, setSelectedShelterId] = useState<string>('');
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [selectedShelterDetails, setSelectedShelterDetails] = useState<Shelter | null>(null);

  const isAdmin = user?.role === 'admin';
  const isShelter = user?.role === 'shelter';
  const isStaff = user?.role === 'staff';
  const isCompany = user?.role === 'company';

  // Tracks whether the initial shelterId has been resolved from the auth context
  const [shelterIdReady, setShelterIdReady] = useState(false);

  // Once user loads, set selectedShelterId and mark as ready
  useEffect(() => {
    if (!user) return; // auth context not loaded yet
    if (!isAdmin && (isShelter || isStaff) && user.shelterId) {
      setSelectedShelterId(user.shelterId);
    }
    setShelterIdReady(true);
  }, [user?.role, user?.shelterId]);

  // Auto-open create modal when navigated with ?create=true
  useEffect(() => {
    if (searchParams.get('create') === 'true') {
      setIsModalOpen(true);
    }
  }, [searchParams]);

  const [sortBy, setSortBy] = useState<string>('createdAt');
  const [sortOrder, setSortOrder] = useState<SortOrder>('DESC');

  const handleSort = (field: string, order: SortOrder) => {
    setSortBy(field);
    setSortOrder(order);
    fetchData(field, order);
  };

  const handleSearch = () => { fetchData(); };

  const fetchData = async (sortByOverride?: string, sortOrderOverride?: 'ASC' | 'DESC') => {
    setLoading(true);
    try {
      // Fetch Announcements
      const announcementsResponse = await getAnnouncements({
        page: pagination.page,
        limit: pagination.limit,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        shelterId: selectedShelterId || undefined,
        sortBy: sortByOverride ?? sortBy,
        sortOrder: sortOrderOverride ?? sortOrder,
      });
      if (announcementsResponse.data) {
        setAnnouncements(announcementsResponse.data.data);
        setPagination(announcementsResponse.data.pagination);
      }

      // Fetch potential recipients and shelters (if Admin)
      const userIsAdmin = user?.role === 'admin';
      const getShelterIdForUser = (): string | undefined => {
        if (userIsAdmin) return selectedShelterId || undefined;
        if (user?.role === 'company') return selectedShelterId || undefined;
        const sid = user?.shelterId;
        if (typeof sid === 'string') return sid;
        if (sid && typeof sid === 'object' && (sid as { _id?: string })._id) return (sid as { _id: string })._id;
        return undefined;
      };
      let shelterIdForEmployees = getShelterIdForUser();

      // For employee/staff: if no shelterId on user, fetch from profile
      if (!shelterIdForEmployees && (user?.role === 'employee' || user?.role === 'staff')) {
        try {
          const meRes = await getMe();
          const emp = meRes.data as any;
          if (emp?.shelterId) {
            shelterIdForEmployees = typeof emp.shelterId === 'string' ? emp.shelterId : emp.shelterId?._id;
          }
        } catch (_) { /* ignore */ }
      }

      // Build named parallel fetches to avoid fragile index arithmetic
      const [employeesRes, clientsRes, sheltersRes] = await Promise.all([
        // Employees: admin with shelter selected → active-emails; shelter/employee/staff → getEmployees
        userIsAdmin && shelterIdForEmployees
          ? getActiveEmployeeEmails(shelterIdForEmployees)
          : (shelterIdForEmployees && (user?.role === 'shelter' || user?.role === 'employee' || user?.role === 'staff'))
            ? getEmployees({ shelterId: shelterIdForEmployees })
            : Promise.resolve(null),
        // Clients: only admin and shelter roles have access
        (userIsAdmin || user?.role === 'shelter')
          ? getAllClients().catch(() => ({ data: [] }))
          : Promise.resolve({ data: [] }),
        // Shelters list: admin/company/staff/employee can load shelters for the dropdown
        (userIsAdmin || user?.role === 'company' || user?.role === 'staff' || user?.role === 'employee')
          ? getShelters({ noPagination: true })
          : Promise.resolve(null),
      ]);

      if (sheltersRes?.data?.data) {
        const shelterPayload = sheltersRes.data.data;
        const shelterArr: Shelter[] = Array.isArray(shelterPayload)
          ? shelterPayload
          : Array.isArray((shelterPayload as any)?.data)
            ? (shelterPayload as any).data
            : [];
        setShelters(shelterArr);
      }

      const loadedRecipients: Recipient[] = [];

      if (employeesRes?.data) {
        const empData = employeesRes.data as any;
        // active-emails API returns { employees: [...] }; getEmployees returns { data: [...] }
        const empList = empData?.employees || (Array.isArray(empData?.data) ? empData.data : [empData?.data].filter(Boolean));
        if (Array.isArray(empList)) {
          empList.forEach((emp: { _id?: string; email: string; fullName?: string }) => {
            if (emp?.email) {
              loadedRecipients.push({
                id: emp._id || emp.email,
                name: emp.fullName || emp.email,
                email: emp.email,
                type: 'employee',
              });
            }
          });
        }
      }

      if (clientsRes?.data) {
        (clientsRes.data as any[]).forEach((client: any) => {
          if (client?.email) {
            loadedRecipients.push({
              id: client._id || client.email,
              name: `${client.firstName} ${client.lastName}`.trim() || client.email,
              email: client.email,
              type: 'client',
            });
          }
        });
      }

      setRecipients(loadedRecipients);

    } catch (error) {
      console.error('Failed to fetch data', error);
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!shelterIdReady) return; // wait until shelterId is resolved from auth context
    fetchData();
  }, [shelterIdReady, pagination.page, pagination.limit, startDate, endDate, selectedShelterId]);

  // Fetch full shelter details when a shelter is selected (for PDF header)
  useEffect(() => {
    if (!selectedShelterId) {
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

  const handleShelterChange = async (shelterId: string) => {
    setFormData(prev => ({ ...prev, selectedShelterId: shelterId, selectedRecipients: [] }));
    setRecipientView('employee');

    if (!shelterId) {
      // Clear employees when no shelter selected - keep clients only
      setRecipients(prev => prev.filter(r => r.type === 'client'));
      return;
    }

    try {
      // Admin: call /api/employees/active-emails?shelterId=XXX when shelter is selected
      const employeesRes = await getActiveEmployeeEmails(shelterId);
      const newRecipients: Recipient[] = [];
      const existingClients = recipients.filter(r => r.type === 'client');

      if (employeesRes.data?.employees && Array.isArray(employeesRes.data.employees)) {
        employeesRes.data.employees.forEach((emp: { email: string; fullName: string }) => {
          if (emp.email) {
            newRecipients.push({
              id: emp.email,
              name: emp.fullName || emp.email,
              email: emp.email,
              type: 'employee',
            });
          }
        });
      }
      setRecipients([...existingClients, ...newRecipients]);

    } catch (err) {
      console.error("Failed to fetch shelter employees", err);
      toast.error("Failed to load employees for shelter");
    }
  };

  const handleOpenModal = () => {
    setFormData({
      subject: '',
      message: '',
      selectedRecipients: [],
      selectedShelterId: '',
    });
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setFormData({
      subject: '',
      message: '',
      selectedRecipients: [],
      selectedShelterId: '',
    });
  };

  const handleRecipientToggle = (email: string) => {
    setFormData((prev) => ({
      ...prev,
      selectedRecipients: prev.selectedRecipients.includes(email)
        ? prev.selectedRecipients.filter((e) => e !== email)
        : [...prev.selectedRecipients, email],
    }));
  };

  const handleSelectAll = (type: 'client' | 'employee' | 'all') => {
    let emailsToSelect: string[] = [];

    if (type === 'all') {
      emailsToSelect = recipients.map(r => r.email);
    } else {
      emailsToSelect = recipients.filter(r => r.type === type).map(r => r.email);
    }

    // If all of this type are already selected, deselect them. Otherwise, select them.
    const allSelected = emailsToSelect.every(email => formData.selectedRecipients.includes(email));

    setFormData(prev => ({
      ...prev,
      selectedRecipients: allSelected
        ? prev.selectedRecipients.filter(email => !emailsToSelect.includes(email))
        : [...new Set([...prev.selectedRecipients, ...emailsToSelect])]
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate all required fields
    if (!formData.subject.trim()) {
      toast.error('Subject is required');
      return;
    }

    if (!formData.message.trim()) {
      toast.error('Message is required');
      return;
    }

    // If Shelter selected and NO recipients selected, auto-select ALL employees of that shelter
    let finalRecipients = [...formData.selectedRecipients];

    if (user?.role === 'admin' && formData.selectedShelterId && recipientView === 'employee' && finalRecipients.length === 0) {
      // Get all employee emails currently in the list (which are already filtered by shelter)
      const allShelterEmployeeEmails = recipients
        .filter(r => r.type === 'employee')
        .map(r => r.email);

      if (allShelterEmployeeEmails.length > 0) {
        finalRecipients = allShelterEmployeeEmails;
        // toast.success(`Auto-selected all ${finalRecipients.length} employees of the shelter.`);
      } else {
        toast.error('No employees found in this shelter to send to.');
        return;
      }
    } else if (finalRecipients.length === 0) {
      toast.error('Please select at least one recipient');
      return;
    }

    setSending(true);

    try {
      const response = await createAnnouncement({
        subject: formData.subject,
        message: formData.message,
        emails: finalRecipients,
      });

      if (response.error) {
        toast.error(response.error);
      } else {
        toast.success('Announcement sent successfully!');
        handleCloseModal();
        fetchData(); // Refresh list
      }
    } catch (error) {
      toast.error('An error occurred while sending the announcement.');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this announcement?')) return;

    try {
      const response = await deleteAnnouncement(id);
      if (response.data?.success) {
        toast.success('Announcement deleted');
        fetchData();
      } else {
        toast.error(response.error || 'Failed to delete');
      }
    } catch (error) {
      toast.error('Failed to delete announcement');
    }
  };

  const handleViewRecipients = (emails: string[]) => {
    setViewRecipientsList(emails);
    setViewRecipientsModalOpen(true);
  };



  const formatDate = (dateString: string) => {
    return formatDateTimeMMDDYYYYHHmmInTimezone(dateString, timezone);
  };

  const handleExportPDF = async () => {
    try {
      setIsExportingPDF(true);
      toast.loading('Generating PDF...', { id: 'pdf-export' });

      if (announcements.length === 0) {
        toast.error('No announcements to export', { id: 'pdf-export' });
        setIsExportingPDF(false);
        return;
      }

      const doc = new jsPDF('portrait', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();

      const generatedByName = user?.name || 'Admin';

      let employeeShelterLogo: string | null = null;
      let employeeOrganisationLogo: string | null = null;
      let employeeOrganisationName: string | null = null;
      if (user?.role === 'employee' || user?.role === 'staff') {
        try {
          const employeeProfileResponse = await getMe();
          if (employeeProfileResponse.data?.shelterId && typeof employeeProfileResponse.data.shelterId === 'object') {
            const shelterId = employeeProfileResponse.data.shelterId as any;
            employeeShelterLogo = shelterId.logo || null;
            employeeOrganisationLogo = shelterId.organisationId?.logo || null;
            employeeOrganisationName = shelterId.organisationId?.name || null;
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
        reportTitle: 'Announcements Report',
        pageWidth,
        pageHeight,
        headerY: 30,
        hideAdminLogo: true,
        useShelterLogoOnLeft: user?.role === 'shelter' || user?.role === 'employee' || user?.role === 'staff',
        customLeftLogo: adminOrganisationLogo || employeeOrganisationLogo || shelterUserLogo || null,
        customRightLogo: adminShelterLogo || employeeShelterLogo || shelterUserLogo || adminOrganisationLogo || null,
        customOrganisationName: adminOrganisationName || employeeOrganisationName || shelterOrganisationName || null,
        selectedShelterId: selectedShelterId || undefined,
        customShelter: selectedShelterDetails || shelterUserDetails || undefined,
      });

      // Get organization name for footer
      const organizationName = user?.role === 'admin'
        ? 'Ezattain'
        : (currentShelter?.name || 'Ezattain');

      // Fetch all announcements for PDF (bypass pagination)
      const allAnnouncementsResponse = await getAnnouncements({
        page: 1,
        limit: 10000,
        ...(selectedShelterId && { shelterId: selectedShelterId }),
        ...(startDate && { startDate }),
        ...(endDate && { endDate }),
      });
      const allAnnouncements = allAnnouncementsResponse.data?.data ?? announcements;

      // Report details - small text, right-aligned (same as attendance)
      const rightMargin = 10;
      let yPos = headerYPos;
      doc.setFontSize(8);
      doc.setFont('helvetica', 'normal');

      doc.text(`Report type: Announcements Report`, pageWidth - rightMargin - doc.getTextWidth(`Report type: Announcements Report`), yPos);
      yPos += 5;

      if (startDate || endDate) {
        const dateRangeText = `Date Range: ${startDate || 'Start'} to ${endDate || 'Present'}`;
        doc.text(dateRangeText, pageWidth - rightMargin - doc.getTextWidth(dateRangeText), yPos);
        yPos += 5;
      }

      doc.text(`Total Records: ${allAnnouncements.length}`, pageWidth - rightMargin - doc.getTextWidth(`Total Records: ${allAnnouncements.length}`), yPos);
      yPos += 5;

      const generatedText = `Generated: ${formatFullDateTimeInTimezone(new Date(), timezone)}`;
      doc.text(generatedText, pageWidth - rightMargin - doc.getTextWidth(generatedText), yPos);
      yPos += 5;

      doc.text(`Generated by: ${generatedByName}`, pageWidth - rightMargin - doc.getTextWidth(`Generated by: ${generatedByName}`), yPos);
      yPos += 8;

      const isAdmin = user?.role === 'admin';

      const getShelterName = (announcement: Announcement) => {
        if (announcement.shelterName) return announcement.shelterName;
        if (typeof announcement.shelterId === 'object' && announcement.shelterId?.name) {
          return announcement.shelterId.name;
        }
        return '-';
      };

      const tableData = allAnnouncements.map((announcement, index) => {
        const createdBy = typeof announcement.createdBy === 'object' && announcement.createdBy?.name ? announcement.createdBy.name : '-';

        const row: any[] = [
          index + 1,
          formatDate(announcement.createdAt),
          announcement.subject,
        ];

        row.push(
          announcement.message,
          createdBy,
        );

        return row;
      });

      const headers: string[] = ['S. No', 'Date & Time', 'Subject'];
      headers.push('Message', 'Created By');

      // Table spans full page width with 10mm margins on each side
      const pageMargin = 10;
      const maxTableWidth = pageWidth - pageMargin * 2;
      const rawWidths = [15, 35, 35, 60, 25]; // S.No, Date, Subject, Message, Created By
      const rawSum = rawWidths.reduce((a, b) => a + b, 0);
      const scale = maxTableWidth / rawSum;
      const colWidths = rawWidths.map((w) => Math.round(w * scale * 10) / 10);
      const equalMargin = pageMargin;
      const tableFontSize = 7;

      const columnStyles: Record<number, { cellWidth: number; halign: 'left' | 'center' }> = {};
      colWidths.forEach((w, i) => {
        columnStyles[i] = {
          cellWidth: w,
          halign: (i === 0 ? 'center' : 'left') as 'left' | 'center',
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

      // Add Footer with column format
      addPDFFooter(doc, {
        organizationName,
        reportType: 'Announcements Report',
        format: 'column',
      });

      const fileName = `announcements-report-${formatFilenameTimestamp(new Date(), timezone)}.pdf`;
      doc.save(fileName);

      toast.success('PDF exported successfully!', { id: 'pdf-export' });
    } catch (error) {
      console.error('Error exporting PDF:', error);
      toast.error('Failed to export PDF', { id: 'pdf-export' });
    } finally {
      setIsExportingPDF(false);
    }
  };

  const sortAnnouncements = (items: typeof announcements, direction: 'asc' | 'desc' = 'desc') => {
    return [...items].sort((a, b) => {
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      if (!aTime && !bTime) return 0;
      if (!aTime) return 1;
      if (!bTime) return -1;
      return direction === 'desc' ? bTime - aTime : aTime - bTime;
    });
  };

  return (
    <div>
      {/* Page Heading + Action Buttons */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-1">Announcements</h1>
          <p className="text-gray-600 dark:text-gray-400">Create and send announcements via email</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handleExportPDF}
            disabled={isExportingPDF || announcements.length === 0 || (user?.role === 'admin' && !selectedShelterId)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 hover:bg-green-700 text-white font-medium rounded-md transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            title={user?.role === 'admin' && !selectedShelterId ? 'Please select a shelter first' : ''}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            {isExportingPDF ? 'Generating…' : 'Generate Report'}
          </button>
          {permissions.canAddAnnouncement && (
            <button
              onClick={handleOpenModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-white font-medium rounded-md transition-colors cursor-pointer"
              style={{ backgroundColor: 'var(--tw-sidebar-primary)' }}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Create Announcement
            </button>
          )}
        </div>
      </div>

      {/* Filters Section */}
      <div className="mb-6">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1 min-w-[140px]">
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setPagination(prev => ({ ...prev, page: 1 }));
              }}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
          </div>

          <div className="flex-1 min-w-[140px]">
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => {
                setEndDate(e.target.value);
                setPagination(prev => ({ ...prev, page: 1 }));
              }}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            />
          </div>

          <div className="flex-1 min-w-[160px]">
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Company
            </label>
            <CompanyDropdown
              value={selectedCompany?.id}
              onChange={setSelectedCompany}
              placeholder="Select a company"
              className="w-full"
            />
          </div>
          <div className="flex-1 min-w-[160px]">
            <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
              Facility
            </label>
            <select
              value={selectedShelterId}
              onChange={(e) => {
                setSelectedShelterId(e.target.value);
                setPagination(prev => ({ ...prev, page: 1 }));
              }}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none"
            >
              <option value="">All Facilities</option>
              {shelters.map((shelter) => (
                <option key={shelter._id} value={shelter._id}>
                  {shelter.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <button
              onClick={() => {
                setStartDate('');
                setEndDate('');
                // Admin/company clear facility filter; shelter/staff keep their own shelterId
                setSelectedShelterId(isAdmin || isCompany ? '' : (user?.shelterId ?? ''));
                setPagination(prev => ({ ...prev, page: 1 }));
              }}
              className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 hover:bg-gray-50 dark:hover:bg-gray-600 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Reset
            </button>
          </div>
        </div>
      </div>
      {/* Announcements Table */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border border-gray-200 dark:border-gray-700">
        <div className="p-4 border-b border-gray-200 dark:border-gray-700">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Announcements</h2>
              <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                Total: {pagination.total} records | Page {pagination.page} of {Math.ceil(pagination.total / pagination.limit) || 1}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">Show:</label>
              <select
                value={pagination.limit}
                onChange={(e) => setPagination(prev => ({ ...prev, limit: Number(e.target.value), page: 1 }))}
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
          {loading ? (
            <div className="px-6 py-8 text-center text-gray-500 dark:text-gray-400">
              <svg className="animate-spin h-8 w-8 mx-auto mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
              </svg>
              Loading announcements...
            </div>
          ) : (
            <table className="w-full min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-900">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">S. No</th>
                  <SortableHeader label="Date & Time" field="createdAt" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                  <SortableHeader label="Subject" field="subject" currentSortBy={sortBy} currentSortOrder={sortOrder} onSort={handleSort} />
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Facility</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Message</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Recipients</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Created By</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {announcements.length === 0 ? (
                  <tr>
                    <td colSpan={user?.role === 'admin' ? 8 : 7} className="px-6 py-4 text-center text-sm text-gray-500 dark:text-gray-400">
                      No announcements yet.
                    </td>
                  </tr>
                ) : (
                  announcements.map((announcement, index) => {
                    const getShelterName = () => {
                      if (announcement.shelterName) return announcement.shelterName;
                      if (typeof announcement.shelterId === 'object' && announcement.shelterId?.name) {
                        return announcement.shelterId.name;
                      }
                      return '-';
                    };

                    return (
                      <tr key={announcement._id} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer">
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                          {(pagination.page - 1) * pagination.limit + index + 1}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                          {formatDate(announcement.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-sm font-bold text-gray-900 dark:text-white">
                          {announcement.subject}
                        </td>
                        {user?.role === 'admin' && (
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                            {getShelterName()}
                          </td>
                        )}
                        <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400 max-w-[200px]">
                          <div className="truncate" title={announcement.message}>
                            {announcement.message}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-gray-500 dark:text-gray-400 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold text-white" style={{ backgroundColor: 'var(--tw-sidebar-primary)' }}>
                              {announcement.emails.length} recipient(s)
                            </span>
                            <button
                              onClick={() => handleViewRecipients(announcement.emails)}
                              className="text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400"
                              title="View Recipients"
                            >
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                              </svg>
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                          {typeof announcement.createdBy === 'object' && announcement.createdBy?.name ? announcement.createdBy.name : '-'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-right text-sm font-bold">
                          <div className="flex justify-end gap-3">
                            <button
                              onClick={() => handleViewAnnouncement(announcement)}
                              className="text-gray-500 hover:text-blue-600 dark:text-gray-400 dark:hover:text-blue-400 transition-colors cursor-pointer"
                              title="View Details"
                            >
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                              </svg>
                            </button>
                            {permissions.canDeleteAnnouncement && (
                              <button
                                onClick={() => handleDelete(announcement._id)}
                                className="text-red-600 hover:text-red-900 dark:text-red-400 dark:hover:text-red-300 transition-colors cursor-pointer"
                                title="Delete Announcement"
                              >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Controls */}
        {pagination.total > 0 && (
          <Pagination
            currentPage={pagination.page}
            total={pagination.total}
            pageSize={pagination.limit}
            onPageChange={(page) => setPagination(prev => ({ ...prev, page }))}
          />
        )}
      </div>

      {/* Create Announcement Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        title="Create Announcement"
        description="Send an announcement via email to selected recipients."
        maxWidth="xl"
        accent="blue"
        footer={
          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={handleCloseModal}
              disabled={sending}
              className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="announcement-form"
              disabled={sending}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {sending && (
                <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              )}
              {sending ? 'Sending…' : 'Send Announcement'}
            </button>
          </div>
        }
      >
        <form id="announcement-form" onSubmit={handleSubmit} className="space-y-5">
          {/* Facility */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Facility <span className="text-xs text-gray-400 font-normal"></span>
            </label>
            <select
              value={formData.selectedShelterId}
              onChange={(e) => handleShelterChange(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
            >
              <option value="">— All Facilities —</option>
              {shelters.map((shelter) => (
                <option key={shelter._id} value={shelter._id}>
                  {shelter.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Subject <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              value={formData.subject}
              onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
              placeholder="Enter announcement subject"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
            />
          </div>

          {/* Message */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Message <span className="text-red-500">*</span>
            </label>
            <textarea
              required
              rows={5}
              value={formData.message}
              onChange={(e) => setFormData({ ...formData, message: e.target.value })}
              placeholder="Enter your announcement message…"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition resize-none"
            />
          </div>

          {/* Recipients */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Recipients <span className="text-red-500">*</span>
            </label>

            <div className="flex items-center gap-3 mb-2">
              <select
                value={recipientView}
                onChange={(e) => setRecipientView(e.target.value as 'client' | 'employee')}
                className="px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 outline-none text-sm transition"
              >
                <option value="client">Clients</option>
                <option value="employee">Employees</option>
              </select>

              <label className="flex items-center gap-2 cursor-pointer text-sm text-gray-700 dark:text-gray-300 bg-gray-50 dark:bg-gray-700/60 px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600">
                <input
                  type="checkbox"
                  checked={
                    recipients.filter(r => r.type === recipientView).length > 0 &&
                    recipients.filter(r => r.type === recipientView).every(r => formData.selectedRecipients.includes(r.email))
                  }
                  onChange={() => handleSelectAll(recipientView)}
                  className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                />
                Select All {recipientView === 'client' ? 'Clients' : 'Employees'}
              </label>

              <span className="ml-auto text-xs text-gray-500 dark:text-gray-400">
                {formData.selectedRecipients.length} selected
              </span>
            </div>

            <div className="border border-gray-200 dark:border-gray-700 rounded-lg max-h-48 overflow-y-auto bg-gray-50 dark:bg-gray-800/60">
              {recipients.filter(r => r.type === recipientView).length === 0 ? (
                <p className="text-center text-gray-500 dark:text-gray-400 text-sm py-6">
                  No {recipientView}s found.
                </p>
              ) : (
                <div className="divide-y divide-gray-100 dark:divide-gray-700">
                  {recipients.filter(r => r.type === recipientView).map((recipient) => (
                    <label
                      key={`${recipient.type}-${recipient.id}`}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-white dark:hover:bg-gray-700/60 cursor-pointer transition-colors"
                    >
                      <input
                        type="checkbox"
                        checked={formData.selectedRecipients.includes(recipient.email)}
                        onChange={() => handleRecipientToggle(recipient.email)}
                        className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 shrink-0"
                      />
                      <span className="text-sm font-medium text-gray-900 dark:text-white">{recipient.name}</span>
                      <span className="text-xs text-gray-400 dark:text-gray-500 ml-auto">{recipient.email}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
        </form>
      </Modal>

      {/* View Recipients Modal */}
      <Modal
        isOpen={viewRecipientsModalOpen}
        onClose={() => setViewRecipientsModalOpen(false)}
        title="Announcement Recipients"
        maxWidth="md"
      >
        <div className="max-h-96 overflow-y-auto">
          {viewRecipientsList.length > 0 ? (
            <ul className="divide-y divide-gray-200 dark:divide-gray-700">
              {viewRecipientsList.map((email, idx) => (
                <li key={idx} className="py-2 px-1 text-sm text-gray-700 dark:text-gray-300">
                  {email}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-gray-500 dark:text-gray-400">No recipients found.</p>
          )}
        </div>
        <div className="mt-4 flex justify-end">
          <button
            onClick={() => setViewRecipientsModalOpen(false)}
            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 rounded-md transition-colors text-sm font-medium"
          >
            Close
          </button>
        </div>
      </Modal>

      {/* View Announcement Details Modal */}
      <Modal
        isOpen={isViewModalOpen}
        onClose={() => setIsViewModalOpen(false)}
        title="Announcement Details"
        maxWidth="lg"
      >
        {viewAnnouncement && (
          <div className="space-y-6">
            <div>
              <h4 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Subject</h4>
              <p className="text-lg font-semibold text-gray-900 dark:text-white">
                {viewAnnouncement.subject}
              </p>
            </div>

            <div>
              <h4 className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-1">Message</h4>
              <div className="bg-gray-50 dark:bg-gray-700/50 p-4 rounded-lg border border-gray-200 dark:border-gray-700">
                <p className="text-gray-800 dark:text-gray-200 whitespace-pre-wrap leading-relaxed">
                  {viewAnnouncement.message}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-500 dark:text-gray-400">Sent By:</span>
                <span className="ml-2 font-medium text-gray-900 dark:text-white">
                  {typeof viewAnnouncement.createdBy === 'object' && viewAnnouncement.createdBy?.name ? viewAnnouncement.createdBy.name : '-'}
                </span>
              </div>
              <div>
                <span className="text-gray-500 dark:text-gray-400">Date:</span>
                <span className="ml-2 font-medium text-gray-900 dark:text-white">
                  {formatDate(viewAnnouncement.createdAt)}
                </span>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setIsViewModalOpen(false)}
                className="px-4 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 rounded-md transition-colors text-sm font-medium"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}


