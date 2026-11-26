import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function formatMoney(amount: number | undefined | null, currency = 'MAD'): string {
  const num = Number(amount || 0);
  return `${num.toLocaleString('fr-FR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

export function formatDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function normalizeWhatsappPhone(phone: string): string {
  const cleaned = String(phone || '').replace(/[^\d+]/g, '');
  if (cleaned.startsWith('+')) return cleaned.slice(1);
  if (cleaned.startsWith('00')) return cleaned.slice(2);
  if (cleaned.startsWith('0') && cleaned.length === 10) {
    return `212${cleaned.slice(1)}`;
  }
  return cleaned;
}

export function buildWhatsappUrl(phone: string, message: string): string {
  const normalized = normalizeWhatsappPhone(phone);
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}

export function interpolateTemplate(
  template: string,
  vars: Record<string, string | number>
): string {
  let out = template;
  for (const [k, v] of Object.entries(vars)) {
    out = out.replaceAll(`{${k}}`, String(v ?? ''));
  }
  return out;
}

export function exportToCsv(filename: string, rows: Record<string, any>[]) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const csvLines = [
    headers.join(';'),
    ...rows.map((r) =>
      headers
        .map((h) => `"${String(r[h] ?? '').replaceAll('"', '""')}"`)
        .join(';')
    ),
  ];
  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportToExcel(filename: string, sheetName: string, rows: Record<string, any>[]) {
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`);
}

export function generateInvoicePdf(docData: {
  companyName: string;
  address?: string;
  phone?: string;
  currency: string;
  number: string;
  docType: string;
  issueDate: string;
  clientName: string;
  clientPhone?: string;
  items: Array<{ name: string; quantity: number; unitPrice: number; lineTotal?: number }>;
  subtotal: number;
  taxAmount: number;
  total: number;
  paidAmount: number;
  notes?: string;
}) {
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.setTextColor(11, 19, 43);
  doc.text(docData.companyName || 'OPTIVISION PRO', 14, 20);

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  if (docData.address) doc.text(docData.address, 14, 26);
  if (docData.phone) doc.text(`Tél : ${docData.phone}`, 14, 31);

  doc.setFontSize(15);
  doc.setTextColor(37, 99, 235);
  doc.text(`${docData.docType} N° ${docData.number}`, 140, 20);
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Date : ${docData.issueDate}`, 140, 27);
  doc.text(`Client : ${docData.clientName}`, 140, 33);
  if (docData.clientPhone) doc.text(`Tél client : ${docData.clientPhone}`, 140, 38);

  autoTable(doc, {
    startY: 48,
    head: [['Désignation', 'Qté', 'Prix Unitaire', 'Total']],
    body: docData.items.map((it) => [
      it.name,
      String(it.quantity),
      formatMoney(it.unitPrice, docData.currency),
      formatMoney(it.lineTotal ?? it.unitPrice * it.quantity, docData.currency),
    ]),
    styles: { fontSize: 9 },
    headStyles: { fillColor: [11, 19, 43] },
  });

  const finalY = (doc as any).lastAutoTable?.finalY || 90;
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`Sous-total : ${formatMoney(docData.subtotal, docData.currency)}`, 135, finalY + 12);
  doc.text(`TVA incluse : ${formatMoney(docData.taxAmount, docData.currency)}`, 135, finalY + 18);
  doc.setFontSize(12);
  doc.text(`Total TTC : ${formatMoney(docData.total, docData.currency)}`, 135, finalY + 26);
  doc.setFontSize(10);
  doc.text(`Payé : ${formatMoney(docData.paidAmount, docData.currency)}`, 135, finalY + 33);
  doc.text(
    `Reste à payer : ${formatMoney(Math.max(0, docData.total - docData.paidAmount), docData.currency)}`,
    135,
    finalY + 39
  );

  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Document commercial généré par OPTIVISION PRO — Validation fiscale locale requise selon régime applicable.',
    14,
    282
  );

  doc.save(`${docData.number}.pdf`);
}

export function generateReportPdf(title: string, columns: string[], rows: (string | number)[][]) {
  const doc = new jsPDF();
  doc.setFontSize(15);
  doc.setTextColor(11, 19, 43);
  doc.text(`OPTIVISION PRO — ${title}`, 14, 18);
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(`Généré le ${new Date().toLocaleString('fr-FR')}`, 14, 24);

  autoTable(doc, {
    startY: 30,
    head: [columns],
    body: rows.map((r) => r.map((c) => String(c))),
    styles: { fontSize: 8.5 },
    headStyles: { fillColor: [37, 99, 235] },
  });

  doc.save(`${title.toLowerCase().replace(/\s+/g, '_')}.pdf`);
}
