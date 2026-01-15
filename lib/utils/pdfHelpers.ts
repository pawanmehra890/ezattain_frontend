import jsPDF from 'jspdf';
import { getAdminLogo, getShelterLogo } from '@/lib/api/logos';
import { getCurrentShelter } from '@/lib/api/shelters';
import { formatPhoneNumber } from './phone';

export interface PDFHeaderOptions {
  doc: jsPDF;
  user: any;
  reportTitle: string;
  pageWidth: number;
  pageHeight: number;
  headerY?: number;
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
  const { doc, user, reportTitle, pageWidth, pageHeight, headerY = 15 } = options;
  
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
  if (user?.role === 'shelter') {
    try {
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
    } catch (error) {
      console.error('Failed to fetch shelter details:', error);
    }
  }

  const leftLogoX = 20;
  const rightLogoX = pageWidth - 20;
  const logoSize = 16;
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

  // Add shelter logo on the right side if shelter user
  if (user?.role === 'shelter' && shelterLogoBase64) {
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

    // Phone and email
    const contactParts = [];
    if (currentShelter.phone) {
      const formattedPhone = formatPhoneNumber(currentShelter.phone);
      contactParts.push(`+1 ${formattedPhone}`);
    }
    if (currentShelter.email) {
      contactParts.push(currentShelter.email);
    }
    const contactLine = contactParts.join('\n');
    
    if (contactLine) {
      const contactLines = contactLine.split('\n');
      contactLines.forEach((line, idx) => {
        if (line) {
          const lineWidth = doc.getTextWidth(line);
          const lineX = (pageWidth - lineWidth) / 2;
          doc.text(line, lineX, yPos + (idx * 5));
        }
      });
      yPos += contactLines.length * 5 + 3;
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

  // Add admin logo at bottom left for shelter users
  if (user?.role === 'shelter' && adminLogoBase64) {
    const bottomY = pageHeight - 30;
    try {
      doc.addImage(adminLogoBase64, 'PNG', leftLogoX, bottomY - logoSize / 2, logoSize, logoSize);
      doc.setFontSize(8);
      doc.text('Admin Logo', leftLogoX, bottomY + logoSize / 2 + 3);
    } catch (error) {
      console.error('Failed to add admin logo at bottom:', error);
    }
  }

  return {
    yPos: yPos + 9,
    adminLogoBase64,
    shelterLogoBase64,
    currentShelter,
  };
}
