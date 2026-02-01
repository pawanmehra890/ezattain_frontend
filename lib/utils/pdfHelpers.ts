import jsPDF from 'jspdf';
import { getAdminLogo, getShelterLogo } from '@/lib/api/logos';
import { getCurrentShelter, getShelterById } from '@/lib/api/shelters';
import { formatPhoneNumber } from './phone';
import moment from 'moment';

export interface PDFHeaderOptions {
  doc: jsPDF;
  user: any;
  reportTitle: string;
  pageWidth: number;
  pageHeight: number;
  headerY?: number;
  selectedShelterId?: string; // Optional: for admin users to select a specific shelter
  customShelter?: any; // Optional: pre-fetched shelter details (name, dhsid, address, city, state, zipCode, phone, email) - used for PDF center display, same as shelter user
  hideAdminLogo?: boolean; // Optional: hide admin logo (for employees PDF when admin)
  useShelterLogoOnLeft?: boolean; // Optional: use shelter logo on left instead of admin logo (for employees PDF when shelter user)
  customLeftLogo?: string | null; // Optional: explicit URL or base64 for left logo
  customRightLogo?: string | null; // Optional: explicit URL or base64 for right logo
  customOrganisationName?: string | null; // Optional: organisation name to show below left logo (e.g. "NYC DHS")
  shelterName?: string; // Optional: explicit shelter name to display
}

export interface PDFHeaderResult {
  yPos: number;
  adminLogoBase64: string | null;
  shelterLogoBase64: string | null;
  currentShelter: any;
}

/**
 * Helper function to convert image URL to base64
 */
