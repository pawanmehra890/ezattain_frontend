import jsPDF from 'jspdf';
import { getAdminLogo, getShelterLogo } from '@/lib/api/logos';
import { getCurrentShelter } from '@/lib/api/shelters';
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
  hideAdminLogo?: boolean; // Optional: hide admin logo (for employees PDF when admin)
  useShelterLogoOnLeft?: boolean; // Optional: use shelter logo on left instead of admin logo (for employees PDF when shelter user)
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
  const { doc, user, reportTitle, pageWidth, pageHeight, headerY = 15, selectedShelterId, hideAdminLogo = false, useShelterLogoOnLeft = false } = options;

  let adminLogoBase64: string | null = null;
  let shelterLogoBase64: string | null = null;
  let currentShelter: any = null;

  // For employees PDF: if shelter user, get logo from localStorage for LEFT side
  let leftSideLogoBase64: string | null = null;
  if (useShelterLogoOnLeft && user?.role === 'shelter') {
    // Get shelter logo from localStorage for LEFT side
    if (typeof window !== 'undefined') {
      const storedLogo = localStorage.getItem('shelter_logo');
      if (storedLogo) {
        // If it's already a base64 data URL, use it directly
        if (storedLogo.startsWith('data:')) {
          leftSideLogoBase64 = storedLogo;
        } else if (storedLogo.startsWith('http')) {
          // If it's a URL, convert to base64
          leftSideLogoBase64 = await convertImageUrlToBase64(storedLogo);
        } else {
          // Assume it's base64 without data: prefix, add it
          leftSideLogoBase64 = storedLogo.startsWith('/9j/') || storedLogo.startsWith('iVBORw0KG') 
            ? `data:image/png;base64,${storedLogo}` 
            : storedLogo;
        }
      }
    }
  } else if (!hideAdminLogo) {
    // Fetch admin logo for left side (unless hidden)
    try {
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
  }

  // If shelter user, fetch shelter details and logo
  // Or if admin user has selected a shelter, fetch that shelter's logo
  if (user?.role === 'shelter' || (user?.role === 'admin' && selectedShelterId)) {
    try {
      const shelterIdToUse = user?.role === 'shelter' ? user?.shelterId : selectedShelterId;

      if (user?.role === 'shelter') {
        // For shelter users, get current shelter details
        const shelterResponse = await getCurrentShelter();
        if (shelterResponse.data) {
          currentShelter = shelterResponse.data;
          // Always fetch shelter logo from API for RIGHT side
          if (currentShelter.logo) {
            shelterLogoBase64 = await convertImageUrlToBase64(currentShelter.logo);
          } else {
            const shelterLogoResponse = await getShelterLogo(currentShelter._id);
            if (shelterLogoResponse.data) {
              if (shelterLogoResponse.data.logo) {
                shelterLogoBase64 = await convertImageUrlToBase64(shelterLogoResponse.data.logo);
              } else if (shelterLogoResponse.data.file) {
                shelterLogoBase64 = shelterLogoResponse.data.file;
              }
            }
          }
        }
      } else if (user?.role === 'admin' && selectedShelterId) {
        // For admin users with selected shelter, fetch that shelter's logo
        const shelterLogoResponse = await getShelterLogo(selectedShelterId);
        if (shelterLogoResponse.data) {
          if (shelterLogoResponse.data.logo) {
            shelterLogoBase64 = await convertImageUrlToBase64(shelterLogoResponse.data.logo);
          } else if (shelterLogoResponse.data.file) {
            shelterLogoBase64 = shelterLogoResponse.data.file;
          }
        }
      }
    } catch (error) {
      console.error('Failed to fetch shelter details:', error);
    }
  }
  
  // For shelter users using logo on left (employees PDF), also get shelter details for footer
  if (useShelterLogoOnLeft && user?.role === 'shelter' && !currentShelter) {
    try {
      const shelterResponse = await getCurrentShelter();
      if (shelterResponse.data) {
        currentShelter = shelterResponse.data;
      }
    } catch (error) {
      console.error('Failed to fetch shelter details:', error);
    }
  }

  const leftLogoX = 20;
  const rightLogoX = pageWidth - 20;
  const logoSize = 24; // Increased from 16 to 24 for larger logos
  let yPos = headerY;

  // For employees PDF with shelter user: show shelter logo on left from localStorage
  if (useShelterLogoOnLeft && leftSideLogoBase64) {
    try {
      doc.addImage(leftSideLogoBase64, 'PNG', leftLogoX, yPos - logoSize / 2, logoSize, logoSize);
    } catch (error) {
      console.error('Failed to add shelter logo to PDF:', error);
      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.5);
      doc.circle(leftLogoX + logoSize / 2, yPos, logoSize / 2, 'S');
    }
  } else if (!hideAdminLogo && adminLogoBase64) {
    // Add admin logo on the left side if available (and not hidden)
    try {
      doc.addImage(adminLogoBase64, 'PNG', leftLogoX, yPos - logoSize / 2, logoSize, logoSize);
    } catch (error) {
      console.error('Failed to add admin logo to PDF:', error);
      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.5);
      doc.circle(leftLogoX + logoSize / 2, yPos, logoSize / 2, 'S');
    }
  } else if (!hideAdminLogo && !useShelterLogoOnLeft) {
    // Show placeholder circle if no logo and not hidden
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.5);
    doc.circle(leftLogoX + logoSize / 2, yPos, logoSize / 2, 'S');
  }

  // Add shelter logo on the right side if shelter user or admin with selected shelter
  // Always show on right side (even if also showing on left for employees PDF)
  if ((user?.role === 'shelter' || (user?.role === 'admin' && selectedShelterId)) && shelterLogoBase64) {
    try {
      doc.addImage(shelterLogoBase64, 'PNG', rightLogoX - logoSize, yPos - logoSize / 2, logoSize, logoSize);
    } catch (error) {
      console.error('Failed to add shelter logo to PDF:', error);
      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.5);
      doc.circle(rightLogoX - logoSize / 2, yPos, logoSize / 2, 'S');
    }
  }

  // Title and shelter info section
  if (user?.role === 'shelter' && currentShelter) {
    // Center top: Shelter name with DHS ID
    const shelterName = currentShelter.name || '';
    const dhsId = currentShelter.dhsid || '';
    const shelterTitle = dhsId ? `${shelterName} (${dhsId})` : shelterName;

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

    // Phone only (email removed)
    if (currentShelter.phone) {
      const formattedPhone = formatPhoneNumber(currentShelter.phone);
      const phoneLine = `+1 ${formattedPhone}`;
      const phoneWidth = doc.getTextWidth(phoneLine);
      const phoneX = (pageWidth - phoneWidth) / 2;
      doc.text(phoneLine, phoneX, yPos);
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

    if (format === 'column') {
      // Column format: Date/time on left, stacked center text, page number on right
      const footerY = pageHeight - 15;
      const lineHeight = 4;

      // Date and time on left side
      doc.text(dateTimeText, 20, footerY);

      // Center text stacked vertically - each line individually center aligned
      const centerTexts = [
        organizationName,
        reportType,
        'Computer Generated Report'
      ];

      // Draw center texts vertically - each line center aligned individually
      centerTexts.forEach((text, index) => {
        const textWidth = doc.getTextWidth(text);
        const centerX = (pageWidth - textWidth) / 2;
        doc.text(text, centerX, footerY + (index * lineHeight));
      });

      // Page number on right side
      const pageNumber = `Page ${i} of ${totalPages}`;
      const pageNumberWidth = doc.getTextWidth(pageNumber);
      doc.text(pageNumber, pageWidth - 20 - pageNumberWidth, footerY);
    } else {
      // Horizontal format (default): Date on left, text in center, time on right
      const footerLine1 = `${organizationName} | ${reportType} | Computer Generated Report`;

      // First line: Date on left, organization name | report type | Computer Generated Report in center
      const footerY1 = pageHeight - 15;
      doc.text(dateText, 20, footerY1);

      // Center text
      const centerTextWidth = doc.getTextWidth(footerLine1);
      const centerX = (pageWidth - centerTextWidth) / 2;
      doc.text(footerLine1, centerX, footerY1);

      // Time on right side
      const timeTextWidth = doc.getTextWidth(timeText);
      doc.text(timeText, pageWidth - 20 - timeTextWidth, footerY1);

      // Second line: Page number on right
      const footerY2 = pageHeight - 10;
      const pageNumber = `Page ${i} of ${totalPages}`;
      const pageNumberWidth = doc.getTextWidth(pageNumber);
      doc.text(pageNumber, pageWidth - 20 - pageNumberWidth, footerY2);
    }
  }
};
