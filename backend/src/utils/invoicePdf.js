/**
 * Authentic A4 Indian GST Tax Invoice PDF generator using PDFKit.
 *
 * Designed to look like a real printed tax invoice / bill — NOT a webpage print:
 *   - Branded monochrome header with vector car emblem + GSTIN/PAN/SAC details
 *   - Bordered 2-column Supplier & Bill-To table
 *   - Bordered 4-column Invoice Metadata strip
 *   - Full grid-lined HSN/SAC itemized table (Taxable, CGST 9%, SGST 9%, Total)
 *   - Indian-format Amount in Words (Rupees ... Only) + Bank/UPI payment block
 *   - Right-aligned Financial Summary with highlighted Grand Total, Paid & Balance Due
 *   - Bordered Payment Receipts ledger (with automatic page-break support)
 *   - Terms & Conditions + Authorized Signatory box
 *
 * Note: Standard PDF Helvetica does not contain the Unicode Rupee glyph (₹),
 * so monetary values use "Rs." for guaranteed crisp rendering in every PDF viewer.
 */
import PDFDocument from "pdfkit";

const PAGE = {
  width: 595.28, // A4 width in pt
  height: 841.89, // A4 height in pt
  margin: 36,
  left: 36,
  right: 595.28 - 36, // 559.28
  contentWidth: 595.28 - 72, // 523.28
};

const COLORS = {
  black: "#09090B",
  dark: "#18181B",
  muted: "#52525B",
  light: "#71717A",
  border: "#D4D4D8",
  borderDark: "#18181B",
  subtle: "#F4F4F5",
  subtleAlt: "#FAFAFA",
  white: "#FFFFFF",
  paidBg: "#ECFDF5",
  paidText: "#065F46",
  paidBorder: "#A7F3D0",
  partialBg: "#FFFBEB",
  partialText: "#92400E",
  partialBorder: "#FDE68A",
  unpaidBg: "#FEF2F2",
  unpaidText: "#991B1B",
  unpaidBorder: "#FECACA",
};

const COMPANY = {
  name: "FIRSTGEAR DRIVING SCHOOL",
  tagline: "Government Approved Motor Driving Training Institute",
  address: "Office 204, Baner High Street, Near Pune RTO (MH-12), Pune, Maharashtra 411045",
  gstin: "27AABCF1234D1Z5",
  pan: "AABCF1234D",
  state: "Maharashtra (Code: 27)",
  phone: "+91 20 6712 4400",
  email: "accounts@firstgeardriving.in",
  website: "www.firstgeardriving.in",
  bankName: "HDFC Bank Ltd. — Baner Branch, Pune",
  accountName: "FirstGear Driving School Pvt. Ltd.",
  accountNo: "50200048192731",
  ifsc: "HDFC0001842",
  upi: "firstgear.pune@hdfcbank",
};

function formatMoney(value) {
  const num = Number(value) || 0;
  return `Rs. ${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatNum(value) {
  const num = Number(value) || 0;
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatDate(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "-";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(d);
}

/**
 * Converts a number to Indian English words (Crore / Lakh / Thousand / Hundred).
 */
function numberToIndianWords(amount) {
  const rounded = Math.round((Number(amount) || 0) * 100);
  const rupees = Math.floor(rounded / 100);
  const paise = rounded % 100;

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = [
    "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety",
  ];

  function twoDigit(n) {
    if (n === 0) return "";
    if (n < 20) return ones[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? " " + ones[n % 10] : ""}`;
  }

  function threeDigit(n) {
    if (n === 0) return "";
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return [h ? `${ones[h]} Hundred` : "", rem ? twoDigit(rem) : ""].filter(Boolean).join(" ");
  }

  function convert(n) {
    if (n === 0) return "Zero";
    const crore = Math.floor(n / 10000000);
    const lakh = Math.floor((n % 10000000) / 100000);
    const thousand = Math.floor((n % 100000) / 1000);
    const rest = n % 1000;
    const parts = [];
    if (crore) parts.push(`${convert(crore)} Crore`);
    if (lakh) parts.push(`${twoDigit(lakh)} Lakh`);
    if (thousand) parts.push(`${twoDigit(thousand)} Thousand`);
    if (rest) parts.push(threeDigit(rest));
    return parts.join(" ");
  }

  const rupeeWords = `Indian Rupees ${convert(rupees)}`;
  if (paise > 0) {
    return `${rupeeWords} and ${twoDigit(paise)} Paise Only`;
  }
  return `${rupeeWords} Only`;
}

