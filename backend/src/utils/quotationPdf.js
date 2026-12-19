/**
 * Authentic A4 Course Fee Quotation PDF generator using PDFKit.
 *
 * Matches FirstGear's monochrome GST Tax Invoice aesthetic:
 *   - Framed A4 layout with vector sedan emblem & GSTIN/PAN/SAC header
 *   - Bordered quotation metadata strip (Quotation No., Date, Valid Until, Scope)
 *   - Supplier & Prepared-For 2-column box
 *   - Grid-lined HSN/SAC itemized table (single course OR combined multi-course quotation)
 *   - Total Amount in Words (Indian numbering system)
 *   - Flexible Payment Options box (Full 100% vs. Partial 50% upfront to start lessons)
 *   - Bank / UPI details + Terms & Authorized Signatory
 *
 * Note: Uses "Rs." instead of Unicode "₹" so standard PDF Helvetica renders crisply everywhere.
 */
import PDFDocument from "pdfkit";
import { drawCarEmblem } from "./invoicePdf.js";

const PAGE = {
  width: 595.28,
  height: 841.89,
  margin: 36,
  left: 36,
  right: 595.28 - 36,
  contentWidth: 595.28 - 72,
};

const COLORS = {
  black: "#09090B",
  dark: "#18181B",
  muted: "#52525B",
  light: "#71717A",
  border: "#D4D4D8",
  subtle: "#F4F4F5",
  subtleAlt: "#FAFAFA",
  white: "#FFFFFF",
  greenBg: "#ECFDF5",
  greenText: "#065F46",
  greenBorder: "#A7F3D0",
  amberBg: "#FFFBEB",
  amberText: "#92400E",
  amberBorder: "#FDE68A",
};

const COMPANY = {
  name: "FIRSTGEAR DRIVING SCHOOL",
  tagline: "Government Approved Motor Driving Training Institute",
  address: "Office 204, Baner High Street, Near Pune RTO (MH-12), Pune, Maharashtra 411045",
  gstin: "27AABCF1234D1Z5",
  pan: "AABCF1234D",
  state: "Maharashtra (Code: 27)",
  phone: "+91 20 6712 4400",
  email: "admissions@firstgeardriving.in",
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

function formatDate(date) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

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

  const base = `Indian Rupees ${convert(rupees)}`;
  return paise > 0 ? `${base} and ${twoDigit(paise)} Paise Only` : `${base} Only`;
}

function drawFrameAndFooter(doc, quoteNo, pageNum, totalPages) {
  const prevBottom = doc.page.margins.bottom;
  doc.page.margins.bottom = 0;
  doc
    .save()
    .strokeColor(COLORS.border)
    .lineWidth(0.75)
    .rect(24, 24, PAGE.width - 48, PAGE.height - 48)
    .stroke();
  const fy = PAGE.height - 46;
  doc.strokeColor(COLORS.border).lineWidth(0.5).moveTo(PAGE.left, fy).lineTo(PAGE.right, fy).stroke();
  doc.fillColor(COLORS.light).font("Helvetica").fontSize(7);
  doc.text(
    `FirstGear Driving School  ·  GSTIN ${COMPANY.gstin}  ·  ${COMPANY.email}  ·  ${COMPANY.phone}`,
    PAGE.left,
    fy + 5,
    { width: 390, lineBreak: false }
  );
  doc.text(`Quotation ${quoteNo}  ·  Page ${pageNum} of ${totalPages}`, PAGE.right - 150, fy + 5, {
    width: 150,
    align: "right",
    lineBreak: false,
  });
  doc.restore();
  doc.page.margins.bottom = prevBottom;
}

/**
 * Generates an A4 Course Fee Quotation PDF Buffer.
 * @param {object} params
 * @param {object} params.learnerUser   { full_name, email, phone }
 * @param {string} params.address       Optional address string
 * @param {Array}  params.courses       Array of course rows (1 or more)
 * @param {number} params.gstRatePct    GST percentage (e.g. 18)
 * @param {number} params.amountPaid    Amount already paid (0 if fresh quote)
 * @param {string} params.quotationNo   e.g. QTN-2026-AB12CD
 */
