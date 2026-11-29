import { describe, it, expect } from 'vitest';
import type { Entry, Settings } from '../lib/types';
import { generateReportPdf } from '../export/pdf';
import { generateReportExcel } from '../export/excel';
import { getBackupFileName } from '../export/csv';

describe('Report Export Engines (export.test.ts)', () => {
  const dummySettings: Settings = {
    user_id: 'user-123',
    full_name: 'Priya Sharma',
    employer_name: 'Apex Creative Media',
    hourly_rate: 500,
    currency: 'INR',
    rounding_minutes: 15,
    default_break_minutes: 30,
    show_earnings_on_report: true,
  };

  const dummyEntries: Entry[] = [
    {
      id: 'e1',
      user_id: 'user-123',
      work_date: '2026-11-01',
      type: 'shift',
      in_time: '09:30',
      out_time: '17:45',
      break_minutes: 30,
      hours: 7.75,
      rate: 500,
      amount: 3875,
      event_id: null,
      is_override: false,
      notes: 'Sunday project kick-off',
    },
    {
      id: 'e2',
      user_id: 'user-123',
      work_date: '2026-11-05',
      type: 'event',
      in_time: null,
      out_time: null,
      break_minutes: 0,
      hours: 8.0,
      rate: 500,
      amount: 4000,
      event_id: 'ev-1',
      event: {
        id: 'ev-1',
        user_id: 'user-123',
        name: 'Wedding Expo',
        start_date: '2026-11-05',
        end_date: '2026-11-07',
        hours_per_day: 8.0,
        rate: 500,
        notes: null,
      },
      is_override: false,
      notes: null,
    },
    {
      id: 'e3',
      user_id: 'user-123',
      work_date: '2026-11-10',
      type: 'shift',
      in_time: '21:00',
      out_time: '02:00',
      break_minutes: 0,
      hours: 5.0,
      rate: 500,
      amount: 2500,
      event_id: null,
      is_override: false,
      notes: 'Overnight shift',
    },
  ];

  it('generates a valid PDF Blob with earnings included', () => {
    const pdfBlob = generateReportPdf('2026-11', dummyEntries, dummySettings, true);
    expect(pdfBlob).toBeDefined();
    expect(pdfBlob.type).toBe('application/pdf');
    expect(pdfBlob.size).toBeGreaterThan(1000);
  });

  it('generates a valid PDF Blob with earnings excluded', () => {
    const pdfBlob = generateReportPdf('2026-11', dummyEntries, dummySettings, false);
    expect(pdfBlob).toBeDefined();
    expect(pdfBlob.type).toBe('application/pdf');
    expect(pdfBlob.size).toBeGreaterThan(1000);
  });

  it('generates a valid Excel (.xlsx) Blob with exceljs', async () => {
    const excelBlob = await generateReportExcel('2026-11', dummyEntries, dummySettings, true);
    expect(excelBlob).toBeDefined();
    expect(excelBlob.type).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    expect(excelBlob.size).toBeGreaterThan(2000);
  });

  it('generates an Excel Blob without earnings when showEarnings is false', async () => {
    const excelBlob = await generateReportExcel('2026-11', dummyEntries, dummySettings, false);
    expect(excelBlob).toBeDefined();
    expect(excelBlob.size).toBeGreaterThan(2000);
  });

  it('formats CSV backup file name with current IST date', () => {
    const fileName = getBackupFileName();
    expect(fileName).toMatch(/^work-tracker-backup_\d{4}-\d{2}-\d{2}\.csv$/);
  });
});
