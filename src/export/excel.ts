import ExcelJS from 'exceljs';
import type { Entry, Settings } from '../lib/types';
import { formatIST, getMonthBoundsIST } from '../lib/time';
import { checkIsOvernight } from '../lib/calc';
import { parseISO } from 'date-fns';

export async function generateReportExcel(
  monthStr: string,
  entries: Entry[],
  settings: Settings,
  showEarnings: boolean
): Promise<Blob> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = settings.full_name || 'Work Tracker';
  workbook.created = new Date();

  const { start, end } = getMonthBoundsIST(monthStr);
  const monthDate = parseISO(`${monthStr}-01`);
  const sheetName = formatIST(monthDate, 'MMMM yyyy');
  const worksheet = workbook.addWorksheet(sheetName);

  // 1. Header Information Block (Rows 1-5)
  worksheet.addRow(['Work Report']);
  worksheet.getCell('A1').font = { bold: true, size: 16, color: { argb: 'FF0F172A' } };

  worksheet.addRow(['Name:', settings.full_name]);
  worksheet.getCell('A2').font = { bold: true, color: { argb: 'FF475569' } };

  if (settings.employer_name) {
    worksheet.addRow(['Employer:', settings.employer_name]);
    worksheet.getCell('A3').font = { bold: true, color: { argb: 'FF475569' } };
  } else {
    worksheet.addRow(['Employer:', '—']);
  }

  const periodStr = `${sheetName} (${formatIST(start, 'dd MMM yyyy')} – ${formatIST(end, 'dd MMM yyyy')})`;
  worksheet.addRow(['Period:', periodStr]);
  worksheet.getCell('A4').font = { bold: true, color: { argb: 'FF475569' } };

  const generatedStr = formatIST(new Date(), 'dd MMM yyyy, hh:mm a') + ' IST';
  worksheet.addRow(['Generated:', generatedStr]);
  worksheet.getCell('A5').font = { bold: true, color: { argb: 'FF475569' } };

  worksheet.addRow([]); // Blank spacer row 6

  // 2. Table Header (Row 7)
  const headerCols = ['Date', 'Day', 'Type', 'In Time', 'Out Time', 'Break (mins)', 'Hours'];
  if (showEarnings) {
    headerCols.push('Rate (INR)', 'Amount (INR)');
  }
  headerCols.push('Notes');

  const headerRow = worksheet.addRow(headerCols);
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF059669' }, // Emerald-600
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  });

  // Freeze panes below table header (Row 7)
  worksheet.views = [{ state: 'frozen', ySplit: 7 }];

  // 3. Populate Rows
  const sorted = [...entries].sort((a, b) => {
    if (a.work_date !== b.work_date) return a.work_date.localeCompare(b.work_date);
    if (a.type !== b.type) return a.type === 'shift' ? -1 : 1;
    return (a.in_time || '').localeCompare(b.in_time || '');
  });

  const startDataRow = 8;
  sorted.forEach((entry) => {
    const isShift = entry.type === 'shift';
    const isOvernight = isShift && entry.in_time && entry.out_time ? checkIsOvernight(entry.in_time, entry.out_time) : false;
    const inDisplay = isShift && entry.in_time ? entry.in_time.slice(0, 5) : '—';
    const outDisplay = isShift && entry.out_time
      ? `${entry.out_time.slice(0, 5)}${isOvernight ? ' (+1)' : ''}`
      : '—';

    const rowData: (string | number | null)[] = [
      formatIST(entry.work_date, 'dd MMM yyyy'),
      formatIST(entry.work_date, 'EEE'),
      isShift ? 'Shift' : `Event: ${entry.event?.name || entry.notes || 'Event'}`,
      inDisplay,
      outDisplay,
      isShift ? entry.break_minutes : 0,
      entry.hours != null ? Number(entry.hours) : 0,
    ];

    if (showEarnings) {
      rowData.push(
        entry.rate != null ? Number(entry.rate) : 0,
        entry.amount != null ? Number(entry.amount) : 0
      );
    }

    rowData.push(entry.notes || '');

    const row = worksheet.addRow(rowData);

    // Light purple tint for event rows
    if (!isShift) {
      row.eachCell((cell) => {
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFF5F3FF' },
        };
      });
    }

    // Number formatting for numeric columns
    // Hours is col 7 (G)
    const hoursCell = row.getCell(7);
    hoursCell.numFmt = '0.00';

    if (showEarnings) {
      // Rate is col 8 (H)
      const rateCell = row.getCell(8);
      rateCell.numFmt = '₹#,##0.00';

      // Amount is col 9 (I)
      const amountCell = row.getCell(9);
      amountCell.numFmt = '₹#,##0.00';
    }
  });

  const endDataRow = startDataRow + sorted.length - 1;

  // 4. Totals Row using Excel SUM() formula
  if (sorted.length > 0) {
    const totalsData: (string | { formula: string })[] = [
      'Total',
      '',
      '',
      '',
      '',
      '',
      { formula: `SUM(G${startDataRow}:G${endDataRow})` },
    ];

    if (showEarnings) {
      totalsData.push('', { formula: `SUM(I${startDataRow}:I${endDataRow})` });
    }

    totalsData.push('');

    const totalsRow = worksheet.addRow(totalsData);
    totalsRow.eachCell((cell) => {
      cell.font = { bold: true };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF1F5F9' }, // slate-100
      };
    });

    const hoursTotalCell = totalsRow.getCell(7);
    hoursTotalCell.numFmt = '0.00';

    if (showEarnings) {
      const amountTotalCell = totalsRow.getCell(9);
      amountTotalCell.numFmt = '₹#,##0.00';
    }
  }

  // 5. Auto Column Widths
  worksheet.columns.forEach((col) => {
    let maxLength = 12;
    col.eachCell?.({ includeEmpty: false }, (cell) => {
      const valStr = cell.value ? cell.value.toString() : '';
      maxLength = Math.max(maxLength, valStr.length + 3);
    });
    col.width = Math.min(maxLength, 35);
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
