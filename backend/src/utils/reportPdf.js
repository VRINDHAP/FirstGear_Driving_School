/**
 * Professional A4 Financial & Operations Report PDF generator using PDFKit.
 * Replaces browser window.print() on /admin/reports with a crisp, structured report PDF.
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
  incomeText: "#065F46",
  costText: "#991B1B",
};

function formatMoney(value) {
  const num = Number(value) || 0;
  return `Rs. ${num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatGeneratedAt() {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(new Date());
}

function drawFrameAndFooter(doc, periodLabel, pageNum, totalPages) {
  const prevBottomMargin = doc.page.margins.bottom;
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
  doc.text(`FirstGear Driving School  ·  Owner Financial Report (${periodLabel})  ·  Confidential`, PAGE.left, fy + 5, {
    width: 390,
    lineBreak: false,
  });
  doc.text(`Page ${pageNum} of ${totalPages}`, PAGE.right - 100, fy + 5, {
    width: 100,
    align: "right",
    lineBreak: false,
  });
  doc.restore();
  doc.page.margins.bottom = prevBottomMargin;
}

/**
 * Generates an A4 PDF Buffer for the admin reports summary object.
 * @param {object} report Result of getReportsSummary(period)
 * @returns {Promise<Buffer>}
 */
export function buildAdminReportPdfBuffer(report) {
  return new Promise((resolve, reject) => {
    const periodLabel = String(report.period || "month").toUpperCase();
    const doc = new PDFDocument({
      size: "A4",
      margin: PAGE.margin,
      bufferPages: true,
      info: {
        Title: `FirstGear Financial Report - ${periodLabel}`,
        Author: "FirstGear Driving School, Pune",
        Subject: "Owner Financial and Operations Summary Report",
      },
    });

    const chunks = [];
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const { left, right, contentWidth } = PAGE;

    // Header Band
    doc.rect(24, 24, PAGE.width - 48, 80).fill(COLORS.black);
    drawCarEmblem(doc, left + 2, 46, 36);
    doc
      .fillColor(COLORS.white)
      .font("Helvetica-Bold")
      .fontSize(16)
      .text("FIRSTGEAR DRIVING SCHOOL", left + 48, 45, { characterSpacing: 0.6 });
    doc
      .fillColor("#D4D4D8")
      .font("Helvetica")
      .fontSize(8)
      .text("Financial & Fleet Operations Summary  ·  Pune (MH-12)", left + 48, 66);

    doc
      .fillColor(COLORS.white)
      .font("Helvetica-Bold")
      .fontSize(12)
      .text("OWNER REPORT", right - 160, 44, { width: 160, align: "right" });
    doc
      .fillColor("#D4D4D8")
      .font("Helvetica")
      .fontSize(8)
      .text(`Period: ${periodLabel}`, right - 160, 61, { width: 160, align: "right" });
    doc
      .fillColor("#A1A1AA")
      .font("Helvetica")
      .fontSize(7)
      .text(`Generated: ${formatGeneratedAt()} IST`, right - 160, 73, { width: 160, align: "right" });

    // Headline KPI Cards (4 across)
    let y = 122;
    const gap = 8;
    const cardW = (contentWidth - gap * 3) / 4;
    const cardH = 54;
    const kpis = [
      {
        label: `INCOME (${periodLabel})`,
        value: formatMoney(report.headline?.total_income_inr),
        color: COLORS.incomeText,
      },
      {
        label: "RUNNING COST",
        value: formatMoney(report.headline?.total_running_cost_inr),
        color: COLORS.costText,
      },
      {
        label: "FIRST-TRY RTO PASS",
        value: `${Number(report.headline?.first_try_pass_rate_pct || 0).toFixed(1)}%`,
        color: COLORS.black,
      },
      {
        label: "ENQUIRY CONVERSION",
        value: `${Number(report.headline?.enquiry_conversion_rate_pct || 0).toFixed(1)}%`,
        color: COLORS.black,
      },
    ];

    kpis.forEach((k, idx) => {
      const kx = left + idx * (cardW + gap);
      doc.rect(kx, y, cardW, cardH).fillAndStroke(COLORS.subtleAlt, COLORS.border);
      doc
        .fillColor(COLORS.light)
        .font("Helvetica-Bold")
        .fontSize(6.4)
        .text(k.label, kx + 8, y + 10, { width: cardW - 16 });
      doc
        .fillColor(k.color)
        .font("Helvetica-Bold")
        .fontSize(11.5)
        .text(k.value, kx + 8, y + 25, { width: cardW - 16 });
    });

    y += cardH + 22;

    // Section 1: Income Per Course
    doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(9.5).text("1. INCOME PER COURSE", left, y);
    y += 14;
    const courseCols = [
      { label: "COURSE NAME", w: 223.28, align: "left" },
      { label: "INVOICES", w: 70, align: "center" },
      { label: "BILLED (Rs.)", w: 115, align: "right" },
      { label: "COLLECTED (Rs.)", w: 115, align: "right" },
    ];
    let cx = left;
    doc.rect(left, y, contentWidth, 21).fill(COLORS.black);
    courseCols.forEach((c) => {
      doc.fillColor(COLORS.white).font("Helvetica-Bold").fontSize(6.8).text(c.label, cx + 6, y + 7, {
        width: c.w - 12,
        align: c.align,
      });
      cx += c.w;
    });
    y += 21;

    const courses = report.income_per_course || [];
    let totalInvCount = 0;
    let totalBilled = 0;
    let totalCollected = 0;

    if (courses.length === 0) {
      doc.rect(left, y, contentWidth, 22).strokeColor(COLORS.border).lineWidth(0.5).stroke();
      doc.fillColor(COLORS.light).font("Helvetica").fontSize(7.8).text("No course billing data for this period.", left + 8, y + 7);
      y += 22;
    } else {
      courses.forEach((c, i) => {
        totalInvCount += Number(c.invoice_count) || 0;
        totalBilled += Number(c.billed_inr) || 0;
        totalCollected += Number(c.collected_inr) || 0;
        doc
          .rect(left, y, contentWidth, 21)
          .fillAndStroke(i % 2 === 1 ? COLORS.subtleAlt : COLORS.white, COLORS.border);
        let x = left;
        doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(8).text(c.course_name || "-", x + 6, y + 6.5, {
          width: courseCols[0].w - 12,
        });
        x += courseCols[0].w;
        doc.font("Helvetica").fillColor(COLORS.muted).text(String(c.invoice_count || 0), x + 4, y + 6.5, {
          width: courseCols[1].w - 8,
          align: "center",
        });
        x += courseCols[1].w;
        doc.fillColor(COLORS.black).text(formatMoney(c.billed_inr), x + 4, y + 6.5, {
          width: courseCols[2].w - 10,
          align: "right",
        });
        x += courseCols[2].w;
        doc.fillColor(COLORS.incomeText).font("Helvetica-Bold").text(formatMoney(c.collected_inr), x + 4, y + 6.5, {
          width: courseCols[3].w - 10,
          align: "right",
        });
        y += 21;
      });
      // Totals row
      doc.rect(left, y, contentWidth, 21).fillAndStroke(COLORS.subtle, COLORS.border);
      let x = left;
      doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(8).text("TOTAL", x + 6, y + 6.5, {
        width: courseCols[0].w - 12,
      });
      x += courseCols[0].w;
      doc.text(String(totalInvCount), x + 4, y + 6.5, { width: courseCols[1].w - 8, align: "center" });
      x += courseCols[1].w;
      doc.text(formatMoney(totalBilled), x + 4, y + 6.5, { width: courseCols[2].w - 10, align: "right" });
      x += courseCols[2].w;
      doc.fillColor(COLORS.incomeText).text(formatMoney(totalCollected), x + 4, y + 6.5, {
        width: courseCols[3].w - 10,
        align: "right",
      });
      y += 21;
    }

    y += 22;

    // Section 2: Running Cost Per Vehicle
    doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(9.5).text("2. FLEET RUNNING COST PER VEHICLE", left, y);
    y += 14;
    const vehCols = [
      { label: "VEHICLE", w: 100, align: "left" },
      { label: "MODEL", w: 148.28, align: "left" },
      { label: "FUEL (Rs.)", w: 90, align: "right" },
      { label: "REPAIRS / MAINT.", w: 95, align: "right" },
      { label: "TOTAL COST", w: 90, align: "right" },
    ];
    cx = left;
    doc.rect(left, y, contentWidth, 21).fill(COLORS.black);
    vehCols.forEach((c) => {
      doc.fillColor(COLORS.white).font("Helvetica-Bold").fontSize(6.8).text(c.label, cx + 6, y + 7, {
        width: c.w - 12,
        align: c.align,
      });
      cx += c.w;
    });
    y += 21;

    const vehicles = report.running_cost_per_vehicle || [];
    let sumFuel = 0;
    let sumMaint = 0;
    let sumVehTotal = 0;

    if (vehicles.length === 0) {
      doc.rect(left, y, contentWidth, 22).strokeColor(COLORS.border).lineWidth(0.5).stroke();
      doc.fillColor(COLORS.light).font("Helvetica").fontSize(7.8).text("No vehicle fuel or maintenance costs logged for this period.", left + 8, y + 7);
      y += 22;
    } else {
      vehicles.forEach((v, i) => {
        if (y + 22 > PAGE.height - 64) {
          doc.addPage();
          y = 48;
        }
        sumFuel += Number(v.fuel_cost_inr) || 0;
        sumMaint += Number(v.maintenance_cost_inr) || 0;
        sumVehTotal += Number(v.total_cost_inr) || 0;
        doc
          .rect(left, y, contentWidth, 21)
          .fillAndStroke(i % 2 === 1 ? COLORS.subtleAlt : COLORS.white, COLORS.border);
        let x = left;
        doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(7.8).text(v.vehicle_code || "-", x + 6, y + 6.5, {
          width: vehCols[0].w - 10,
        });
        x += vehCols[0].w;
        doc.font("Helvetica").fillColor(COLORS.muted).text(v.model_name || "-", x + 6, y + 6.5, {
          width: vehCols[1].w - 10,
        });
        x += vehCols[1].w;
        doc.fillColor(COLORS.black).text(formatMoney(v.fuel_cost_inr), x + 4, y + 6.5, {
          width: vehCols[2].w - 8,
          align: "right",
        });
        x += vehCols[2].w;
        doc.text(formatMoney(v.maintenance_cost_inr), x + 4, y + 6.5, {
          width: vehCols[3].w - 8,
          align: "right",
        });
        x += vehCols[3].w;
        doc.fillColor(COLORS.costText).font("Helvetica-Bold").text(formatMoney(v.total_cost_inr), x + 4, y + 6.5, {
          width: vehCols[4].w - 8,
          align: "right",
        });
        y += 21;
      });
      // Totals row
      doc.rect(left, y, contentWidth, 21).fillAndStroke(COLORS.subtle, COLORS.border);
      let x = left;
      doc.fillColor(COLORS.black).font("Helvetica-Bold").fontSize(8).text("TOTAL FLEET COST", x + 6, y + 6.5, {
        width: vehCols[0].w + vehCols[1].w - 12,
      });
      x += vehCols[0].w + vehCols[1].w;
      doc.text(formatMoney(sumFuel), x + 4, y + 6.5, { width: vehCols[2].w - 8, align: "right" });
      x += vehCols[2].w;
      doc.text(formatMoney(sumMaint), x + 4, y + 6.5, { width: vehCols[3].w - 8, align: "right" });
      x += vehCols[3].w;
      doc.fillColor(COLORS.costText).text(formatMoney(sumVehTotal), x + 4, y + 6.5, {
        width: vehCols[4].w - 8,
        align: "right",
      });
      y += 21;
    }

    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i += 1) {
      doc.switchToPage(i);
      drawFrameAndFooter(doc, periodLabel, i + 1, range.count);
    }

    doc.end();
  });
}