/**
 * Draws the clean monochrome white-line sedan emblem inside a dark rounded square.
 */
export function drawCarEmblem(doc, x, y, size = 34) {
  doc.save();
  doc.roundedRect(x, y, size, size, 6).fill(COLORS.white);
  const s = size / 34;
  doc.translate(x, y);
  doc.scale(s);

  doc.strokeColor(COLORS.black).lineWidth(1.8).lineJoin("round").lineCap("round");
  // Car body & roofline
  doc
    .moveTo(6, 20)
    .lineTo(8, 15.5)
    .lineTo(12, 11.5)
    .lineTo(22, 11.5)
    .lineTo(25.5, 15.5)
    .lineTo(28, 17)
    .lineTo(28, 20.5)
    .lineTo(6, 20.5)
    .closePath()
    .stroke();
  // Window divider
  doc.lineWidth(1.1).moveTo(17, 11.5).lineTo(17, 15.8).stroke();
  // Wheels
  doc.fillColor(COLORS.black).circle(11.2, 21.5, 2.3).fill();
  doc.fillColor(COLORS.black).circle(22.8, 21.5, 2.3).fill();
  doc.fillColor(COLORS.white).circle(11.2, 21.5, 0.9).fill();
  doc.fillColor(COLORS.white).circle(22.8, 21.5, 0.9).fill();
  // Ground line
  doc.strokeColor(COLORS.border).lineWidth(0.9).moveTo(5, 25).lineTo(29, 25).stroke();

  doc.restore();
}

function getStatusStyle(status) {
  const s = String(status || "UNPAID").toUpperCase();
  if (s === "PAID") {
    return { label: "PAID", bg: COLORS.paidBg, text: COLORS.paidText, border: COLORS.paidBorder };
  }
  if (s === "PARTIAL") {
    return {
      label: "PARTIALLY PAID",
      bg: COLORS.partialBg,
      text: COLORS.partialText,
      border: COLORS.partialBorder,
    };
  }
  return { label: "UNPAID", bg: COLORS.unpaidBg, text: COLORS.unpaidText, border: COLORS.unpaidBorder };
}

function drawPageFrame(doc) {
  doc
    .save()
    .strokeColor(COLORS.border)
    .lineWidth(0.75)
    .rect(24, 24, PAGE.width - 48, PAGE.height - 48)
    .stroke()
    .restore();
}

function drawFooter(doc, invoiceNumber, pageNum, totalPages) {
  const fy = PAGE.height - 46;
  const prevBottomMargin = doc.page.margins.bottom;
  doc.page.margins.bottom = 0;
  doc.save();
  doc
    .strokeColor(COLORS.border)
    .lineWidth(0.5)
    .moveTo(PAGE.left, fy)
    .lineTo(PAGE.right, fy)
    .stroke();
  doc.fillColor(COLORS.light).font("Helvetica").fontSize(7);
  doc.text(
    `FirstGear Driving School  ·  GSTIN ${COMPANY.gstin}  ·  ${COMPANY.email}  ·  ${COMPANY.phone}`,
    PAGE.left,
    fy + 5,
    { width: 390, lineBreak: false }
  );
  doc.text(
    `Invoice ${invoiceNumber}  ·  Page ${pageNum} of ${totalPages}`,
    PAGE.right - 140,
    fy + 5,
    { width: 140, align: "right", lineBreak: false }
  );
  doc.restore();
  doc.page.margins.bottom = prevBottomMargin;
}

