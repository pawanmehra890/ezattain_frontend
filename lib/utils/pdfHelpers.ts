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
  const { doc, user, reportTitle, pageWidth, pageHeight, headerY = 15, selectedShelterId } = options;

  let adminLogoBase64: string | null = null;
  let shelterLogoBase64: string | null = null;
  let currentShelter: any = null;

  try {
    // Always fetch admin logo for left side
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
          // Fetch shelter logo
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

  const leftLogoX = 20;
  const rightLogoX = pageWidth - 20;
  const logoSize = 24; // Increased from 16 to 24 for larger logos
  let yPos = headerY;

  // Add admin logo on the left side if available
  if (adminLogoBase64) {
    try {
      doc.addImage(adminLogoBase64, 'PNG', leftLogoX, yPos - logoSize / 2, logoSize, logoSize);
    } catch (error) {
      console.error('Failed to add admin logo to PDF:', error);
      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.5);
      doc.circle(leftLogoX + logoSize / 2, yPos, logoSize / 2, 'S');
    }
  } else {
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.5);
    doc.circle(leftLogoX + logoSize / 2, yPos, logoSize / 2, 'S');
  }

  // Add shelter logo on the right side if shelter user or admin with selected shelter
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
export const addPDFFooter = (doc: jsPDF) => {
  const totalPages = doc.internal.pages.length - 1;
  const footerY = doc.internal.pageSize.getHeight() - 10;
  const dateText = moment().format('MM/DD/YYYY');
  const centerText = 'Computer generated Receipt';
  const pageWidth = doc.internal.pageSize.getWidth();

  // Loop through all pages and add footer
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    // Set text color to light grey [180, 180, 180]
    doc.setTextColor(180, 180, 180);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'normal');

    // Date on the left side
    doc.text(dateText, 20, footerY);

    // Center: "Computer generated Receipt"
    const centerTextWidth = doc.getTextWidth(centerText);
    const centerX = (pageWidth - centerTextWidth) / 2;
    doc.text(centerText, centerX, footerY);

    // Page number on the right side
    const pageNumber = `Page ${i} of ${totalPages}`;
    const pageNumberWidth = doc.getTextWidth(pageNumber);
    doc.text(pageNumber, pageWidth - 20 - pageNumberWidth, footerY);
  }
};