const convertImageUrlToBase64 = async (imageUrl: string): Promise<string | null> => {
  if (!imageUrl) return null;
  // If already base64, return as is (handle data: prefix or raw base64)
  if (imageUrl.startsWith('data:') || imageUrl.startsWith('/9j/') || imageUrl.startsWith('iVBORw0KG')) {
    return imageUrl;
  }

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

/**
 * Setup PDF header with logos and shelter information
 */
export async function setupPDFHeader(options: PDFHeaderOptions): Promise<PDFHeaderResult> {
  const {
    doc,
    user,
    reportTitle,
    pageWidth,
    pageHeight,
    headerY = 15,
    selectedShelterId,
    customShelter,
    hideAdminLogo = false,
    useShelterLogoOnLeft = false,
    customLeftLogo,
    customRightLogo,
    customOrganisationName,
    shelterName: customShelterName
  } = options;

  let adminLogoBase64: string | null = null;
  let shelterLogoBase64: string | null = null;
  let currentShelter: any = null;

  // 1. DETERMINE LEFT LOGO
  let leftSideLogoBase64: string | null = null;

  if (customLeftLogo) {
    // Determine if it's base64 or URL
    leftSideLogoBase64 = await convertImageUrlToBase64(customLeftLogo);
  } else if (useShelterLogoOnLeft && user?.role === 'shelter') {
    // Get shelter logo from localStorage for LEFT side (legacy logic)
    if (typeof window !== 'undefined') {
      const storedLogo = localStorage.getItem('shelter_logo');
      if (storedLogo) {
        leftSideLogoBase64 = await convertImageUrlToBase64(storedLogo);
      }
    }
  } else if (!hideAdminLogo) {
    // Fetch admin logo for left side (unless hidden)
    try {
      const adminLogoResponse = await getAdminLogo();
      if (adminLogoResponse.data) {
        const logoUrl = adminLogoResponse.data.logo || adminLogoResponse.data.file;
        if (logoUrl) {
          adminLogoBase64 = await convertImageUrlToBase64(logoUrl);
          // Set to left side if no other logo takes precedence
          if (!leftSideLogoBase64) leftSideLogoBase64 = adminLogoBase64;
        }
      }
    } catch (error) {
      console.error('Failed to fetch admin logo:', error);
    }
  }

  // 2. DETERMINE RIGHT LOGO & SHELTER INFO

  // Use pre-fetched shelter details when provided (e.g. admin with selected shelter - same as shelter user PDF center)
  if (customShelter) {
    currentShelter = customShelter;
  }

  // If custom right logo is provided, use it
  if (customRightLogo) {
    shelterLogoBase64 = await convertImageUrlToBase64(customRightLogo);
  } else if (!currentShelter && (user?.role === 'shelter' || (user?.role === 'admin' && selectedShelterId))) {
    // Existing logic to fetch shelter logo
    try {
      if (user?.role === 'shelter') {
        const shelterResponse = await getCurrentShelter();
        if (shelterResponse.data) {
          currentShelter = shelterResponse.data;
          const logoUrl = currentShelter.logo;
          if (logoUrl) {
            shelterLogoBase64 = await convertImageUrlToBase64(logoUrl);
          } else {
            // Try fetching from logo API if not in shelter object
            const shelterLogoResponse = await getShelterLogo(currentShelter._id);
            if (shelterLogoResponse.data) {
              const url = shelterLogoResponse.data.logo || shelterLogoResponse.data.file;
              if (url) shelterLogoBase64 = await convertImageUrlToBase64(url);
            }
          }
        }
      } else if (user?.role === 'admin' && selectedShelterId) {
        const shelterByIdResponse = await getShelterById(selectedShelterId);
        if (shelterByIdResponse.data) {
          currentShelter = shelterByIdResponse.data;
          const logoUrl = currentShelter.logo;
          if (logoUrl) {
            shelterLogoBase64 = await convertImageUrlToBase64(logoUrl);
          } else {
            const shelterLogoResponse = await getShelterLogo(selectedShelterId);
            if (shelterLogoResponse.data) {
              const url = shelterLogoResponse.data.logo || shelterLogoResponse.data.file;
              if (url) shelterLogoBase64 = await convertImageUrlToBase64(url);
            }
          }
        } else {
          const shelterLogoResponse = await getShelterLogo(selectedShelterId);
          if (shelterLogoResponse.data) {
            const url = shelterLogoResponse.data.logo || shelterLogoResponse.data.file;
            if (url) shelterLogoBase64 = await convertImageUrlToBase64(url);
          }
        }
      }
    } catch (error) {
      console.error('Failed to fetch shelter details/logo:', error);
    }
  }

  // 3. RENDER LOGOS
  const leftLogoX = 20;
  const rightLogoX = pageWidth - 20;
  const logoSize = 24;
  let yPos = headerY;

  // Render LEFT Logo and organisation name
  if (leftSideLogoBase64) {
    try {
      // Clean up base64 if needed
      const cleanBase64 = leftSideLogoBase64.startsWith('data:image')
        ? leftSideLogoBase64
        : (leftSideLogoBase64.startsWith('/9j/') || leftSideLogoBase64.startsWith('iVBORw0KG')
          ? `data:image/png;base64,${leftSideLogoBase64}`
          : leftSideLogoBase64); // Assume URL if neither, addImage handles URLs in modern jsPDF but better to be base64. 
      // Our helper convertImageUrlToBase64 ensures it returns base64 or URL. 
      // Note: addImage supports base64 string directly.

      doc.addImage(cleanBase64, 'PNG', leftLogoX, yPos - logoSize / 2, logoSize, logoSize);
    } catch (error) {
      console.error('Failed to add left logo to PDF:', error);
      // Fallback circle
      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.5);
      doc.circle(leftLogoX + logoSize / 2, yPos, logoSize / 2, 'S');
    }
    // Organisation name below left logo (e.g. "NYC DHS") – clean, readable
    if (customOrganisationName && customOrganisationName.trim()) {
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(50, 50, 50);
      const orgName = customOrganisationName.trim();
      const maxWidth = 36; // mm – enough for "NYC DHS" and similar; wrap if longer
      if (doc.getTextWidth(orgName) <= maxWidth) {
        doc.text(orgName, leftLogoX, yPos + logoSize / 2 + 5);
      } else {
        const lines = doc.splitTextToSize(orgName, maxWidth);
        lines.slice(0, 2).forEach((line: string, i: number) => {
          doc.text(line, leftLogoX, yPos + logoSize / 2 + 5 + i * 4);
        });
      }
      doc.setTextColor(0, 0, 0);
    }
  } else if (!hideAdminLogo && !useShelterLogoOnLeft) {
    // Placeholder if admin logo was expected but failed
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.5);
    doc.circle(leftLogoX + logoSize / 2, yPos, logoSize / 2, 'S');
  }

  // Render RIGHT Logo
  if (shelterLogoBase64) {
    try {
      const cleanBase64 = shelterLogoBase64.startsWith('data:image')
        ? shelterLogoBase64
        : (shelterLogoBase64.startsWith('/9j/') || shelterLogoBase64.startsWith('iVBORw0KG')
          ? `data:image/png;base64,${shelterLogoBase64}`
          : shelterLogoBase64);

      doc.addImage(cleanBase64, 'PNG', rightLogoX - logoSize, yPos - logoSize / 2, logoSize, logoSize);
    } catch (error) {
      console.error('Failed to add right logo to PDF:', error);
      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.5);
      doc.circle(rightLogoX - logoSize / 2, yPos, logoSize / 2, 'S');
    }
  }

  // Title and shelter info section (shelter user or admin with shelter selected - show shelter name, address, phone, email in center - same layout for both)
  if (currentShelter) {
    // Center top: Shelter name with DHS ID and code (same as shelter login view)
    const shelterName = currentShelter.name || '';
    const dhsId = currentShelter.dhsid || '';
    const code = currentShelter.code || '';
    const shelterTitle = [shelterName, dhsId ? `(${dhsId})` : '', code ? `- ${code}` : ''].filter(Boolean).join(' ');

    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    const titleWidth = doc.getTextWidth(shelterTitle);
    const titleX = (pageWidth - titleWidth) / 2;
    doc.text(shelterTitle, titleX, yPos);
    yPos += 6;

    // Address details
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    const addressParts = [];
    if (currentShelter.address) addressParts.push(currentShelter.address);
    if (currentShelter.city) addressParts.push(currentShelter.city);
    if (currentShelter.state) addressParts.push(currentShelter.state);
    if (currentShelter.zipCode) addressParts.push(currentShelter.zipCode);
    const addressLine = addressParts.join(', ');

    if (addressLine) {
      const addressWidth = doc.getTextWidth(addressLine);
      const addressX = (pageWidth - addressWidth) / 2;
      doc.text(addressLine, addressX, yPos);
      yPos += 5;
    }

    // Phone
    if (currentShelter.phone) {
      const formattedPhone = formatPhoneNumber(currentShelter.phone);
      const phoneLine = `+1 ${formattedPhone}`;
      const phoneWidth = doc.getTextWidth(phoneLine);
      const phoneX = (pageWidth - phoneWidth) / 2;
      doc.text(phoneLine, phoneX, yPos);
      yPos += 5;
    }

    // Email (when available)
    if (currentShelter.email) {
      const emailWidth = doc.getTextWidth(currentShelter.email);
      const emailX = (pageWidth - emailWidth) / 2;
      doc.text(currentShelter.email, emailX, yPos);
      yPos += 5;
    }
  } else {
    // Title centered and underlined for admin
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    const titleWidth = doc.getTextWidth(reportTitle);
    const titleX = (pageWidth - titleWidth) / 2;
    doc.text(reportTitle, titleX, yPos);

    // Underline the title
    doc.setLineWidth(0.5);
    doc.setDrawColor(0, 0, 0);
    doc.line(titleX, yPos + 2, titleX + titleWidth, yPos + 2);
    yPos += 6;
  }

  // Admin logo at bottom removed for shelter users

  return {
    yPos: yPos + 9,
    adminLogoBase64,
    shelterLogoBase64,
    currentShelter,
  };
}

