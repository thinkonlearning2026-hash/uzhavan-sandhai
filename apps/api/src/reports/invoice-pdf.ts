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

function rupees(paise: number): string {
  return `Rs. ${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// A one-page daily/period sales summary, laid out like a tax invoice a
// shop owner can hand to their accountant or file for GST — not a
// per-order itemization (every order already has its own receipt/online
// confirmation), just the day's consolidated totals and GST breakup.
export function buildInvoicePdf(data: InvoiceData): PDFKit.PDFDocument {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  const { store } = data;

  doc.fontSize(18).font('Helvetica-Bold').text(store.name, { align: 'center' });
  doc.fontSize(9).font('Helvetica').text(store.address, { align: 'center' });
  const subLine = [
    store.gstin ? `GSTIN: ${store.gstin}` : null,
    store.phone ? `Ph: ${store.phone}` : null,
  ]
    .filter(Boolean)
    .join('   ·   ');
  if (subLine) doc.text(subLine, { align: 'center' });

  doc.moveDown(1);
  doc
    .fontSize(13)
    .font('Helvetica-Bold')
    .text('DAILY SALES SUMMARY', { align: 'center' });
  doc
    .fontSize(10)
    .font('Helvetica')
    .text(`${formatDate(data.range.from)} to ${formatDate(data.range.to)}`, { align: 'center' });
  doc.moveDown(1.5);

  doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
  doc.moveDown(0.5);

  const row = (label: string, value: string, bold = false) => {
    doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(10);
    doc.text(label, 50, doc.y, { continued: true, width: 300 });
    doc.text(value, { align: 'right' });
  };

  row('Total Orders', String(data.totalOrders));
  row('Gross Sales', rupees(data.totalSales + data.totalDiscount));
  if (data.totalDiscount > 0) row('Discounts', `- ${rupees(data.totalDiscount)}`);
  if (data.totalDeliveryFee > 0) row('Delivery Fees Collected', rupees(data.totalDeliveryFee));
  row('Net Sales (incl. GST)', rupees(data.totalSales), true);

  doc.moveDown(1);
  doc.font('Helvetica-Bold').fontSize(11).text('GST Breakup');
  doc.moveDown(0.3);
  doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
  doc.moveDown(0.3);

  const col = { rate: 50, taxable: 200, tax: 350, total: 450 };
  doc.font('Helvetica-Bold').fontSize(9);
  const headerY = doc.y;
  doc.text('GST Rate', col.rate, headerY);
  doc.text('Taxable Value', col.taxable, headerY);
  doc.text('GST Amount', col.tax, headerY);
  doc.text('Total', col.total, headerY);
  doc.moveDown(0.5);

  doc.font('Helvetica').fontSize(9);
  if (data.gstBreakup.length === 0) {
    doc.text('No sales in this range.', 50);
  }
  for (const g of data.gstBreakup) {
    const y = doc.y;
    doc.text(`${g.rate}%`, col.rate, y);
    doc.text(rupees(g.taxable), col.taxable, y);
    doc.text(rupees(g.tax), col.tax, y);
    doc.text(rupees(g.taxable + g.tax), col.total, y);
    doc.moveDown(0.4);
  }
  doc.moveDown(0.3);
  doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
  doc.moveDown(0.3);
  doc.font('Helvetica-Bold').fontSize(10);
  row('Total GST', rupees(data.totalGst), true);

  doc.moveDown(1.5);
  doc.font('Helvetica-Bold').fontSize(11).text('Sales by Payment Method');
  doc.moveDown(0.3);
  doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke();
  doc.moveDown(0.3);
  doc.font('Helvetica').fontSize(9);
  if (data.byPaymentMethod.length === 0) {
    doc.text('No sales in this range.', 50);
  }
  for (const p of data.byPaymentMethod) {
    row(`${PAYMENT_METHOD_LABELS[p.key] ?? p.key} (${p.count})`, rupees(p.amount));
  }

  doc.moveDown(2);
  doc
    .fontSize(8)
    .font('Helvetica')
    .fillColor('#666')
    .text(`Generated on ${new Date().toLocaleString('en-IN')}`, { align: 'center' });

  return doc;
}
