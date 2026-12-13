import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { formatDateID, formatRupiah } from './format';

export interface ExportColumn {
  header: string;
  key: string;
  align?: 'left' | 'right' | 'center';
}

export interface ExportSummaryItem {
  label: string;
  value: string;
}

export function downloadCSV(
  filename: string,
  columns: ExportColumn[],
  rows: Record<string, string | number>[]
): void {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes(';')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const headerLine = columns.map((c) => escapeCell(c.header)).join(',');
  const dataLines = rows.map((row) =>
    columns.map((c) => escapeCell(row[c.key] ?? '')).join(',')
  );

  // UTF-8 BOM so Microsoft Excel reads Indonesian characters cleanly
  const csvContent = '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename.endsWith('.csv') ? filename : `${filename}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadExcel(
  filename: string,
  sheetName: string,
  organizationName: string,
  reportTitle: string,
  periodSubtitle: string,
  summaryItems: ExportSummaryItem[],
  columns: ExportColumn[],
  rows: Record<string, string | number>[]
): void {
  const aoa: (string | number)[][] = [
    [organizationName],
    [reportTitle],
    [periodSubtitle],
    [],
    ...summaryItems.map((s) => [s.label, s.value]),
    [],
    columns.map((c) => c.header),
    ...rows.map((r) => columns.map((c) => r[c.key] ?? '')),
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = columns.map((c) => ({
    wch: Math.max(c.header.length + 4, 16),
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function downloadPDF(
  filename: string,
  organizationName: string,
  treasurerName: string,
  reportTitle: string,
  periodSubtitle: string,
  summaryItems: ExportSummaryItem[],
  columns: ExportColumn[],
  rows: Record<string, string | number>[]
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  // Navy header bar
  doc.setFillColor(15, 41, 74); // #0F294A
  doc.rect(0, 0, 210, 28, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('KasKita — Laporan Keuangan', 14, 12);

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(organizationName, 14, 19);
  doc.text(`Dicetak: ${formatDateID(new Date().toISOString())}`, 196, 19, { align: 'right' });

  // Report title
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(reportTitle, 14, 38);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(periodSubtitle, 14, 44);

  // Summary block
  let startY = 50;
  if (summaryItems.length > 0) {
    autoTable(doc, {
      startY,
      head: [['Ringkasan', 'Nilai']],
      body: summaryItems.map((item) => [item.label, item.value]),
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 2.5 },
      headStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: 'bold' },
      columnStyles: {
        0: { cellWidth: 90 },
        1: { halign: 'right', fontStyle: 'bold' },
      },
      margin: { left: 14, right: 14 },
    });
    startY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY
      ? (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8
      : 82;
  }

  // Main table
  const columnStyles: Record<number, { halign?: 'left' | 'right' | 'center' }> = {};
  columns.forEach((col, idx) => {
    if (col.align) {
      columnStyles[idx] = { halign: col.align };
    }
  });

  autoTable(doc, {
    startY,
    head: [columns.map((c) => c.header)],
    body:
      rows.length > 0
        ? rows.map((r) => columns.map((c) => String(r[c.key] ?? '')))
        : [['Tidak ada data pada rentang filter yang dipilih.', ...Array(Math.max(0, columns.length - 1)).fill('')]],
    theme: 'striped',
    styles: { fontSize: 8.5, cellPadding: 2.5, textColor: [15, 23, 42] },
    headStyles: { fillColor: [15, 41, 74], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles,
    margin: { left: 14, right: 14 },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? startY + 20;

  // Treasurer signature block if space permits
  const pageHeight = doc.internal.pageSize.getHeight();
  const sigY = finalY + 14 > pageHeight - 30 ? 25 : finalY + 14;
  if (finalY + 14 > pageHeight - 30) {
    doc.addPage();
  }

  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  doc.text('Mengetahui,', 145, sigY);
  doc.text('Bendahara', 145, sigY + 5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text(treasurerName || 'Bendahara', 145, sigY + 22);

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

export function formatAmountForReport(val: number): string {
  return formatRupiah(val);
}