/**
 * Add standardized footer to PDF
 */
export interface PDFFooterOptions {
  organizationName: string; // "Ezattain" for admin, shelter name for shelter users
  reportType: string; // e.g., "Attendance Report", "Clients Report", etc.
  format?: 'horizontal' | 'column'; // Footer format: horizontal (default) or column (stacked vertically)
}

export const addPDFFooter = (doc: jsPDF, options: PDFFooterOptions) => {
  const { organizationName, reportType, format = '' } = options;
  const totalPages = doc.internal.pages.length - 1;
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Date and time
  const dateText = moment().format('MM/DD/YYYY');
  const timeText = moment().format('HH:mm:ss');
  const dateTimeText = `${dateText} ${timeText}`;

  // Loop through all pages and add footer
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    // Set text color to light grey [180, 180, 180]
    doc.setTextColor(180, 180, 180);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');

    // Footer area: keep well above bottom so text doesn't conflict with table or page edge
    const footerMarginFromBottom = 22; // mm – clear space so footer text is never cut off
    const footerYBase = pageHeight - footerMarginFromBottom;

    if (format === 'column') {
      // Column format: Date/time on left, stacked center text, page number on right
      const lineHeight = 5; // Slightly more spacing so lines don't feel cramped

      // Date and time on left side
      doc.text(dateTimeText, 20, footerYBase);

      // Center text stacked vertically – each line individually center aligned
      const centerTexts = [
        organizationName,
        reportType,
        'Computer Generated Report'
      ];

      centerTexts.forEach((text, index) => {
        const textWidth = doc.getTextWidth(text);
        const centerX = (pageWidth - textWidth) / 2;
        doc.text(text, centerX, footerYBase + (index * lineHeight));
      });

      // Page number on right side
      const pageNumber = `Page ${i} of ${totalPages}`;
      const pageNumberWidth = doc.getTextWidth(pageNumber);
      doc.text(pageNumber, pageWidth - 20 - pageNumberWidth, footerYBase);
    } else {
      // Horizontal format: Date on left, text in center, time on right
      const footerLine1 = `${organizationName} | ${reportType} | Computer Generated Report`;

      doc.text(dateText, 20, footerYBase);

      const centerTextWidth = doc.getTextWidth(footerLine1);
      const centerX = (pageWidth - centerTextWidth) / 2;
      doc.text(footerLine1, centerX, footerYBase);

      const timeTextWidth = doc.getTextWidth(timeText);
      doc.text(timeText, pageWidth - 20 - timeTextWidth, footerYBase);

      const footerY2 = pageHeight - (footerMarginFromBottom - 8);
      const pageNumber = `Page ${i} of ${totalPages}`;
      const pageNumberWidth = doc.getTextWidth(pageNumber);
      doc.text(pageNumber, pageWidth - 20 - pageNumberWidth, footerY2);
    }
  }
};
