/**
 * Professional A4 GST Tax Invoice PDF generator using PDFKit.
 *
 * Formatting note: Standard PDF Helvetica does not contain the Unicode Rupee glyph (₹),
 * so monetary values are formatted cleanly as "INR 10,500.00" / "Rs. 10,500.00" to
 * guarantee crisp rendering in every PDF viewer (Chrome, Adobe, macOS Preview, mobile).
 */
import PDFDocument from "pdfkit";

function formatMoney(value) {
  const num = Number(value) || 0;
  return `Rs. ${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDate(iso) {
  if (!iso) return "-";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
}

function drawRule(doc, y, color = "#E4E4E7", width = 0.75) {
  doc.save().strokeColor(color).lineWidth(width).moveTo(48, y).lineTo(547, y).stroke().restore();
}

/**
 * Generates a complete GST Tax Invoice PDF Buffer for the given invoice record.
 * @param {object} invoice  Invoice row joined with learner, user, enrollment/course, and payments.
 * @returns {Promise<Buffer>}
 */
export function buildInvoicePdfBuffer(invoice) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margin: 48,
      info: {
        Title: `Tax Invoice ${invoice.invoice_number}`,
        Author: "FirstGear Driving School, Pune",
        Subject: "Driving Course GST Tax Invoice",
      },
    });

    const chunks = [];
    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const black = "#09090B";
    const muted = "#52525B";
    const subtle = "#F4F4F5";
    const left = 48;
    const right = 547;
    const contentWidth = right - left;

    // --- 1. Monochrome Header Band ---
    doc.rect(0, 0, 595.28, 92).fill(black);
    doc
      .fillColor("#FFFFFF")
      .font("Helvetica-Bold")
      .fontSize(20)
      .text("FIRSTGEAR", left, 28, { characterSpacing: 1.5 });
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#D4D4D8")
      .text("DRIVING SCHOOL  ·  PUNE, MAHARASHTRA (MH-12)", left, 54);
    doc.text("GSTIN: 27AABCF1234D1Z5  ·  SAC: 999293", left, 67);

    doc
      .fillColor("#FFFFFF")
      .font("Helvetica-Bold")
      .fontSize(14)
      .text("TAX INVOICE", 350, 30, { width: right - 350, align: "right" });
    doc
      .font("Helvetica")
      .fontSize(10)
      .fillColor("#E4E4E7")
      .text(invoice.invoice_number, 350, 50, { width: right - 350, align: "right" });

    // Status pill
    const statusText = String(invoice.status || "UNPAID").toUpperCase();
    doc
      .roundedRect(right - 78, 66, 78, 17, 4)
      .fill("#27272A");
    doc
      .fillColor("#FFFFFF")
      .font("Helvetica-Bold")
      .fontSize(8)
      .text(statusText, right - 78, 70.5, { width: 78, align: "center" });

    // --- 2. Bill To & Invoice Metadata ---
    let y = 118;
    const learnerName = invoice.learner?.user?.full_name || "Learner";
    const learnerEmail = invoice.learner?.user?.email || "";
    const learnerPhone = invoice.learner?.user?.phone || "";
    const learnerAddress = invoice.learner?.address || invoice.learner?.pickup_address || "Pune, Maharashtra";
    const courseName = invoice.enrollment?.course?.name || "Driving Course Package";
    const totalLessons = invoice.enrollment?.total_lessons || null;

    doc.fillColor(muted).font("Helvetica-Bold").fontSize(8).text("BILLED TO", left, y);
    doc.fillColor(black).font("Helvetica-Bold").fontSize(11).text(learnerName, left, y + 13);
    doc.fillColor(muted).font("Helvetica").fontSize(9);
    let addrY = y + 28;
    if (learnerPhone) {
      doc.text(`Phone: ${learnerPhone}`, left, addrY);
      addrY += 13;
    }
    if (learnerEmail) {
      doc.text(`Email: ${learnerEmail}`, left, addrY);
      addrY += 13;
    }
    doc.text(learnerAddress, left, addrY, { width: 250 });

    // Right metadata block
    const metaX = 350;
    const metaValX = 438;
    const metaW = right - metaValX;
    doc.fillColor(muted).font("Helvetica-Bold").fontSize(8).text("INVOICE DETAILS", metaX, y);
    const metaRows = [
      ["Invoice No.:", invoice.invoice_number],
      ["Issue Date:", formatDate(invoice.created_at)],
      ["Due Date:", formatDate(invoice.due_date || invoice.created_at)],
      ["Place of Supply:", "Maharashtra (27)"],
    ];
    let my = y + 13;
    for (const [k, v] of metaRows) {
      doc.fillColor(muted).font("Helvetica").fontSize(9).text(k, metaX, my);
      doc.fillColor(black).font("Helvetica-Bold").fontSize(9).text(v, metaValX, my, { width: metaW, align: "right" });
      my += 14;
    }

    // --- 3. Line Items Table (GST Split) ---
    y = Math.max(addrY + 34, my + 24);
    doc.rect(left, y, contentWidth, 24).fill(subtle);
    doc.fillColor(black).font("Helvetica-Bold").fontSize(8.5);
    doc.text("DESCRIPTION", left + 10, y + 8);
    doc.text("SAC / HSN", 300, y + 8, { width: 65, align: "right" });
    doc.text("TAX RATE", 375, y + 8, { width: 55, align: "right" });
    doc.text("AMOUNT", 440, y + 8, { width: right - 450, align: "right" });
    y += 24;
    drawRule(doc, y, black, 1);

    const schoolFee = Number(invoice.school_fee) || 0;
    const cgst = Number(invoice.cgst_amount) || 0;
    const sgst = Number(invoice.sgst_amount) || 0;
    const rtoFee = Number(invoice.govt_rto_fee) || 0;
    const total = Number(invoice.total_amount) || 0;
    const paid = Number(invoice.amount_paid) || 0;
    const balance = Number(invoice.balance_due) || 0;

    const lineItems = [
      {
        title: courseName,
        sub: totalLessons ? `${totalLessons} practical driving lessons (School Fee - Taxable)` : "Driving School Training Fee (Taxable)",
        sac: "999293",
        tax: "18% GST",
        amount: schoolFee,
      },
    ];
    if (rtoFee > 0) {
      lineItems.push({
        title: "Government RTO Licence Fees",
        sub: "Pass-through statutory fee collected on behalf of Pune RTO (Non-taxable)",
        sac: "Exempt",
        tax: "0% GST",
        amount: rtoFee,
      });
    }

    for (const item of lineItems) {
      y += 12;
      doc.fillColor(black).font("Helvetica-Bold").fontSize(9.5).text(item.title, left + 10, y, { width: 235 });
      doc.fillColor(muted).font("Helvetica").fontSize(8).text(item.sub, left + 10, y + 13, { width: 245 });
      doc.fillColor(muted).font("Helvetica").fontSize(9).text(item.sac, 300, y + 4, { width: 65, align: "right" });
      doc.fillColor(muted).font("Helvetica").fontSize(9).text(item.tax, 375, y + 4, { width: 55, align: "right" });
      doc.fillColor(black).font("Helvetica-Bold").fontSize(9.5).text(formatMoney(item.amount), 440, y + 4, {
        width: right - 450,
        align: "right",
      });
      y += 34;
      drawRule(doc, y);
    }

    // --- 4. Tax & Totals Summary (Right-Aligned) ---
    y += 16;
    const sumLabelX = 320;
    const sumValX = 435;
    const sumValW = right - sumValX - 10;

    const summaryRows = [
      ["Taxable School Fee", formatMoney(schoolFee), false],
      ["CGST @ 9%", formatMoney(cgst), false],
      ["SGST @ 9%", formatMoney(sgst), false],
    ];
    if (rtoFee > 0) {
      summaryRows.push(["Govt. RTO Fee (0% GST)", formatMoney(rtoFee), false]);
    }

    for (const [label, val] of summaryRows) {
      doc.fillColor(muted).font("Helvetica").fontSize(9).text(label, sumLabelX, y, { width: 110, align: "right" });
      doc.fillColor(black).font("Helvetica").fontSize(9).text(val, sumValX, y, { width: sumValW, align: "right" });
      y += 16;
    }

    y += 4;
    doc.rect(sumLabelX - 10, y, right - (sumLabelX - 10), 26).fill(black);
    doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(10).text("TOTAL AMOUNT", sumLabelX, y + 8, {
      width: 110,
      align: "right",
    });
    doc.text(formatMoney(total), sumValX, y + 8, { width: sumValW, align: "right" });
    y += 34;

    doc.fillColor(muted).font("Helvetica").fontSize(9).text("Amount Paid", sumLabelX, y, { width: 110, align: "right" });
    doc.fillColor("#065F46").font("Helvetica-Bold").fontSize(9).text(formatMoney(paid), sumValX, y, {
      width: sumValW,
      align: "right",
    });
    y += 16;

    doc.fillColor(black).font("Helvetica-Bold").fontSize(9.5).text("Balance Due", sumLabelX, y, {
      width: 110,
      align: "right",
    });
    doc.fillColor(balance > 0 ? "#991B1B" : black).text(formatMoney(balance), sumValX, y, {
      width: sumValW,
      align: "right",
    });
    y += 34;

    // --- 5. Payment Receipts History ---
    const payments = invoice.payments || [];
    if (payments.length > 0) {
      doc.fillColor(black).font("Helvetica-Bold").fontSize(9).text("PAYMENT RECEIPTS", left, y);
      y += 14;
      doc.rect(left, y, contentWidth, 20).fill(subtle);
      doc.fillColor(muted).font("Helvetica-Bold").fontSize(8);
      doc.text("DATE", left + 10, y + 6);
      doc.text("METHOD", 180, y + 6);
      doc.text("REFERENCE NO.", 260, y + 6);
      doc.text("AMOUNT", 440, y + 6, { width: right - 450, align: "right" });
      y += 20;

      for (const p of payments) {
        y += 8;
        doc.fillColor(black).font("Helvetica").fontSize(8.5);
        doc.text(formatDate(p.paid_at), left + 10, y);
        doc.text(p.method, 180, y);
        doc.text(p.reference_no || "-", 260, y);
        doc.font("Helvetica-Bold").text(formatMoney(p.amount), 440, y, {
          width: right - 450,
          align: "right",
        });
        y += 18;
        drawRule(doc, y);
      }
    }

    // --- 6. Footer Notes & Signatory ---
    const footerY = 735;
    drawRule(doc, footerY, "#D4D4D8");
    doc.fillColor(muted).font("Helvetica").fontSize(7.5);
    doc.text(
      "Notes: 1) Lessons cancelled less than 3 hours before start time still count toward course quota. " +
        "2) Government RTO fees are pass-through statutory charges with 0% GST. " +
        "3) This is a computer-generated GST tax invoice and does not require a physical signature.",
      left,
      footerY + 10,
      { width: 350, lineGap: 2 }
    );
    doc
      .fillColor(black)
      .font("Helvetica-Bold")
      .fontSize(8)
      .text("For FirstGear Driving School", 400, footerY + 12, { width: right - 400, align: "right" });
    doc
      .fillColor(muted)
      .font("Helvetica")
      .fontSize(7.5)
      .text("Authorized Signatory", 400, footerY + 34, { width: right - 400, align: "right" });

    doc.end();
  });
}
