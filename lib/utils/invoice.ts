import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface InvoiceData {
  id: string;
  planName: string;
  companyName: string; // or shelterName
  status: string;
  billingInterval: string;
  clientCount: number;
  unitPrice: number;
  totalAmount: number;
  yearCount?: number | null;
  monthCount?: number | null;
  startDate?: string | null;
  endDate?: string | null;
  createdAt?: string | null;
}

function formatMoney(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

function formatDate(dateStr: string | null | undefined) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function generateInvoicePDF(data: InvoiceData) {
  const doc = new jsPDF();

  // Header
  doc.setFontSize(28);
  doc.setTextColor(41, 128, 185);
  doc.text('INVOICE', 14, 25);

  doc.setFontSize(10);
  doc.setTextColor(80, 80, 80);
  const invoiceNumber = data.id.split('-')[0].toUpperCase();
  doc.text(`Invoice Number: INV-${invoiceNumber}`, 14, 35);
  doc.text(`Issue Date: ${formatDate(data.createdAt || data.startDate)}`, 14, 40);
  doc.text(`Status: ${data.status.toUpperCase()}`, 14, 45);

  // Bill To
  doc.setFontSize(12);
  doc.setTextColor(40, 40, 40);
  doc.setFont('helvetica', 'bold');
  doc.text('Bill To:', 14, 60);

  doc.setFontSize(11);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(80, 80, 80);
  // Specifically display "Company Name: " to fulfill the requirement
  doc.text(`Company Name: ${data.companyName || 'N/A'}`, 14, 67);

  // Subscription Details & Variables
  const isYearly = data.billingInterval === 'yearly';
  const durationCount = isYearly ? (data.yearCount || 1) * 12 : (data.monthCount || 1);
  const durationUnit = isYearly ? 'year' : 'month';
  const durationLabel = `${durationCount} ${durationUnit}${durationCount !== 1 ? 's' : ''}`;

  const clients = data.clientCount != null && data.clientCount > 0 ? data.clientCount : 1;
  const unitPrice = data.unitPrice != null ? data.unitPrice : 0;
  const actualTotal = data.totalAmount != null ? data.totalAmount : 0;

  // Calculate raw subtotal based on factors
  const calculatedSubtotal = unitPrice * clients * durationCount;

  // Derive any adjustments if the stored total differs from the calculated subtotal
  let discount = 0;
  let additionalCharges = 0;
  if (calculatedSubtotal > actualTotal) {
    discount = calculatedSubtotal - actualTotal;
  }

  let description = `${data.planName || 'Plan'} Plan Subscription\n`;
  description += `Billing Cycle: ${isYearly ? 'Yearly' : 'Monthly'}`;
  if (data.startDate) {
    description += `\nPeriod: ${formatDate(data.startDate)}`;
    if (data.endDate) description += ` to ${formatDate(data.endDate)}`;
  }

  autoTable(doc, {
    startY: 85,
    head: [['Description', 'Qty (Clients)', 'Duration', 'Unit Price', 'Line Total']],
    body: [
      [
        description,
        clients.toString(),
        durationLabel,
        formatMoney(Number(unitPrice)),
        formatMoney(Number(calculatedSubtotal)),
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: [41, 128, 185], textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 10, cellPadding: 6, textColor: [60, 60, 60] },
    columnStyles: {
      0: { cellWidth: 80 },
      1: { halign: 'center' },
      2: { halign: 'center' },
      3: { halign: 'right' },
      4: { halign: 'right', fontStyle: 'bold' }
    }
  });

  // Summary / Breakdown Calculations
  const finalY = (doc as any).lastAutoTable.finalY || 120;
  const summaryX_label = 130;
  const summaryX_value = 185;
  let currentY = finalY + 15;

  doc.setFontSize(10);
  doc.setTextColor(80, 80, 80);

  // Subtotal
  doc.text('Subtotal:', summaryX_label, currentY);
  doc.text(formatMoney(calculatedSubtotal), summaryX_value, currentY, { align: 'right' });
  currentY += 8;

  // Taxes
  doc.text('Taxes (0%):', summaryX_label, currentY);
  doc.text(formatMoney(0), summaryX_value, currentY, { align: 'right' });
  currentY += 8;

  // Discounts
  if (discount > 0) {
    doc.setTextColor(231, 76, 60); // Red color for discounts
    doc.text('Discounts:', summaryX_label, currentY);
    doc.text(`-${formatMoney(discount)}`, summaryX_value, currentY, { align: 'right' });
    currentY += 8;
  }



  // Grand Total Line
  doc.setDrawColor(200, 200, 200);
  doc.line(summaryX_label, currentY - 3, summaryX_value, currentY - 3);

  currentY += 4;
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(40, 40, 40);
  doc.text('Grand Total:', summaryX_label, currentY);
  doc.text(formatMoney(actualTotal), summaryX_value, currentY, { align: 'right' });

  // Notes / Terms
  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(120, 120, 120);
  const notesY = currentY + 30;
  doc.text('Notes:', 14, notesY);
  doc.text('All amounts are in USD.', 14, notesY + 5);
  doc.text('Thank you for your business. For any billing inquiries, please contact support.', 14, notesY + 10);

  // Save the PDF
  doc.save(`Invoice_${data.companyName?.replace(/[^a-zA-Z0-9]/g, '_') || 'Sub'}_${data.id.split('-')[0]}.pdf`);
}