export function buildQuotationPdfBuffer({
  learnerUser,
  address = "Pune, Maharashtra",
  courses = [],
  gstRatePct = 18,
  amountPaid = 0,
  quotationNo,
}) {
  return new Promise((resolve, reject) => {
    const now = new Date();
    const validUntil = new Date(now.getTime() + 15 * 86_400_000);
    const quoteNo =
      quotationNo ||
      `QTN-${now.getUTCFullYear()}-${String(Math.floor(1000 + Math.random() * 9000))}`;

    const doc = new PDFDocument({
      size: "A4",
      margin: PAGE.margin,
      bufferPages: true,
      info: {
        Title: `Course Quotation ${quoteNo}`,
        Author: COMPANY.name,
        Subject: "FirstGear Driving School Course Fee Quotation",
      },
    });

    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const { left, right, contentWidth } = PAGE;
    const halfGst = gstRatePct / 2;

    // 1. Monochrome Header Band
    const headerTop = 24;
    const headerHeight = 82;
    doc.rect(24, headerTop, PAGE.width - 48, headerHeight).fill(COLORS.black);
    drawCarEmblem(doc, left + 2, headerTop + 22, 38);

    doc
      .fillColor(COLORS.white)
      .font("Helvetica-Bold")
      .fontSize(17)
      .text(COMPANY.name, left + 50, headerTop + 21, { characterSpacing: 0.6 });
    doc
      .fillColor("#D4D4D8")
      .font("Helvetica")
      .fontSize(8)
      .text(COMPANY.tagline, left + 50, headerTop + 42);
    doc
      .fillColor("#A1A1AA")
      .font("Helvetica")
      .fontSize(7.5)
      .text(`GSTIN: ${COMPANY.gstin}   |   PAN: ${COMPANY.pan}   |   SAC: 999293`, left + 50, headerTop + 55);

    doc
      .fillColor(COLORS.white)
      .font("Helvetica-Bold")
      .fontSize(15)
      .text("QUOTATION", right - 180, headerTop + 20, { width: 180, align: "right" });
    doc
      .fillColor("#D4D4D8")
      .font("Helvetica")
      .fontSize(7.5)
      .text("Course Fee Estimate", right - 180, headerTop + 39, { width: 180, align: "right" });
    doc
      .fillColor(COLORS.white)
      .font("Helvetica-Bold")
      .fontSize(9.5)
      .text(quoteNo, right - 180, headerTop + 53, { width: 180, align: "right" });

    // 2. Metadata Strip
    let y = headerTop + headerHeight + 14;
    const metaH = 38;
    const scopeLabel =
      courses.length > 1
        ? `${courses.length} Courses Combined`
        : courses[0]?.vehicle_kind === "SCOOTER"
          ? "Two-Wheeler"
          : "Four-Wheeler";
    const metaCols = [
      { label: "QUOTATION NO.", value: quoteNo, w: 140 },
      { label: "ISSUE DATE", value: formatDate(now), w: 120 },
      { label: "VALID UNTIL", value: formatDate(validUntil), w: 120 },
      { label: "PACKAGE SCOPE", value: scopeLabel, w: contentWidth - 380 },
    ];
    doc.rect(left, y, contentWidth, metaH).fillAndStroke(COLORS.subtleAlt, COLORS.border);
    let mx = left;
    metaCols.forEach((col, i) => {
      if (i > 0) {
        doc.moveTo(mx, y).lineTo(mx, y + metaH).strokeColor(COLORS.border).lineWidth(0.6).stroke();
      }
      doc.fillColor(COLORS.light).font("Helvetica-Bold").fontSize(6.5).text(col.label, mx + 9, y + 7, {
        width: col.w - 18,
      });
      doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(9.2).text(col.value, mx + 9, y + 19, {
        width: col.w - 18,
      });
      mx += col.w;
    });

    // 3. Supplier & Prepared For Box
    y += metaH + 8;
    const halfW = contentWidth / 2;
    const partyH = 74;
    doc.rect(left, y, contentWidth, 16).fillAndStroke(COLORS.subtle, COLORS.border);
    doc.rect(left, y + 16, contentWidth, partyH - 16).strokeColor(COLORS.border).lineWidth(0.6).stroke();
    doc.moveTo(left + halfW, y).lineTo(left + halfW, y + partyH).strokeColor(COLORS.border).lineWidth(0.6).stroke();

    doc.fillColor(COLORS.dark).font("Helvetica-Bold").fontSize(7.1).text("FROM (ISSUER)", left + 10, y + 4.8);
    doc.text("PREPARED FOR (LEARNER)", left + halfW + 10, y + 4.8);

    doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(9).text(COMPANY.name, left + 10, y + 22, {
      width: halfW - 20,
    });
    doc.fillColor(COLORS.muted).font("Helvetica").fontSize(7.3).text(COMPANY.address, left + 10, y + 34, {
      width: halfW - 20,
      lineGap: 1.2,
    });
    doc.text(`${COMPANY.phone}  ·  ${COMPANY.email}`, left + 10, y + 56, { width: halfW - 20 });

    doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(9.5).text(learnerUser?.full_name || "Learner", left + halfW + 10, y + 22, {
      width: halfW - 20,
    });
    doc.fillColor(COLORS.muted).font("Helvetica").fontSize(7.3).text(address || "Pune, Maharashtra", left + halfW + 10, y + 35, {
      width: halfW - 20,
    });
    doc.text(`Phone: ${learnerUser?.phone || "-"}`, left + halfW + 10, y + 47, { width: halfW - 20 });
    doc.text(`Email: ${learnerUser?.email || "-"}`, left + halfW + 10, y + 58, { width: halfW - 20 });

    // 4. Itemized Fee Breakdown Table
    y += partyH + 10;
    const cols = [
      { label: "#", w: 22, align: "center" },
      { label: "COURSE / FEE DESCRIPTION", w: 185.28, align: "left" },
      { label: "SAC", w: 46, align: "center" },
      { label: "LESSONS", w: 44, align: "center" },
      { label: "BASE FEE", w: 58, align: "right" },
      { label: `CGST ${halfGst}%`, w: 50, align: "right" },
      { label: `SGST ${halfGst}%`, w: 50, align: "right" },
      { label: "TOTAL (Rs.)", w: 68, align: "right" },
    ];
    const colX = [];
    let cx = left;
    for (const c of cols) {
      colX.push(cx);
      cx += c.w;
    }

    doc.rect(left, y, contentWidth, 24).fill(COLORS.black);
    cols.forEach((c, i) => {
      doc.fillColor(COLORS.white).font("Helvetica-Bold").fontSize(6.6).text(c.label, colX[i] + 3, y + 8.5, {
        width: c.w - 6,
        align: c.align,
      });
    });
    y += 24;

    let totalSchoolFee = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let totalRtoFee = 0;
    let idx = 1;

    const lineItems = [];
    for (const course of courses) {
      const schoolFee = Number(course.school_fee) || 0;
      const cgst = Number(((schoolFee * halfGst) / 100).toFixed(2));
      const sgst = Number(((schoolFee * halfGst) / 100).toFixed(2));
      const rtoFee = Number(course.govt_rto_fee) || 0;

      totalSchoolFee += schoolFee;
      totalCgst += cgst;
      totalSgst += sgst;
      totalRtoFee += rtoFee;

      const perks = [
        `${course.total_lessons} × ${course.lesson_duration_mins}m sessions`,
        course.includes_pickup ? "Home pick-up" : null,
        course.includes_theory ? "Theory classes" : null,
        course.simulator_sessions > 0 ? `${course.simulator_sessions} simulator` : null,
        course.includes_licence_support ? "RTO support" : null,
      ]
        .filter(Boolean)
        .join(" · ");

      lineItems.push({
        idx: String(idx++),
        title: course.name,
        sub: `${course.vehicle_kind === "SCOOTER" ? "Two-Wheeler" : "Four-Wheeler"} · ${perks}`,
        sac: "999293",
        qty: String(course.total_lessons || "-"),
        taxable: schoolFee,
        cgst,
        sgst,
        total: schoolFee + cgst + sgst,
      });

      if (rtoFee > 0) {
        lineItems.push({
          idx: String(idx++),
          title: `Govt. RTO Licence Fees (${course.name})`,
          sub: "Statutory pass-through charge collected for Pune RTO · 0% GST (Exempt)",
          sac: "Exempt",
          qty: "-",
          taxable: rtoFee,
          cgst: 0,
          sgst: 0,
          total: rtoFee,
        });
      }
    }

    const grandTotal = Number((totalSchoolFee + totalCgst + totalSgst + totalRtoFee).toFixed(2));
    const paid = Number(amountPaid) || 0;
    const balance = Math.max(0, Number((grandTotal - paid).toFixed(2)));
    const minPartial = Math.min(balance, Number((grandTotal * 0.5).toFixed(2)));

    lineItems.forEach((item, rIdx) => {
      const descW = cols[1].w - 10;
      doc.font("Helvetica-Bold").fontSize(8.2);
      const titleH = doc.heightOfString(item.title, { width: descW });
      doc.font("Helvetica").fontSize(6.5);
      const subH = doc.heightOfString(item.sub, { width: descW, lineGap: 0.8 });
      const rowH = Math.max(32, Math.ceil(titleH + subH + 11));
      if (y + rowH > PAGE.height - 270) {
        doc.addPage();
        y = 48;
      }
      doc.rect(left, y, contentWidth, rowH).fillAndStroke(rIdx % 2 === 1 ? COLORS.subtleAlt : COLORS.white, COLORS.border);
      colX.forEach((xPos, i) => {
        if (i > 0) {
          doc.moveTo(xPos, y).lineTo(xPos, y + rowH).strokeColor(COLORS.border).lineWidth(0.5).stroke();
        }
      });

      const midY = y + Math.round((rowH - 9) / 2);
      doc.fillColor(COLORS.muted).font("Helvetica").fontSize(7.4).text(item.idx, colX[0] + 2, midY, {
        width: cols[0].w - 4,
        align: "center",
      });
      doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(8.2).text(item.title, colX[1] + 5, y + 5, {
        width: descW,
      });
      doc.fillColor(COLORS.light).font("Helvetica").fontSize(6.5).text(item.sub, colX[1] + 5, y + 5 + titleH + 1.5, {
        width: descW,
        lineGap: 0.8,
      });
      doc.fillColor(COLORS.muted).font("Helvetica").fontSize(7.2).text(item.sac, colX[2] + 2, midY, {
        width: cols[2].w - 4,
        align: "center",
      });
      doc.text(item.qty, colX[3] + 2, midY, { width: cols[3].w - 4, align: "center" });
      doc.fillColor(COLORS.black).font("Helvetica").fontSize(7.5).text(formatNum(item.taxable), colX[4] + 2, midY, {
        width: cols[4].w - 5,
        align: "right",
      });
      doc.text(formatNum(item.cgst), colX[5] + 2, midY, { width: cols[5].w - 5, align: "right" });
      doc.text(formatNum(item.sgst), colX[6] + 2, midY, { width: cols[6].w - 5, align: "right" });
      doc.font("Helvetica-Bold").text(formatNum(item.total), colX[7] + 2, midY, {
        width: cols[7].w - 5,
        align: "right",
      });
      y += rowH;
    });

    // Totals row
    doc.rect(left, y, contentWidth, 20).fillAndStroke(COLORS.subtle, COLORS.border);
    doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(7.6).text("ESTIMATED TOTAL", colX[1] + 5, y + 6.5, {
      width: cols[1].w + cols[2].w + cols[3].w - 8,
      align: "right",
    });
    doc.text(formatNum(totalSchoolFee + totalRtoFee), colX[4] + 2, y + 6.5, { width: cols[4].w - 5, align: "right" });
    doc.text(formatNum(totalCgst), colX[5] + 2, y + 6.5, { width: cols[5].w - 5, align: "right" });
    doc.text(formatNum(totalSgst), colX[6] + 2, y + 6.5, { width: cols[6].w - 5, align: "right" });
    doc.text(formatNum(grandTotal), colX[7] + 2, y + 6.5, { width: cols[7].w - 5, align: "right" });
    y += 28;

    // 5. Amount in Words & Flexible Payment Plan (Left) + Financial Summary (Right)
    const leftW = 290;
    const sumX = left + leftW + 14;
    const sumW = right - sumX;
    const blockTop = y;

    doc.rect(left, blockTop, leftW, 42).fillAndStroke(COLORS.subtleAlt, COLORS.border);
    doc.fillColor(COLORS.light).font("Helvetica-Bold").fontSize(6.4).text("QUOTED TOTAL IN WORDS", left + 9, blockTop + 7);
    doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(8).text(numberToIndianWords(grandTotal), left + 9, blockTop + 18, {
      width: leftW - 18,
      lineGap: 1.5,
    });

    const planTop = blockTop + 50;
    doc.rect(left, planTop, leftW, 74).fillAndStroke(COLORS.amberBg, COLORS.amberBorder);
    doc.fillColor(COLORS.amberText).font("Helvetica-Bold").fontSize(7).text("FLEXIBLE PAYMENT OPTIONS (TO MAINTAIN LESSON ACCESS)", left + 9, planTop + 7);
    doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(7.6).text(`• Full Payment (100%): ${formatMoney(grandTotal)}`, left + 9, planTop + 21);
    doc.fillColor(COLORS.muted).font("Helvetica").fontSize(7.2).text("  Unlocks all lessons immediately with zero pending balance.", left + 9, planTop + 31);
    doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(7.6).text(`• Partial Payment (50% min): ${formatMoney(Math.max(0, Number((grandTotal * 0.5).toFixed(2))))}`, left + 9, planTop + 45);
    doc.fillColor(COLORS.muted).font("Helvetica").fontSize(7.2).text(`  Starts your course immediately; remaining ${formatMoney(Math.max(0, Number((grandTotal * 0.5).toFixed(2))))} due mid-course.`, left + 9, planTop + 55);

    // Right Financial Summary
    let sy = blockTop;
    const sRows = [
      ["Course Base Fee (Taxable)", formatMoney(totalSchoolFee)],
      [`CGST @ ${halfGst}%`, formatMoney(totalCgst)],
      [`SGST @ ${halfGst}%`, formatMoney(totalSgst)],
    ];
    if (totalRtoFee > 0) sRows.push(["Govt. RTO Fee (0% GST)", formatMoney(totalRtoFee)]);
    sRows.forEach(([label, val]) => {
      doc.rect(sumX, sy, sumW, 18).strokeColor(COLORS.border).lineWidth(0.5).stroke();
      doc.fillColor(COLORS.muted).font("Helvetica").fontSize(7.6).text(label, sumX + 8, sy + 5.5);
      doc.fillColor(COLORS.black).font("Helvetica").fontSize(7.8).text(val, sumX + 8, sy + 5.5, {
        width: sumW - 16,
        align: "right",
      });
      sy += 18;
    });

    doc.rect(sumX, sy, sumW, 24).fill(COLORS.black);
    doc.fillColor(COLORS.white).font("Helvetica-Bold").fontSize(8.6).text("QUOTED TOTAL", sumX + 8, sy + 7.5);
    doc.text(formatMoney(grandTotal), sumX + 8, sy + 7.5, { width: sumW - 16, align: "right" });
    sy += 24;

    if (paid > 0) {
      doc.rect(sumX, sy, sumW, 19).fillAndStroke(COLORS.greenBg, COLORS.greenBorder);
      doc.fillColor(COLORS.greenText).font("Helvetica-Bold").fontSize(7.6).text("Already Paid", sumX + 8, sy + 5.5);
      doc.text(formatMoney(paid), sumX + 8, sy + 5.5, { width: sumW - 16, align: "right" });
      sy += 19;

      doc.rect(sumX, sy, sumW, 20).fillAndStroke(COLORS.subtleAlt, COLORS.border);
      doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(8.2).text("Balance Due", sumX + 8, sy + 6);
      doc.text(formatMoney(balance), sumX + 8, sy + 6, { width: sumW - 16, align: "right" });
      sy += 20;
    } else {
      doc.rect(sumX, sy, sumW, 20).fillAndStroke(COLORS.subtleAlt, COLORS.border);
      doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(7.5).text("Min. Partial to Start", sumX + 8, sy + 6);
      doc.text(formatMoney(minPartial), sumX + 8, sy + 6, { width: sumW - 16, align: "right" });
      sy += 20;
    }

    y = Math.max(planTop + 74, sy) + 12;

    // 6. Bank Details + Terms & Signatory
    const bankBoxH = 54;
    doc.rect(left, y, contentWidth, bankBoxH).strokeColor(COLORS.border).lineWidth(0.6).stroke();
    doc.fillColor(COLORS.dark).font("Helvetica-Bold").fontSize(6.8).text("HOW TO PAY (OFFICE DESK, BANK TRANSFER, OR UPI)", left + 10, y + 6.5);
    doc.fillColor(COLORS.muted).font("Helvetica").fontSize(7.2);
    doc.text(`Account Name : ${COMPANY.accountName}   |   Bank : ${COMPANY.bankName}`, left + 10, y + 19);
    doc.text(`Account No. : ${COMPANY.accountNo}   |   IFSC : ${COMPANY.ifsc}   |   UPI : ${COMPANY.upi}`, left + 10, y + 30);
    doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(7.1).text("Share your UTR / payment receipt at the FirstGear desk to instantly update your lesson access.", left + 10, y + 41);

    const termsH = 66;
    const footerRes = 54;
    const termsY = Math.max(y + bankBoxH + 12, PAGE.height - footerRes - termsH);
    const termsW = 340;
    const sigX = left + termsW + 12;
    const sigW = right - sigX;

    doc.rect(left, termsY, termsW, termsH).strokeColor(COLORS.border).lineWidth(0.6).stroke();
    doc.fillColor(COLORS.dark).font("Helvetica-Bold").fontSize(6.8).text("TERMS & VALIDITY", left + 9, termsY + 6);
    doc.fillColor(COLORS.muted).font("Helvetica").fontSize(6.6);
    doc.text("1. This quotation is valid for 15 days from the issue date.", left + 9, termsY + 18);
    doc.text("2. GST @ 18% (9% CGST + 9% SGST) applies only to school training fees.", left + 9, termsY + 28.5);
    doc.text("3. Government RTO fees are statutory pass-through charges (0% GST).", left + 9, termsY + 39);
    doc.text("4. This is an estimate, not a tax invoice. A GST tax invoice is issued upon enrollment.", left + 9, termsY + 49.5);

    doc.rect(sigX, termsY, sigW, termsH).strokeColor(COLORS.border).lineWidth(0.6).stroke();
    doc.fillColor(COLORS.dark).font("Helvetica-Bold").fontSize(7).text(`For ${COMPANY.name}`, sigX + 8, termsY + 7, {
      width: sigW - 16,
      align: "center",
    });
    doc.strokeColor(COLORS.border).lineWidth(0.5).moveTo(sigX + 24, termsY + 44).lineTo(sigX + sigW - 24, termsY + 44).stroke();
    doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(7.1).text("Admissions Counselor", sigX + 8, termsY + 48, {
      width: sigW - 16,
      align: "center",
    });

    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      drawFrameAndFooter(doc, quoteNo, i + 1, range.count);
    }

    doc.end();
  });
}
