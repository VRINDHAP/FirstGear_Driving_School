/**
 * Collision-safe Invoice Number generator & Quotation Number builder (#16, #20).
 */
import crypto from "node:crypto";
import { supabase } from "../config/supabase.js";
import { AppError } from "./response.js";

/**
 * Generates a unique `FG-YYYY-NNNN` invoice number by inspecting the highest existing
 * sequence number (not `COUNT(*)` which breaks on deletes/concurrency).
 */
export async function generateUniqueInvoiceNumber() {
  const year = new Date().getUTCFullYear();
  const prefix = `FG-${year}-`;

  const { data: rows, error } = await supabase
    .from("invoices")
    .select("invoice_number")
    .like("invoice_number", `${prefix}%`)
    .order("invoice_number", { ascending: false })
    .limit(10);

  if (error) throw new AppError(500, error.message, "DB_ERROR");

  let maxSeq = 0;
  for (const r of rows || []) {
    const match = String(r.invoice_number || "").match(/^FG-\d{4}-(\d+)/);
    if (match) {
      const seq = Number(match[1]);
      if (Number.isFinite(seq) && seq > maxSeq) maxSeq = seq;
    }
  }

  return `${prefix}${String(maxSeq + 1).padStart(4, "0")}`;
}

/**
 * Inserts an invoice row with automatic retry on `23505` invoice_number collisions.
 */
export async function insertInvoiceWithRetry(rowBuilder, selectCols, maxAttempts = 4) {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const invoiceNumber =
      attempt === 0
        ? await generateUniqueInvoiceNumber()
        : `${await generateUniqueInvoiceNumber()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;

    const { data, error } = await supabase
      .from("invoices")
      .insert(rowBuilder(invoiceNumber))
      .select(selectCols)
      .single();

    if (!error) return data;
    if (error.code === "23505" && String(error.message || "").includes("invoice_number")) {
      continue;
    }
    throw new AppError(500, error.message, "DB_ERROR");
  }
  throw new AppError(409, "Could not allocate a unique invoice number. Please retry.", "INVOICE_SEQ_CONFLICT");
}

/**
 * Generates a unique, deterministic-per-quote Quotation Number (#20).
 * Includes year, course scope, date (YYYYMMDD), and short random/hash suffix so
 * different courses or dates never collide with the same quotation number.
 */
export function buildUniqueQuotationNumber({ learnerId = "", courses = [] } = {}) {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const courseKey =
    courses.length === 1
      ? String(courses[0]?.code || courses[0]?.vehicle_kind || "CRS")
          .replace(/[^A-Z0-9]/gi, "")
          .toUpperCase()
          .slice(0, 4)
      : `${courses.length}C`;
  const digest = crypto
    .createHash("sha256")
    .update(`${learnerId}:${courses.map((c) => c.id || c.name).sort().join(",")}:${y}${m}${d}`)
    .digest("hex")
    .slice(0, 5)
    .toUpperCase();
  return `QTN-${y}${m}${d}-${courseKey}-${digest}`;
}
