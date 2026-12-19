// Shared Invoice PDF Download route (/api/v1/invoices/:invoiceId/pdf)
// Accessible by: ADMIN/STAFF (any), LEARNER (own only), PARENT (linked child only).
import { Router } from "express";
import { z } from "zod";
import { supabase } from "../../config/supabase.js";
import { authenticate } from "../../middleware/auth.js";
import { buildInvoicePdfBuffer } from "../../utils/invoicePdf.js";
import { AppError } from "../../utils/response.js";

export const invoicePdfRoutes = Router();

const uuidSchema = z.string().uuid();

invoicePdfRoutes.get("/:invoiceId/pdf", authenticate, async (req, res, next) => {
  try {
    const parsedId = uuidSchema.safeParse(req.params.invoiceId);
    if (!parsedId.success) {
      throw new AppError(400, "Invalid invoice id.", "VALIDATION_ERROR");
    }

    const { data: invoice, error } = await supabase
      .from("invoices")
      .select(`
        id, invoice_number, school_fee, cgst_amount, sgst_amount, govt_rto_fee,
        total_amount, amount_paid, balance_due, status, due_date, created_at,
        learner:learners (
          id, user_id, parent_user_id, address, pickup_address,
          user:users!learners_user_id_fkey ( full_name, email, phone )
        ),
        enrollment:enrollments (
          total_lessons,
          course:courses ( name )
        ),
        payments ( amount, method, reference_no, paid_at )
      `)
      .eq("id", parsedId.data)
      .maybeSingle();

    if (error) throw new AppError(500, error.message, "DB_ERROR");
    if (!invoice) throw new AppError(404, "Invoice not found.", "NOT_FOUND");

    // Ownership authorization
    const role = req.user.role;
    const isAllowed =
      role === "ADMIN" ||
      role === "STAFF" ||
      (role === "LEARNER" && invoice.learner?.user_id === req.user.id) ||
      (role === "PARENT" && invoice.learner?.parent_user_id === req.user.id);

    if (!isAllowed) {
      throw new AppError(403, "You are not authorized to download this invoice.", "FORBIDDEN");
    }

    const pdfBuffer = await buildInvoicePdfBuffer(invoice);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${invoice.invoice_number}.pdf"`
    );
    res.setHeader("Content-Length", pdfBuffer.length);
    return res.status(200).send(pdfBuffer);
  } catch (err) {
    return next(err);
  }
});