/**
 * Generates a complete, real-life structured GST Tax Invoice PDF Buffer.
 * @param {object} invoice  Invoice row joined with learner, user, enrollment/course, and payments.
 * @returns {Promise<Buffer>}
 */
export function buildInvoicePdfBuffer(invoice) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: PAGE.margin,
      bufferPages: true,
      info: {
        Title: `Tax Invoice ${invoice.invoice_number}`,
        Author: COMPANY.name,
        Subject: `GST Tax Invoice ${invoice.invoice_number} — Driving Course Fees`,
        Creator: "FirstGear Billing Engine",
      },
    });

    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const { left, right, contentWidth } = PAGE;
    drawPageFrame(doc);

    // ------------------------------------------------------------------
    // 1. HEADER BAND (Monochrome Black + Vector Car Emblem + Tax Title)
    // ------------------------------------------------------------------
    const headerTop = 24;
    const headerHeight = 84;
    doc.rect(24, headerTop, PAGE.width - 48, headerHeight).fill(COLORS.black);

    drawCarEmblem(doc, left + 2, headerTop + 23, 38);

    doc
      .fillColor(COLORS.white)
      .font("Helvetica-Bold")
      .fontSize(17)
      .text(COMPANY.name, left + 50, headerTop + 22, { characterSpacing: 0.6 });
    doc
      .fillColor("#D4D4D8")
      .font("Helvetica")
      .fontSize(8)
      .text(COMPANY.tagline, left + 50, headerTop + 43);
    doc
      .fillColor("#A1A1AA")
      .font("Helvetica")
      .fontSize(7.5)
      .text(`GSTIN: ${COMPANY.gstin}   |   PAN: ${COMPANY.pan}   |   SAC: 999293`, left + 50, headerTop + 56);

    // Right side of header: TAX INVOICE label + Original for Recipient
    doc
      .fillColor(COLORS.white)
      .font("Helvetica-Bold")
      .fontSize(16)
      .text("TAX INVOICE", right - 180, headerTop + 20, { width: 180, align: "right" });
    doc
      .fillColor("#D4D4D8")
      .font("Helvetica")
      .fontSize(7.5)
      .text("Original for Recipient", right - 180, headerTop + 40, { width: 180, align: "right" });
    doc
      .fillColor(COLORS.white)
      .font("Helvetica-Bold")
      .fontSize(9.5)
      .text(invoice.invoice_number, right - 180, headerTop + 54, { width: 180, align: "right" });

    // ------------------------------------------------------------------
    // 2. INVOICE METADATA STRIP (4 bordered columns)
    // ------------------------------------------------------------------
    let y = headerTop + headerHeight + 14;
    const metaHeight = 38;
    const statusStyle = getStatusStyle(invoice.status);
    const metaCols = [
      { label: "INVOICE NUMBER", value: invoice.invoice_number, w: 135 },
      { label: "ISSUE DATE", value: formatDate(invoice.created_at), w: 120 },
      { label: "DUE DATE", value: formatDate(invoice.due_date || invoice.created_at), w: 120 },
      { label: "PAYMENT STATUS", value: statusStyle.label, w: contentWidth - 375, badge: true },
    ];

    doc.rect(left, y, contentWidth, metaHeight).fillAndStroke(COLORS.subtleAlt, COLORS.border);
    let mx = left;
    metaCols.forEach((col, i) => {
      if (i > 0) {
        doc.moveTo(mx, y).lineTo(mx, y + metaHeight).strokeColor(COLORS.border).lineWidth(0.6).stroke();
      }
      doc
        .fillColor(COLORS.light)
        .font("Helvetica-Bold")
        .fontSize(6.5)
        .text(col.label, mx + 9, y + 7, { width: col.w - 18 });
      if (col.badge) {
        doc
          .roundedRect(mx + 9, y + 18, Math.min(col.w - 18, 98), 14, 3)
          .fillAndStroke(statusStyle.bg, statusStyle.border);
        doc
          .fillColor(statusStyle.text)
          .font("Helvetica-Bold")
          .fontSize(7.2)
          .text(col.value, mx + 9, y + 21.8, { width: Math.min(col.w - 18, 98), align: "center" });
      } else {
        doc
          .fillColor(COLORS.black)
          .font("Helvetica-Bold")
          .fontSize(9.5)
          .text(col.value, mx + 9, y + 19, { width: col.w - 18 });
      }
      mx += col.w;
    });

    // ------------------------------------------------------------------
    // 3. SUPPLIER & BILL-TO 2-COLUMN BOX
    // ------------------------------------------------------------------
    y += metaHeight + 10;
    const halfW = contentWidth / 2;
    const partyBoxH = 92;

    const learnerName = invoice.learner?.user?.full_name || "Learner";
    const learnerEmail = invoice.learner?.user?.email || "-";
    const learnerPhone = invoice.learner?.user?.phone || "-";
    const learnerAddress =
      invoice.learner?.address || invoice.learner?.pickup_address || "Pune, Maharashtra";
    const courseName = invoice.enrollment?.course?.name || "Driving Course Package";
    const totalLessons = invoice.enrollment?.total_lessons || null;

    // Header strip for both columns
    doc.rect(left, y, contentWidth, 18).fillAndStroke(COLORS.subtle, COLORS.border);
    doc.rect(left, y + 18, contentWidth, partyBoxH - 18).strokeColor(COLORS.border).lineWidth(0.6).stroke();
    doc
      .moveTo(left + halfW, y)
      .lineTo(left + halfW, y + partyBoxH)
      .strokeColor(COLORS.border)
      .lineWidth(0.6)
      .stroke();

    doc
      .fillColor(COLORS.dark)
      .font("Helvetica-Bold")
      .fontSize(7.2)
      .text("SUPPLIER DETAILS", left + 10, y + 5.5);
    doc
      .fillColor(COLORS.dark)
      .font("Helvetica-Bold")
      .fontSize(7.2)
      .text("BILL TO (RECIPIENT)", left + halfW + 10, y + 5.5);

    // Left: Supplier
    doc
      .fillColor(COLORS.black)
      .font("Helvetica-Bold")
      .fontSize(9.5)
      .text(COMPANY.name, left + 10, y + 25, { width: halfW - 20 });
    doc
      .fillColor(COLORS.muted)
      .font("Helvetica")
      .fontSize(7.8)
      .text(COMPANY.address, left + 10, y + 38, { width: halfW - 20, lineGap: 1.5 });
    doc.text(`Phone: ${COMPANY.phone}  ·  ${COMPANY.email}`, left + 10, y + 61, {
      width: halfW - 20,
    });
    doc
      .fillColor(COLORS.black)
      .font("Helvetica-Bold")
      .fontSize(7.8)
      .text(`State: ${COMPANY.state}`, left + 10, y + 73, { width: halfW - 20 });

    // Right: Recipient
    doc
      .fillColor(COLORS.black)
      .font("Helvetica-Bold")
      .fontSize(10)
      .text(learnerName, left + halfW + 10, y + 25, { width: halfW - 20 });
    doc
      .fillColor(COLORS.muted)
      .font("Helvetica")
      .fontSize(7.8)
      .text(learnerAddress, left + halfW + 10, y + 39, { width: halfW - 20, lineGap: 1.2 });
    doc.text(`Phone: ${learnerPhone}`, left + halfW + 10, y + 58, { width: halfW - 20 });
    doc.text(`Email: ${learnerEmail}`, left + halfW + 10, y + 69, { width: halfW - 20 });
    doc
      .fillColor(COLORS.black)
      .font("Helvetica-Bold")
      .fontSize(7.5)
      .text(`Place of Supply: ${COMPANY.state}`, left + halfW + 10, y + 80, {
        width: halfW - 20,
      });

    // ------------------------------------------------------------------
    // 4. ITEMIZED HSN/SAC TAX TABLE (Full Grid Lines)
    // ------------------------------------------------------------------
    y += partyBoxH + 14;
    const schoolFee = Number(invoice.school_fee) || 0;
    const cgst = Number(invoice.cgst_amount) || 0;
    const sgst = Number(invoice.sgst_amount) || 0;
    const rtoFee = Number(invoice.govt_rto_fee) || 0;
    const total = Number(invoice.total_amount) || 0;
    const paid = Number(invoice.amount_paid) || 0;
    const balance = Math.max(0, Number(invoice.balance_due) || 0);

    // Column layout (sums to 523.28)
    const cols = [
      { key: "idx", label: "#", w: 22, align: "center" },
      { key: "desc", label: "DESCRIPTION OF SERVICE", w: 185.28, align: "left" },
      { key: "sac", label: "SAC", w: 46, align: "center" },
      { key: "qty", label: "QTY", w: 28, align: "center" },
      { key: "taxable", label: "TAXABLE", w: 62, align: "right" },
      { key: "cgst", label: "CGST 9%", w: 56, align: "right" },
      { key: "sgst", label: "SGST 9%", w: 56, align: "right" },
      { key: "total", label: "TOTAL (Rs.)", w: 68, align: "right" },
    ];

    const colX = [];
    let cursorX = left;
    for (const c of cols) {
      colX.push(cursorX);
      cursorX += c.w;
    }

    // Table header
    const thHeight = 24;
    doc.rect(left, y, contentWidth, thHeight).fill(COLORS.black);
    cols.forEach((c, i) => {
      doc
        .fillColor(COLORS.white)
        .font("Helvetica-Bold")
        .fontSize(6.8)
        .text(c.label, colX[i] + 4, y + 8.5, { width: c.w - 8, align: c.align });
    });
    y += thHeight;

    const lineItems = [
      {
        idx: "1",
        title: courseName,
        sub: totalLessons
          ? `Includes ${totalLessons} practical driving session(s) · 18% GST applicable`
          : "Practical motor driving training fee · 18% GST applicable",
        sac: "999293",
        qty: "1",
        taxable: schoolFee,
        cgst,
        sgst,
        total: schoolFee + cgst + sgst,
      },
    ];
    if (rtoFee > 0) {
      lineItems.push({
        idx: "2",
        title: "Government RTO Licence Fees",
        sub: "Statutory pass-through charge collected for Pune RTO · 0% GST (Exempt)",
        sac: "Exempt",
        qty: "1",
        taxable: rtoFee,
        cgst: 0,
        sgst: 0,
        total: rtoFee,
      });
    }

    lineItems.forEach((item, rIdx) => {
      const rowH = 42;
      doc
        .rect(left, y, contentWidth, rowH)
        .fillAndStroke(rIdx % 2 === 1 ? COLORS.subtleAlt : COLORS.white, COLORS.border);

      // Vertical dividers
      colX.forEach((cx, i) => {
        if (i > 0) {
          doc
            .moveTo(cx, y)
            .lineTo(cx, y + rowH)
            .strokeColor(COLORS.border)
            .lineWidth(0.5)
            .stroke();
        }
      });

      doc
        .fillColor(COLORS.muted)
        .font("Helvetica")
        .fontSize(8)
        .text(item.idx, colX[0] + 2, y + 12, { width: cols[0].w - 4, align: "center" });

      doc
        .fillColor(COLORS.black)
        .font("Helvetica-Bold")
        .fontSize(8.8)
        .text(item.title, colX[1] + 6, y + 8, { width: cols[1].w - 12 });
      doc
        .fillColor(COLORS.light)
        .font("Helvetica")
        .fontSize(6.9)
        .text(item.sub, colX[1] + 6, y + 21, { width: cols[1].w - 12, lineGap: 1 });

      doc
        .fillColor(COLORS.muted)
        .font("Helvetica")
        .fontSize(7.6)
        .text(item.sac, colX[2] + 2, y + 13, { width: cols[2].w - 4, align: "center" });
      doc.text(item.qty, colX[3] + 2, y + 13, { width: cols[3].w - 4, align: "center" });

      doc
        .fillColor(COLORS.black)
        .font("Helvetica")
        .fontSize(7.8)
        .text(formatNum(item.taxable), colX[4] + 3, y + 13, { width: cols[4].w - 6, align: "right" });
      doc.text(formatNum(item.cgst), colX[5] + 3, y + 13, { width: cols[5].w - 6, align: "right" });
      doc.text(formatNum(item.sgst), colX[6] + 3, y + 13, { width: cols[6].w - 6, align: "right" });
      doc
        .font("Helvetica-Bold")
        .text(formatNum(item.total), colX[7] + 3, y + 13, { width: cols[7].w - 6, align: "right" });

      y += rowH;
    });

    // Subtotal row across the table
    const subH = 22;
    doc.rect(left, y, contentWidth, subH).fillAndStroke(COLORS.subtle, COLORS.border);
    doc
      .fillColor(COLORS.black)
      .font("Helvetica-Bold")
      .fontSize(7.8)
      .text("TAX TOTALS", colX[1] + 6, y + 7, { width: cols[1].w + cols[2].w + cols[3].w - 10, align: "right" });
    doc.text(formatNum(schoolFee + rtoFee), colX[4] + 3, y + 7, { width: cols[4].w - 6, align: "right" });
    doc.text(formatNum(cgst), colX[5] + 3, y + 7, { width: cols[5].w - 6, align: "right" });
    doc.text(formatNum(sgst), colX[6] + 3, y + 7, { width: cols[6].w - 6, align: "right" });
    doc.text(formatNum(total), colX[7] + 3, y + 7, { width: cols[7].w - 6, align: "right" });
    y += subH + 14;

    // ------------------------------------------------------------------
    // 5. AMOUNT IN WORDS + BANK DETAILS (Left) & SUMMARY BOX (Right)
    // ------------------------------------------------------------------
    const leftBlockW = 290;
    const sumX = left + leftBlockW + 14;
    const sumW = right - sumX; // ~219pt

    const blockTop = y;

    // Amount in words box
    const wordsText = numberToIndianWords(total);
    doc.rect(left, blockTop, leftBlockW, 44).fillAndStroke(COLORS.subtleAlt, COLORS.border);
    doc
      .fillColor(COLORS.light)
      .font("Helvetica-Bold")
      .fontSize(6.5)
      .text("TOTAL AMOUNT IN WORDS", left + 9, blockTop + 7);
    doc
      .fillColor(COLORS.black)
      .font("Helvetica-Bold")
      .fontSize(8)
      .text(wordsText, left + 9, blockTop + 18, { width: leftBlockW - 18, lineGap: 1.5 });

    // Bank & UPI details box
    const bankTop = blockTop + 52;
    const bankH = 68;
    doc.rect(left, bankTop, leftBlockW, bankH).strokeColor(COLORS.border).lineWidth(0.6).stroke();
    doc
      .fillColor(COLORS.dark)
      .font("Helvetica-Bold")
      .fontSize(6.8)
      .text("BANK & UPI PAYMENT DETAILS", left + 9, bankTop + 7);
    doc.fillColor(COLORS.muted).font("Helvetica").fontSize(7.4);
    doc.text(`Account Name : ${COMPANY.accountName}`, left + 9, bankTop + 20, { width: leftBlockW - 18 });
    doc.text(`Bank & Branch : ${COMPANY.bankName}`, left + 9, bankTop + 31, { width: leftBlockW - 18 });
    doc.text(`A/C No. : ${COMPANY.accountNo}   |   IFSC : ${COMPANY.ifsc}`, left + 9, bankTop + 42, {
      width: leftBlockW - 18,
    });
    doc
      .fillColor(COLORS.black)
      .font("Helvetica-Bold")
      .fontSize(7.5)
      .text(`UPI ID : ${COMPANY.upi}`, left + 9, bankTop + 53, { width: leftBlockW - 18 });

    // Right: Financial Summary Box
    let sy = blockTop;
    const summaryRows = [
      ["Taxable School Fee", formatMoney(schoolFee)],
      ["CGST @ 9%", formatMoney(cgst)],
      ["SGST @ 9%", formatMoney(sgst)],
    ];
    if (rtoFee > 0) {
      summaryRows.push(["Govt. RTO Fee (Exempt)", formatMoney(rtoFee)]);
    }

    const sumBoxTop = sy;
    summaryRows.forEach(([label, val]) => {
      doc.rect(sumX, sy, sumW, 18).strokeColor(COLORS.border).lineWidth(0.5).stroke();
      doc.fillColor(COLORS.muted).font("Helvetica").fontSize(7.8).text(label, sumX + 8, sy + 5.5);
      doc
        .fillColor(COLORS.black)
        .font("Helvetica")
        .fontSize(8)
        .text(val, sumX + 8, sy + 5.5, { width: sumW - 16, align: "right" });
      sy += 18;
    });

    // Grand Total Band
    doc.rect(sumX, sy, sumW, 24).fill(COLORS.black);
    doc.fillColor(COLORS.white).font("Helvetica-Bold").fontSize(8.8).text("GRAND TOTAL", sumX + 8, sy + 7.5);
    doc.text(formatMoney(total), sumX + 8, sy + 7.5, { width: sumW - 16, align: "right" });
    sy += 24;

    // Amount Paid Row
    doc.rect(sumX, sy, sumW, 19).fillAndStroke(COLORS.paidBg, COLORS.paidBorder);
    doc.fillColor(COLORS.paidText).font("Helvetica-Bold").fontSize(7.8).text("Amount Paid", sumX + 8, sy + 5.5);
    doc.text(formatMoney(paid), sumX + 8, sy + 5.5, { width: sumW - 16, align: "right" });
    sy += 19;

    // Balance Due Row
    const dueBg = balance > 0 ? COLORS.unpaidBg : COLORS.subtleAlt;
    const dueBorder = balance > 0 ? COLORS.unpaidBorder : COLORS.border;
    const dueText = balance > 0 ? COLORS.unpaidText : COLORS.black;
    doc.rect(sumX, sy, sumW, 21).fillAndStroke(dueBg, dueBorder);
    doc.fillColor(dueText).font("Helvetica-Bold").fontSize(8.5).text("Balance Due", sumX + 8, sy + 6);
    doc.text(formatMoney(balance), sumX + 8, sy + 6, { width: sumW - 16, align: "right" });
    sy += 21;

    y = Math.max(bankTop + bankH, sy, sumBoxTop + 120) + 18;

    // ------------------------------------------------------------------
    // 6. PAYMENT RECEIPTS LEDGER
    // ------------------------------------------------------------------
    const payments = [...(invoice.payments || [])].sort(
      (a, b) => new Date(a.paid_at || 0).getTime() - new Date(b.paid_at || 0).getTime()
    );

    const drawReceiptsHeader = (startY) => {
      doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(8.5).text("PAYMENT RECEIPTS", left, startY);
      const hy = startY + 13;
      doc.rect(left, hy, contentWidth, 20).fill(COLORS.subtle);
      doc.rect(left, hy, contentWidth, 20).strokeColor(COLORS.border).lineWidth(0.6).stroke();
      doc.fillColor(COLORS.dark).font("Helvetica-Bold").fontSize(6.8);
      doc.text("#", left + 8, hy + 6.5, { width: 20 });
      doc.text("DATE RECEIVED", left + 30, hy + 6.5, { width: 95 });
      doc.text("PAYMENT MODE", left + 135, hy + 6.5, { width: 90 });
      doc.text("REFERENCE / UTR NO.", left + 235, hy + 6.5, { width: 175 });
      doc.text("AMOUNT (Rs.)", right - 105, hy + 6.5, { width: 97, align: "right" });
      return hy + 20;
    };

    if (y > 670) {
      doc.addPage();
      drawPageFrame(doc);
      y = 48;
    }

    y = drawReceiptsHeader(y);
    if (payments.length === 0) {
      doc.rect(left, y, contentWidth, 24).strokeColor(COLORS.border).lineWidth(0.5).stroke();
      doc
        .fillColor(COLORS.light)
        .font("Helvetica")
        .fontSize(7.8)
        .text("No payment receipts recorded against this invoice yet.", left + 10, y + 8);
      y += 24;
    } else {
      payments.forEach((p, idx) => {
        if (y + 22 > PAGE.height - 150) {
          doc.addPage();
          drawPageFrame(doc);
          y = drawReceiptsHeader(48);
        }
        doc
          .rect(left, y, contentWidth, 21)
          .fillAndStroke(idx % 2 === 1 ? COLORS.subtleAlt : COLORS.white, COLORS.border);
        doc.fillColor(COLORS.muted).font("Helvetica").fontSize(7.6);
        doc.text(String(idx + 1), left + 8, y + 6.5, { width: 20 });
        doc.fillColor(COLORS.black).text(formatDate(p.paid_at), left + 30, y + 6.5, { width: 95 });
        doc.font("Helvetica-Bold").text(String(p.method || "-"), left + 135, y + 6.5, { width: 90 });
        doc.font("Helvetica").fillColor(COLORS.muted).text(p.reference_no || "-", left + 235, y + 6.5, {
          width: 175,
        });
        doc
          .fillColor(COLORS.paidText)
          .font("Helvetica-Bold")
          .text(formatMoney(p.amount), right - 105, y + 6.5, { width: 97, align: "right" });
        y += 21;
      });
    }

    // ------------------------------------------------------------------
    // 7. TERMS & CONDITIONS + AUTHORIZED SIGNATORY
    // ------------------------------------------------------------------
    const termsHeight = 86;
    const footerReserved = 54;
    let termsY = Math.max(y + 18, PAGE.height - footerReserved - termsHeight);
    if (y + 18 > PAGE.height - footerReserved - termsHeight) {
      doc.addPage();
      drawPageFrame(doc);
      termsY = 56;
    }

    const termsW = 340;
    const sigX = left + termsW + 12;
    const sigW = right - sigX;

    doc.rect(left, termsY, termsW, termsHeight).strokeColor(COLORS.border).lineWidth(0.6).stroke();
    doc
      .fillColor(COLORS.dark)
      .font("Helvetica-Bold")
      .fontSize(7)
      .text("TERMS & CONDITIONS", left + 9, termsY + 7);
    doc.fillColor(COLORS.muted).font("Helvetica").fontSize(6.9);
    const terms = [
      "1. Lessons cancelled less than 3 hours prior to start time count toward course quota.",
      "2. GST @ 18% (9% CGST + 9% SGST) applies strictly to driving school training fees.",
      "3. Government RTO fees are statutory pass-through charges exempt from GST.",
      "4. Fees once paid are non-refundable except under approved medical or relocation grounds.",
      "5. Subject to Pune (Maharashtra) jurisdiction. Computer-generated valid GST tax invoice.",
    ];
    let ty = termsY + 20;
    for (const line of terms) {
      doc.text(line, left + 9, ty, { width: termsW - 18 });
      ty += 12;
    }

    // Signatory Box
    doc.rect(sigX, termsY, sigW, termsHeight).strokeColor(COLORS.border).lineWidth(0.6).stroke();
    doc
      .fillColor(COLORS.dark)
      .font("Helvetica-Bold")
      .fontSize(7.2)
      .text(`For ${COMPANY.name}`, sigX + 8, termsY + 8, { width: sigW - 16, align: "center" });
    doc
      .strokeColor(COLORS.border)
      .lineWidth(0.5)
      .moveTo(sigX + 24, termsY + 56)
      .lineTo(sigX + sigW - 24, termsY + 56)
      .stroke();
    doc
      .fillColor(COLORS.black)
      .font("Helvetica-Bold")
      .fontSize(7.4)
      .text("Authorized Signatory", sigX + 8, termsY + 60, { width: sigW - 16, align: "center" });
    doc
      .fillColor(COLORS.light)
      .font("Helvetica")
      .fontSize(6.4)
      .text("Accounts & Billing Dept.", sigX + 8, termsY + 71, { width: sigW - 16, align: "center" });

    // Stamp page numbers & footer on every page
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      drawFooter(doc, invoice.invoice_number, i + 1, range.count);
    }

    doc.end();
  });
}
