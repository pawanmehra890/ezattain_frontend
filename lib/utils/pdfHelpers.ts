import jsPDF from 'jspdf';
import { getAdminLogo, getShelterLogo } from '@/lib/api/logos';
import { getCurrentShelter, getShelterById } from '@/lib/api/shelters';
import { formatPhoneNumber } from './phone';
import moment from 'moment';
import axiosInstance from '@/lib/api/interceptor';
import { API_CONFIG } from '@/lib/config';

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
  customOrganisationName?: string | null; // Optional: organisation name to show below left-side company logo
  shelterName?: string; // Optional: explicit shelter name to display
}

export interface PDFHeaderResult {
  yPos: number;
  adminLogoBase64: string | null;
  shelterLogoBase64: string | null;
  currentShelter: any;
}

/**
 * Helper function to convert image URL to base64.
 *
 * Strategy (in order):
 *  1. Backend proxy (/logo/proxy?url=...) — server fetches S3/CloudFront URL with
 *     full AWS credentials, zero CORS issues, most reliable.
 *  2. Canvas + Image with crossOrigin=anonymous — works when S3 bucket has CORS headers.
 *  3. Blob fetch — fallback for same-origin or permissive CORS URLs.
 */
export const convertImageUrlToBase64 = async (imageUrl: string): Promise<string | null> => {
  if (!imageUrl) return null;

  // Already base64 — return as-is
  if (
    imageUrl.startsWith('data:') ||
    imageUrl.startsWith('/9j/') ||
    imageUrl.startsWith('iVBORw0KG')
  ) {
    return imageUrl;
  }

  // Strategy 1: Backend proxy — handles S3, CloudFront AND local /uploads/ paths
  // This is the ONLY reliable strategy for CORS-restricted URLs and local server files
  try {
    const proxyUrl = `${API_CONFIG.ENDPOINTS.LOGOS.PROXY}?url=${encodeURIComponent(imageUrl)}`;
    const res = await axiosInstance.get<{ statusCode?: number; data?: { base64: string; mimeType: string }; base64?: string; mimeType?: string }>(proxyUrl);
    // Handle both raw response and TransformInterceptor-wrapped response: { statusCode, message, data: { base64, mimeType } }
    const payload = res.data?.data ?? res.data;
    if (payload?.base64) {
      return payload.base64;
    }
  } catch (err: any) {
    console.warn('[pdfHelpers] Proxy failed for', imageUrl, err?.message);
  }

  // For local paths — no point trying canvas/fetch against localhost:3000
  if (imageUrl.startsWith('/uploads/') || imageUrl.startsWith('uploads/')) {
    console.error('[pdfHelpers] Local upload path could not be fetched via proxy:', imageUrl);
    return null;
  }

  // Strategy 2: Canvas (requires CORS headers on remote resource)
  try {
    const base64 = await new Promise<string | null>((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          const ctx = canvas.getContext('2d');
          if (!ctx) { resolve(null); return; }
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/png'));
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = imageUrl;
    });
    if (base64) return base64;
  } catch {
    // fall through
  }

  // Strategy 3: Blob fetch (same-origin / permissive CORS only)
  try {
    const response = await fetch(imageUrl);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error('Failed to convert image URL to base64 (all strategies failed):', error);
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
    headerY = 25,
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
  const leftLogoX = 10;
  const rightLogoX = pageWidth - 10;
  const maxLogoHeight = 18; // max height in mm — keeps logos compact and clear of centre text
  const maxLogoWidth = 28;  // cap width so wide/landscape logos don't encroach on title
  const sideGap = 5; // mm between logo edge and centre content
  let yPos = headerY;
  let leftLogoW = 0;
  let leftLogoH = 0;
  let rightLogoW = 0;
  let rightLogoH = 0;

  // Helper to get image natural dimensions and compute scaled size
  const getScaledLogoDimensions = async (base64: string): Promise<{ w: number; h: number }> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const aspectRatio = img.naturalWidth / img.naturalHeight;
        // Scale to fit within maxLogoHeight, then clamp width to maxLogoWidth
        let h = maxLogoHeight;
        let w = h * aspectRatio;
        if (w > maxLogoWidth) {
          w = maxLogoWidth;
          h = w / aspectRatio;
        }
        resolve({ w, h });
      };
      img.onerror = () => resolve({ w: maxLogoHeight, h: maxLogoHeight });
      img.src = base64;
    });
  };

  // Helper: normalise base64 to a proper data URI and detect jsPDF format string
  const normaliseBase64 = (raw: string): { dataUri: string; format: string } => {
    if (raw.startsWith('data:image')) {
      const mime = raw.match(/^data:(image\/[^;]+);/)?.[1] || 'image/png';
      const fmt = mime.includes('jpeg') || mime.includes('jpg') ? 'JPEG'
        : mime.includes('webp') ? 'WEBP'
        : mime.includes('gif') ? 'GIF'
        : 'PNG';
      return { dataUri: raw, format: fmt };
    }
    // Raw base64 without data URI prefix — detect by magic bytes
    const fmt = raw.startsWith('/9j/') ? 'JPEG' : 'PNG';
    const mime = fmt === 'JPEG' ? 'image/jpeg' : 'image/png';
    return { dataUri: `data:${mime};base64,${raw}`, format: fmt };
  };

  // Render LEFT logo (company / organisation)
  let leftColumnBottom = yPos + maxLogoHeight / 2;
  if (leftSideLogoBase64) {
    try {
      const { dataUri, format } = normaliseBase64(leftSideLogoBase64);
      const { w, h } = await getScaledLogoDimensions(dataUri);
      leftLogoW = w;
      leftLogoH = h;
      const logoTopY = yPos - h / 2;
      doc.addImage(dataUri, format, leftLogoX, logoTopY, w, h);
      leftColumnBottom = logoTopY + h;

      // Organisation name below left logo — left-aligned, clear of image
      if (customOrganisationName && customOrganisationName.trim()) {
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(50, 50, 50);
        const orgName = customOrganisationName.trim();
        const maxOrgWidth = Math.max(w, 24);
        const orgLines = doc.splitTextToSize(orgName, maxOrgWidth).slice(0, 2);
        const orgLineHeight = 3.5;
        orgLines.forEach((line: string, i: number) => {
          doc.text(line, leftLogoX, leftColumnBottom + 3 + i * orgLineHeight);
        });
        leftColumnBottom += 3 + orgLines.length * orgLineHeight;
        doc.setTextColor(0, 0, 0);
      }
    } catch (error) {
      console.error('Failed to add left logo to PDF:', error);
      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.5);
      doc.circle(leftLogoX + maxLogoHeight / 2, yPos, maxLogoHeight / 2, 'S');
    }
  } else if (!hideAdminLogo && !useShelterLogoOnLeft) {
    doc.setDrawColor(200, 200, 200);
    doc.setLineWidth(0.5);
    doc.circle(leftLogoX + maxLogoHeight / 2, yPos, maxLogoHeight / 2, 'S');
  }

  // Render RIGHT logo (facility)
  let rightColumnBottom = yPos + maxLogoHeight / 2;
  if (shelterLogoBase64) {
    try {
      const { dataUri, format } = normaliseBase64(shelterLogoBase64);
      const { w, h } = await getScaledLogoDimensions(dataUri);
      rightLogoW = w;
      rightLogoH = h;
      const logoTopY = yPos - h / 2;
      doc.addImage(dataUri, format, rightLogoX - w, logoTopY, w, h);
      rightColumnBottom = logoTopY + h;
    } catch (error) {
      console.error('Failed to add right logo to PDF:', error);
      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.5);
      doc.circle(rightLogoX - maxLogoHeight / 2, yPos, maxLogoHeight / 2, 'S');
    }
  }

  // Centre content zone — keep text between logos so it does not overlap either side
  const contentLeft = leftLogoX + (leftLogoW || maxLogoWidth) + sideGap;
  const contentRight = rightLogoX - (rightLogoW || maxLogoWidth) - sideGap;
  const contentWidth = Math.max(80, contentRight - contentLeft);

  const drawCenteredInZone = (text: string, startY: number, fontSize: number, bold = false, lineHeight = 5): number => {
    doc.setFontSize(fontSize);
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    const lines: string[] = doc.splitTextToSize(text, contentWidth);
    lines.forEach((line: string, i: number) => {
      const lineWidth = doc.getTextWidth(line);
      const x = contentLeft + (contentWidth - lineWidth) / 2;
      doc.text(line, x, startY + i * lineHeight);
    });
    return startY + Math.max(1, lines.length) * lineHeight;
  };

  // Title and shelter info – centred within zone between logos
  if (currentShelter) {
    const contentStartY = yPos - maxLogoHeight / 2 + 5;

    const shelterName = currentShelter.name || '';
    const dhsId = currentShelter.dhsid || '';
    const code = currentShelter.code || '';
    const shelterTitle = [shelterName, dhsId ? `(${dhsId})` : '', code ? `- ${code}` : ''].filter(Boolean).join(' ');

    let shelterY = drawCenteredInZone(shelterTitle, contentStartY, 14, true, 6);

    const addressParts = [];
    if (currentShelter.address) addressParts.push(currentShelter.address);
    if (currentShelter.city) addressParts.push(currentShelter.city);
    if (currentShelter.state) addressParts.push(currentShelter.state);
    if (currentShelter.zipCode) addressParts.push(currentShelter.zipCode);
    const addressLine = addressParts.join(', ');

    if (addressLine) {
      shelterY = drawCenteredInZone(addressLine, shelterY, 10, false, 5);
    }

    if (currentShelter.phone) {
      const formattedPhone = formatPhoneNumber(currentShelter.phone);
      shelterY = drawCenteredInZone(`+1 ${formattedPhone}`, shelterY, 10, false, 5);
    }

    if (currentShelter.email) {
      shelterY = drawCenteredInZone(currentShelter.email, shelterY, 10, false, 5);
    }

    yPos = Math.max(shelterY, leftColumnBottom, rightColumnBottom);
  } else {
    // Title centered and underlined for admin — constrained to centre zone
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    const titleLines: string[] = doc.splitTextToSize(reportTitle, contentWidth);
    titleLines.forEach((line: string, i: number) => {
      const lineWidth = doc.getTextWidth(line);
      const x = contentLeft + (contentWidth - lineWidth) / 2;
      doc.text(line, x, yPos + i * 6);
    });
    const titleBlockBottom = yPos + titleLines.length * 6;
    const lastLine = titleLines[titleLines.length - 1] || reportTitle;
    const lastLineWidth = doc.getTextWidth(lastLine);
    const lastLineX = contentLeft + (contentWidth - lastLineWidth) / 2;

    doc.setLineWidth(0.5);
    doc.setDrawColor(0, 0, 0);
    doc.line(lastLineX, titleBlockBottom + 2, lastLineX + lastLineWidth, titleBlockBottom + 2);
    yPos = Math.max(titleBlockBottom + 6, leftColumnBottom, rightColumnBottom);
  }

  // Admin logo at bottom removed for shelter users

  return {
    yPos: yPos + 4,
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

export interface DetailedPDFHeaderOptions {
  doc: jsPDF;
  reportTitle: string;
  subText?: string | null;
  pageWidth: number;
  margin?: number;
  headerStartY: number;
  generatedByName: string;
  currentShelterDetails: any;
  leftLogoBase64?: string | null;
  leftLogoFormat?: string;
  leftLogoWidth?: number;
  leftLogoHeight?: number;
  rightLogoBase64?: string | null;
  rightLogoFormat?: string;
  rightLogoWidth?: number;
  rightLogoHeight?: number;
}

export function drawDetailedPDFHeader(options: DetailedPDFHeaderOptions) {
  const {
    doc,
    reportTitle,
    subText,
    pageWidth,
    margin = 10,
    headerStartY,
    generatedByName,
    currentShelterDetails,
    leftLogoBase64,
    leftLogoFormat = 'PNG',
    leftLogoWidth = 0,
    leftLogoHeight = 0,
    rightLogoBase64,
    rightLogoFormat = 'PNG',
    rightLogoWidth = 0,
    rightLogoHeight = 0
  } = options;

  const leftLogoX = 10;
  const rightLogoX = pageWidth - 10;
  const logoYVal = 16;

  // Draw LEFT Logo
  if (leftLogoBase64) {
    try {
      doc.addImage(leftLogoBase64, leftLogoFormat, leftLogoX, logoYVal - leftLogoHeight / 2, leftLogoWidth, leftLogoHeight);
    } catch (error) {
      console.error('Failed to add left logo to PDF:', error);
    }
  }

  // Draw RIGHT Logo
  if (rightLogoBase64) {
    try {
      doc.addImage(rightLogoBase64, rightLogoFormat, rightLogoX - rightLogoWidth, logoYVal - rightLogoHeight / 2, rightLogoWidth, rightLogoHeight);
    } catch (error) {
      console.error('Failed to add right logo to PDF:', error);
    }
  }

  // --- HIGH-FIDELITY TOP HEADER SECTION ---
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(31, 41, 55);

  // Title
  doc.text(reportTitle, margin, headerStartY);

  // Subtext Logo label
  if (subText) {
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(107, 114, 128);
    doc.text(subText, margin, headerStartY + 4.5);
  }

  // Draw thin separator line
  doc.setDrawColor(229, 231, 235);
  doc.setLineWidth(0.4);
  doc.line(margin, headerStartY + 8, pageWidth - margin, headerStartY + 8);

  // Sign-off signature fields
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(55, 65, 81);

  const drawBoldLabelAndValue = (label: string, value: string, x: number, y: number) => {
    doc.setFont('helvetica', 'bold');
    doc.text(label, x, y);
    const labelWidth = doc.getTextWidth(label);
    doc.setFont('helvetica', 'normal');
    doc.text(value, x + labelWidth, y);
  };

  drawBoldLabelAndValue('Generated By: ', generatedByName, margin, headerStartY + 15);
  drawBoldLabelAndValue('Date & Time: ', moment().format('MM/DD/YYYY hh:mm A'), margin + 140, headerStartY + 15);

  const shelterName = currentShelterDetails?.name || 'All Managed Facilities';
  const dhsId = currentShelterDetails?.dhsid || '';
  const formattedPhone = currentShelterDetails?.phone ? `+1 ${formatPhoneNumber(currentShelterDetails.phone)}` : '-';
  const shelterEmail = currentShelterDetails?.email || currentShelterDetails?.billingEmail || '-';

  // Row 1: Facility Name and Phone Number
  drawBoldLabelAndValue('Facility Name: ', shelterName, margin, headerStartY + 20);
  drawBoldLabelAndValue('Phone Number: ', formattedPhone, margin + 140, headerStartY + 20);

  // Row 2: Facility Name DHSID and Email ID
  drawBoldLabelAndValue('DHS ID: ', dhsId || '-', margin, headerStartY + 25);
  drawBoldLabelAndValue('Email ID: ', shelterEmail, margin + 140, headerStartY + 25);

  // Row 3: Facility Address
  const addressParts = [];
  if (currentShelterDetails?.address) addressParts.push(currentShelterDetails.address);
  if (currentShelterDetails?.city) addressParts.push(currentShelterDetails.city);
  if (currentShelterDetails?.state) addressParts.push(currentShelterDetails.state);
  if (currentShelterDetails?.zipCode) addressParts.push(currentShelterDetails.zipCode);
  const addressLine = addressParts.join(', ');

  drawBoldLabelAndValue('Address: ', addressLine || '-', margin, headerStartY + 30);

  doc.line(margin, headerStartY + 34, pageWidth - margin, headerStartY + 34);
}

export interface PreparedHeaderData {
  leftLogoBase64: string | null;
  leftLogoFormat: string;
  leftLogoWidth: number;
  leftLogoHeight: number;
  rightLogoBase64: string | null;
  rightLogoFormat: string;
  rightLogoWidth: number;
  rightLogoHeight: number;
  currentShelter: any;
  headerStartY: number;
  tableStartY: number;
  organisationName?: string | null;
}

export async function preparePDFHeaderData(options: Omit<PDFHeaderOptions, 'doc' | 'reportTitle' | 'pageWidth' | 'pageHeight'>): Promise<PreparedHeaderData> {
  const {
    user,
    selectedShelterId,
    customShelter,
    hideAdminLogo = false,
    useShelterLogoOnLeft = false,
    customLeftLogo,
    customRightLogo,
    customOrganisationName,
    shelterName: customShelterName
  } = options;

  let currentShelter: any = null;
  let shelterId: string | undefined = undefined;

  // 1. Resolve Shelter ID
  if (selectedShelterId) {
    shelterId = selectedShelterId;
  } else if (user?.shelterId) {
    shelterId = typeof user.shelterId === 'object' ? user.shelterId._id : user.shelterId;
  } else if (customShelter) {
    shelterId = customShelter._id || customShelter.id;
  }

  // If user is employee/staff, resolve shelter ID by fetching user profile
  if (!shelterId && user && (user.role === 'employee' || user.role === 'staff')) {
    try {
      const { getMe } = await import('@/lib/api/employees');
      const meRes = await getMe();
      if (meRes.data?.shelterId) {
        shelterId = typeof meRes.data.shelterId === 'object'
          ? (meRes.data.shelterId as any)._id
          : meRes.data.shelterId;
      }
    } catch (err) {
      console.error('[pdfHelpers] Failed to fetch employee profile for shelter ID:', err);
    }
  }

  // 2. Fetch Shelter details if shelterId is present
  if (customShelter) {
    currentShelter = customShelter;
  } else if (shelterId) {
    try {
      let shelterRes;
      if (user?.role === 'shelter' && shelterId === (typeof user.shelterId === 'object' ? user.shelterId._id : user.shelterId)) {
        shelterRes = await getCurrentShelter();
      } else {
        shelterRes = await getShelterById(shelterId);
        if (shelterRes.error && user?.role === 'shelter') {
          shelterRes = await getCurrentShelter();
        }
      }
      if (shelterRes.data) {
        currentShelter = shelterRes.data;
      }
    } catch (error) {
      console.error('[pdfHelpers] Failed to fetch shelter details:', error);
    }
  }

  // 3. Fetch Logos & Organisation name
  let leftLogoUrl: string | null = null;
  let rightLogoUrl: string | null = null;
  let organisationName: string | null = customOrganisationName || null;

  if (shelterId) {
    try {
      const logoRes = await getShelterLogo(shelterId);
      if (logoRes.data) {
        leftLogoUrl = logoRes.data.organisationLogo || null;
        rightLogoUrl = logoRes.data.logo || logoRes.data.file || null;
        organisationName = logoRes.data.organisationName || organisationName || null;
      }
    } catch (error) {
      console.error('[pdfHelpers] Failed to fetch shelter logo:', error);
    }
  }

  // Fallback to currentShelter object fields if not populated from getShelterLogo API
  if (currentShelter) {
    if (!rightLogoUrl && currentShelter.logo) {
      rightLogoUrl = currentShelter.logo;
    }
    if (!leftLogoUrl && currentShelter.organisationId?.logo) {
      leftLogoUrl = currentShelter.organisationId.logo;
    }
    if (!organisationName && currentShelter.organisationId?.name) {
      organisationName = currentShelter.organisationId.name;
    }
  }

  // 4. DETERMINE LEFT LOGO Base64
  let leftSideLogoBase64: string | null = null;

  if (customLeftLogo) {
    leftSideLogoBase64 = await convertImageUrlToBase64(customLeftLogo);
  } else if (leftLogoUrl) {
    leftSideLogoBase64 = await convertImageUrlToBase64(leftLogoUrl);
  } else if (useShelterLogoOnLeft && user?.role === 'shelter') {
    if (typeof window !== 'undefined') {
      const storedLogo = localStorage.getItem('shelter_logo');
      if (storedLogo) {
        leftSideLogoBase64 = await convertImageUrlToBase64(storedLogo);
      }
    }
  }

  // Fallback to Admin logo if Left logo is not found and hideAdminLogo is false
  if (!leftSideLogoBase64 && !hideAdminLogo) {
    try {
      const adminLogoResponse = await getAdminLogo();
      if (adminLogoResponse.data) {
        const logoUrl = adminLogoResponse.data.logo || adminLogoResponse.data.file;
        if (logoUrl) {
          leftSideLogoBase64 = await convertImageUrlToBase64(logoUrl);
        }
      }
    } catch (error) {
      console.error('Failed to fetch admin logo:', error);
    }
  }

  // 5. DETERMINE RIGHT LOGO Base64
  let shelterLogoBase64: string | null = null;
  const rightLogoUrlToConvert = customRightLogo || rightLogoUrl;

  if (rightLogoUrlToConvert) {
    shelterLogoBase64 = await convertImageUrlToBase64(rightLogoUrlToConvert);
  }

  // Calculate dimensions
  const maxLogoHeight = 18;
  const maxLogoWidth = 28;

  const getScaledLogoDimensions = async (base64: string): Promise<{ w: number; h: number }> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const aspectRatio = img.naturalWidth / img.naturalHeight;
        let h = maxLogoHeight;
        let w = h * aspectRatio;
        if (w > maxLogoWidth) {
          w = maxLogoWidth;
          h = w / aspectRatio;
        }
        resolve({ w, h });
      };
      img.onerror = () => resolve({ w: maxLogoHeight, h: maxLogoHeight });
      img.src = base64;
    });
  };

  const normaliseBase64 = (raw: string): { dataUri: string; format: string } => {
    if (raw.startsWith('data:image')) {
      const mime = raw.match(/^data:(image\/[^;]+);/)?.[1] || 'image/png';
      const fmt = mime.includes('jpeg') || mime.includes('jpg') ? 'JPEG'
        : mime.includes('webp') ? 'WEBP'
        : mime.includes('gif') ? 'GIF'
        : 'PNG';
      return { dataUri: raw, format: fmt };
    }
    const fmt = raw.startsWith('/9j/') ? 'JPEG' : 'PNG';
    const mime = fmt === 'JPEG' ? 'image/jpeg' : 'image/png';
    return { dataUri: `data:${mime};base64,${raw}`, format: fmt };
  };

  let leftLogoFormat = 'PNG';
  let leftLogoWidth = 0;
  let leftLogoHeight = 0;
  let leftLogoDataUri: string | null = null;
  if (leftSideLogoBase64) {
    try {
      const { dataUri, format } = normaliseBase64(leftSideLogoBase64);
      leftLogoDataUri = dataUri;
      leftLogoFormat = format;
      const dims = await getScaledLogoDimensions(dataUri);
      leftLogoWidth = dims.w;
      leftLogoHeight = dims.h;
    } catch (e) {
      console.error(e);
    }
  }

  let rightLogoFormat = 'PNG';
  let rightLogoWidth = 0;
  let rightLogoHeight = 0;
  let rightLogoDataUri: string | null = null;
  if (shelterLogoBase64) {
    try {
      const { dataUri, format } = normaliseBase64(shelterLogoBase64);
      rightLogoDataUri = dataUri;
      rightLogoFormat = format;
      const dims = await getScaledLogoDimensions(dataUri);
      rightLogoWidth = dims.w;
      rightLogoHeight = dims.h;
    } catch (e) {
      console.error(e);
    }
  }

  const logoY = 16;
  const leftLogoBottom = leftLogoDataUri ? (logoY + leftLogoHeight / 2) : 10;
  const rightLogoBottom = rightLogoDataUri ? (logoY + rightLogoHeight / 2) : 10;
  const logosBottomY = Math.max(leftLogoBottom, rightLogoBottom, 16);
  const headerStartY = logosBottomY + 5;
  const tableStartY = headerStartY + 38;

  return {
    leftLogoBase64: leftLogoDataUri,
    leftLogoFormat,
    leftLogoWidth,
    leftLogoHeight,
    rightLogoBase64: rightLogoDataUri,
    rightLogoFormat,
    rightLogoWidth,
    rightLogoHeight,
    currentShelter,
    headerStartY,
    tableStartY,
    organisationName
  };
}

