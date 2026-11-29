import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Entry, Settings } from '../lib/types';
import { formatIST, getMonthBoundsIST } from '../lib/time';
import { formatHoursDecimal } from '../lib/format';
import { checkIsOvernight } from '../lib/calc';
import { parseISO } from 'date-fns';

export function generateReportPdf(
  monthStr: string,
  entries: Entry[],
  settings: Settings,
  showEarnings: boolean
): Blob {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const { start, end } = getMonthBoundsIST(monthStr);
  const monthDate = parseISO(`${monthStr}-01`);
  const monthName = formatIST(monthDate, 'MMMM yyyy');
  const periodStr = `${monthName} (${formatIST(start, 'dd MMM yyyy')} – ${formatIST(end, 'dd MMM yyyy')})`;
  const generatedStr = formatIST(new Date(), 'dd MMM yyyy, hh:mm a') + ' IST';

  // 1. Header Block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(15, 23, 42); // slate-900
  doc.text('Work Report', 15, 20);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105); // slate-600

  let currentY = 28;
  doc.text(`Name:`, 15, currentY);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(settings.full_name, 40, currentY);

  if (settings.employer_name) {
    currentY += 6;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(`Employer:`, 15, currentY);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(settings.employer_name, 40, currentY);
  }

  currentY += 6;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Period:`, 15, currentY);
  doc.setTextColor(15, 23, 42);
  doc.text(periodStr, 40, currentY);

  currentY += 6;
  doc.setTextColor(71, 85, 105);
  doc.text(`Generated:`, 15, currentY);
  doc.setTextColor(15, 23, 42);
  doc.text(generatedStr, 40, currentY);

  // 2. Prepare Table Data
  // Sort entries: ascending by date, then shifts before events on same date
  const sorted = [...entries].sort((a, b) => {
    if (a.work_date !== b.work_date) return a.work_date.localeCompare(b.work_date);
    if (a.type !== b.type) return a.type === 'shift' ? -1 : 1;
    return (a.in_time || '').localeCompare(b.in_time || '');
  });

  const hasNotes = sorted.some((e) => !!e.notes);

  const headRow: string[] = ['Date', 'Day', 'Type', 'In', 'Out', 'Break', 'Hours'];
  if (showEarnings) {
    headRow.push('Rate', 'Amount');
  }
  if (hasNotes) {
    headRow.push('Notes');
  }

  const bodyRows: (string | number)[][] = sorted.map((entry) => {
    const isShift = entry.type === 'shift';
    const dateFormatted = formatIST(entry.work_date, 'dd MMM yyyy');
    const dayFormatted = formatIST(entry.work_date, 'EEE');
    const typeLabel = isShift
      ? 'Shift'
      : `Event: ${entry.event?.name || entry.notes || 'Event'}`;

    const isOvernight = isShift && entry.in_time && entry.out_time ? checkIsOvernight(entry.in_time, entry.out_time) : false;
    const inDisplay = isShift && entry.in_time ? entry.in_time.slice(0, 5) : '—';
    const outDisplay = isShift && entry.out_time
      ? `${entry.out_time.slice(0, 5)}${isOvernight ? ' (+1)' : ''}`
      : '—';
    const breakDisplay = isShift && entry.break_minutes > 0 ? `${entry.break_minutes} min` : '—';
    const hoursDisplay = formatHoursDecimal(entry.hours);

    const row: (string | number)[] = [
      dateFormatted,
      dayFormatted,
      typeLabel,
      inDisplay,
      outDisplay,
      breakDisplay,
      hoursDisplay,
    ];

    if (showEarnings) {
      row.push(
        entry.rate != null ? `Rs. ${Number(entry.rate).toFixed(2)}` : '—',
        entry.amount != null ? `Rs. ${Number(entry.amount).toFixed(2)}` : '—'
      );
    }

    if (hasNotes) {
      row.push(entry.notes || '');
    }

    return row;
  });

  // 3. Render Table
  autoTable(doc, {
    startY: currentY + 8,
    margin: { left: 15, right: 15 },
    head: [headRow],
    body: bodyRows,
    theme: 'striped',
    headStyles: {
      fillColor: [5, 150, 105], // emerald-600
      textColor: 255,
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8,
      textColor: [15, 23, 42],
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252], // slate-50
    },
    didParseCell: (data) => {
      // Lightly tint event rows
      const rawRow = sorted[data.row.index];
      if (data.section === 'body' && rawRow && rawRow.type === 'event') {
        data.cell.styles.fillColor = [245, 243, 255]; // purple-50
      }
    },
  });

  // 4. Summary Calculation
  const daysWorkedSet = new Set(sorted.map((e) => e.work_date));
  const shiftHours = sorted
    .filter((e) => e.type === 'shift')
    .reduce((sum, e) => sum + (Number(e.hours) || 0), 0);
  const eventHours = sorted
    .filter((e) => e.type === 'event')
    .reduce((sum, e) => sum + (Number(e.hours) || 0), 0);
  const totalHours = shiftHours + eventHours;
  const totalAmount = sorted.reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

  // Group by rate if multiple rates
  const rateBreakdown = sorted.reduce<Record<number, { hours: number; amount: number }>>((acc, e) => {
    if (e.rate != null) {
      const r = Number(e.rate);
      if (!acc[r]) acc[r] = { hours: 0, amount: 0 };
      acc[r].hours += Number(e.hours) || 0;
      acc[r].amount += Number(e.amount) || 0;
    }
    return acc;
  }, {});

  const distinctRates = Object.keys(rateBreakdown);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let finalY = (doc as any).lastAutoTable.finalY + 10;
  if (finalY > 230) {
    doc.addPage();
    finalY = 20;
  }

  // Render Summary Box
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text('Summary', 15, finalY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);

  finalY += 6;
  doc.text(`Days worked:`, 15, finalY);
  doc.text(`${daysWorkedSet.size}`, 65, finalY);

  finalY += 5;
  doc.text(`Shift hours:`, 15, finalY);
  doc.text(`${formatHoursDecimal(shiftHours)}`, 65, finalY);

  finalY += 5;
  doc.text(`Event hours:`, 15, finalY);
  doc.text(`${formatHoursDecimal(eventHours)}`, 65, finalY);

  finalY += 5;
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(`Total hours:`, 15, finalY);
  doc.text(`${formatHoursDecimal(totalHours)}`, 65, finalY);

  if (showEarnings) {
    finalY += 6;
    doc.text(`Total amount:`, 15, finalY);
    doc.setTextColor(5, 150, 105);
    doc.text(`Rs. ${Number(totalAmount).toFixed(2)}`, 65, finalY);

    if (distinctRates.length > 1) {
      finalY += 6;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('Rate Breakdown:', 15, finalY);
      for (const rStr of distinctRates) {
        finalY += 4;
        const r = Number(rStr);
        const item = rateBreakdown[r];
        doc.text(
          `• ${formatHoursDecimal(item.hours)} hrs @ Rs. ${r.toFixed(2)} = Rs. ${item.amount.toFixed(2)}`,
          20,
          finalY
        );
      }
    }
  }

  // 5. Signature Footer & Page Numbers
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    // Signatures only on last page
    if (i === totalPages) {
      const sigY = 270;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(100, 116, 139);
      doc.text('Signature: __________________________', 15, sigY);
      doc.text('Approved by: __________________________', 115, sigY);
    }

    // Page number on every page
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(`Page ${i} of ${totalPages}`, 195, 287, { align: 'right' });
  }

  return doc.output('blob');
}
