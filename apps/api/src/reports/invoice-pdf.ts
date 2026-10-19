import PDFDocument from 'pdfkit';
import type { Store } from '@prisma/client';

export interface InvoiceData {
  store: Store;
  range: { from: Date; to: Date };
  totalOrders: number;
  totalSales: number;
  totalDiscount: number;
  totalDeliveryFee: number;
  totalGst: number;
  byPaymentMethod: { key: string; count: number; amount: number }[];
  gstBreakup: { rate: number; taxable: number; tax: number }[];
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  CASH: 'Cash',
  COD: 'Cash on delivery',
  RAZORPAY: 'Online (Razorpay)',
  UPI_COUNTER: 'UPI (counter)',
  CARD_COUNTER: 'Card (counter)',
  UPI_COD: 'UPI (delivery)',
};

// Matches the brand green used across the admin/customer apps
// (tailwind.config.js brand.600 / customer theme colors.primary).
const BRAND = '#16A34A';
const BRAND_DARK = '#15803D';
const BRAND_LIGHT = '#DCFCE7';
const TEXT = '#1F2937';
const MUTED = '#6B7280';
const BORDER = '#E5E7EB';

const PAGE_WIDTH = 595.28; // A4 in points
const MARGIN = 50;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

function rupees(paise: number): string {
  return `Rs. ${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function sectionTitle(doc: PDFKit.PDFDocument, title: string) {
  const y = doc.y;
  doc.rect(MARGIN, y, 4, 14).fill(BRAND);
  doc.fillColor(TEXT).font('Helvetica-Bold').fontSize(12).text(title, MARGIN + 10, y);
  doc.moveDown(0.6);
}

function statTile(
  doc: PDFKit.PDFDocument,
  x: number,
  y: number,
  width: number,
  label: string,
  value: string,
) {
  doc.roundedRect(x, y, width, 54, 6).fill(BRAND_LIGHT);
  doc
    .fillColor(BRAND_DARK)
    .font('Helvetica-Bold')
    .fontSize(15)
    .text(value, x + 12, y + 10, { width: width - 24 });
  doc
    .fillColor(MUTED)
    .font('Helvetica')
    .fontSize(8)
    .text(label.toUpperCase(), x + 12, y + 34, { width: width - 24, characterSpacing: 0.3 });
}

// A lightweight styled table: a brand-colored header row, alternating
// zebra striping, right-aligned numeric columns — everything after the
// header is just (label, ...values) rows, so both the GST and payment
// tables below can share this one renderer.
function table(
  doc: PDFKit.PDFDocument,
  columns: { label: string; width: number; align?: 'left' | 'right' }[],
  rows: string[][],
  options?: { boldLastRow?: boolean },
) {
  const startX = MARGIN;
  const rowHeight = 22;
  const tableTop = doc.y;
  let y = tableTop;

  // Header
  doc.rect(startX, y, CONTENT_WIDTH, rowHeight).fill(BRAND);
  let x = startX;
  doc.font('Helvetica-Bold').fontSize(9).fillColor('#fff');
  for (const col of columns) {
    doc.text(col.label, x + 8, y + 7, { width: col.width - 16, align: col.align ?? 'left' });
    x += col.width;
  }
  y += rowHeight;

  rows.forEach((cells, i) => {
    const isLast = options?.boldLastRow && i === rows.length - 1;
    if (!isLast && i % 2 === 1) {
      doc.rect(startX, y, CONTENT_WIDTH, rowHeight).fill('#F9FAFB');
    }
    if (isLast) {
      doc.moveTo(startX, y).lineTo(startX + CONTENT_WIDTH, y).strokeColor(BORDER).stroke();
    }
    x = startX;
    doc.font(isLast ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).fillColor(TEXT);
    cells.forEach((cell, ci) => {
      const col = columns[ci];
      doc.text(cell, x + 8, y + 7, { width: col.width - 16, align: col.align ?? 'left' });
      x += col.width;
    });
    y += rowHeight;
  });

  doc.rect(startX, tableTop, CONTENT_WIDTH, y - tableTop).strokeColor(BORDER).stroke();
  doc.y = y;
  doc.moveDown(0.5);
}

// A one-page daily/period sales summary, laid out like a clean tax
// invoice a shop owner can hand to their accountant or file for GST —
// not a per-order itemization (every order already has its own receipt/
// online confirmation), just the period's consolidated totals and GST
// breakup.
export function buildInvoicePdf(data: InvoiceData): PDFKit.PDFDocument {
  const doc = new PDFDocument({ size: 'A4', margin: 0 });
  const { store } = data;

  // Header band
  const headerHeight = store.gstin || store.phone ? 92 : 78;
  doc.rect(0, 0, PAGE_WIDTH, headerHeight).fill(BRAND);
  doc
    .fillColor('#fff')
    .font('Helvetica-Bold')
    .fontSize(20)
    .text(store.name, MARGIN, 22, { width: CONTENT_WIDTH, align: 'center' });
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor('#DCFCE7')
    .text(store.address, MARGIN, 48, { width: CONTENT_WIDTH, align: 'center' });
  const subLine = [
    store.gstin ? `GSTIN: ${store.gstin}` : null,
    store.phone ? `Ph: ${store.phone}` : null,
  ]
    .filter(Boolean)
    .join('     ');
  if (subLine) {
    doc.fontSize(8).text(subLine, MARGIN, 64, { width: CONTENT_WIDTH, align: 'center' });
  }

  doc.y = headerHeight + 20;
  doc
    .fillColor(TEXT)
    .font('Helvetica-Bold')
    .fontSize(14)
    .text('SALES SUMMARY', MARGIN, doc.y, { width: CONTENT_WIDTH, align: 'center' });
  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor(MUTED)
    .text(`${formatDate(data.range.from)}  —  ${formatDate(data.range.to)}`, {
      width: CONTENT_WIDTH,
      align: 'center',
    });
  doc.moveDown(1.2);

  // Stat tiles
  const tileGap = 12;
  const tileWidth = (CONTENT_WIDTH - tileGap * 2) / 3;
  const tilesY = doc.y;
  statTile(doc, MARGIN, tilesY, tileWidth, 'Total Orders', String(data.totalOrders));
  statTile(
    doc,
    MARGIN + tileWidth + tileGap,
    tilesY,
    tileWidth,
    'Net Sales (incl. GST)',
    rupees(data.totalSales),
  );
  statTile(
    doc,
    MARGIN + (tileWidth + tileGap) * 2,
    tilesY,
    tileWidth,
    'Total GST Collected',
    rupees(data.totalGst),
  );
  doc.y = tilesY + 54 + 24;

  if (data.totalDiscount > 0 || data.totalDeliveryFee > 0) {
    doc.font('Helvetica').fontSize(9).fillColor(MUTED);
    const notes: string[] = [];
    notes.push(`Gross sales before discount: ${rupees(data.totalSales + data.totalDiscount)}`);
    if (data.totalDiscount > 0) notes.push(`Discounts given: ${rupees(data.totalDiscount)}`);
    if (data.totalDeliveryFee > 0) notes.push(`Delivery fees collected: ${rupees(data.totalDeliveryFee)}`);
    doc.text(notes.join('    ·    '), MARGIN, doc.y, { width: CONTENT_WIDTH, align: 'center' });
    doc.moveDown(1.2);
  }

  sectionTitle(doc, 'GST Breakup');
  const gstColumns = [
    { label: 'GST Rate', width: CONTENT_WIDTH * 0.2 },
    { label: 'Taxable Value', width: CONTENT_WIDTH * 0.27, align: 'right' as const },
    { label: 'GST Amount', width: CONTENT_WIDTH * 0.27, align: 'right' as const },
    { label: 'Total', width: CONTENT_WIDTH * 0.26, align: 'right' as const },
  ];
  const gstRows =
    data.gstBreakup.length === 0
      ? [['No sales in this range.', '', '', '']]
      : [
          ...data.gstBreakup.map((g) => [
            `${g.rate}%`,
            rupees(g.taxable),
            rupees(g.tax),
            rupees(g.taxable + g.tax),
          ]),
          ['Total', '', rupees(data.totalGst), ''],
        ];
  table(doc, gstColumns, gstRows, { boldLastRow: data.gstBreakup.length > 0 });

  doc.moveDown(0.8);
  sectionTitle(doc, 'Sales by Payment Method');
  const paymentColumns = [
    { label: 'Method', width: CONTENT_WIDTH * 0.6 },
    { label: 'Orders', width: CONTENT_WIDTH * 0.15, align: 'right' as const },
    { label: 'Amount', width: CONTENT_WIDTH * 0.25, align: 'right' as const },
  ];
  const paymentRows =
    data.byPaymentMethod.length === 0
      ? [['No sales in this range.', '', '']]
      : data.byPaymentMethod.map((p) => [
          PAYMENT_METHOD_LABELS[p.key] ?? p.key,
          String(p.count),
          rupees(p.amount),
        ]);
  table(doc, paymentColumns, paymentRows);

  doc.moveDown(1.5);
  doc
    .moveTo(MARGIN, doc.y)
    .lineTo(MARGIN + CONTENT_WIDTH, doc.y)
    .strokeColor(BORDER)
    .stroke();
  doc.moveDown(0.4);
  doc
    .fontSize(8)
    .font('Helvetica')
    .fillColor(MUTED)
    .text(`Generated on ${new Date().toLocaleString('en-IN')} · Ulavan Santhai`, {
      width: CONTENT_WIDTH,
      align: 'center',
    });

  return doc;
}
