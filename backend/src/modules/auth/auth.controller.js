import { z } from "zod";
import { loginUser, refreshAccessToken, registerUser } from "./auth.service.js";
import { acceptInviteToken, inspectInviteToken } from "../invites/invites.service.js";
import { AppError, sendSuccess } from "../../utils/response.js";

// Accept either `identifier` (email or phone) or legacy `email` field.
const loginSchema = z
  .object({
    identifier: z.string().trim().min(3).optional(),
    email: z.string().trim().min(3).optional(),
    password: z.string().min(1, "Password is required"),
  })
  .refine((data) => Boolean(data.identifier || data.email), {
    message: "Email or phone number is required",
  });

const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, "Full name must be at least 2 characters").max(150),
    email: z.string().trim().email("Enter a valid email address"),
    phone: z.string().trim().min(10, "Enter a valid phone number").max(20),
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirm_password: z.string().min(6, "Please confirm your password"),
    role: z.enum(["LEARNER", "PARENT"]).default("LEARNER"),
    gender: z.enum(["MALE", "FEMALE", "OTHER"]).default("OTHER"),
    child_phone: z.string().trim().optional().nullable(),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  })
  .refine(
    (data) => data.role !== "PARENT" || (typeof data.child_phone === "string" && data.child_phone.trim().length >= 10),
    {
      message: "Enter your child's registered phone number",
      path: ["child_phone"],
    }
  );

const refreshSchema = z.object({
  refresh_token: z.string().min(1),
});

export async function login(req, res, next) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || "Invalid login payload", "VALIDATION_ERROR");
    }
    const identifier = parsed.data.identifier || parsed.data.email;
    const data = await loginUser({ identifier, password: parsed.data.password });
    return sendSuccess(res, data, "Login successful");
  } catch (err) {
    return next(err);
  }
}

export async function register(req, res, next) {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message || "Invalid registration payload",
        "VALIDATION_ERROR"
      );
    }
    const data = await registerUser(parsed.data);
    return sendSuccess(res, data, "Account created", 201);
  } catch (err) {
    return next(err);
  }
}

export async function refresh(req, res, next) {
  try {
    const parsed = refreshSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, "Refresh token is required", "VALIDATION_ERROR");
    }
    const data = await refreshAccessToken(parsed.data.refresh_token);
    return sendSuccess(res, data, "Session refreshed");
  } catch (err) {
    return next(err);
  }
}

export function me(req, res) {
  return sendSuccess(res, req.user);
}

const acceptInviteSchema = z
  .object({
    full_name: z.string().trim().min(2, "Full name must be at least 2 characters").max(150),
    email: z.string().trim().email("Enter a valid email address").optional().or(z.literal("")),
    phone: z.string().trim().min(10, "Enter a valid phone number").max(20),
    gender: z.enum(["MALE", "FEMALE", "OTHER"]).default("OTHER"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirm_password: z.string().min(6, "Please confirm your password"),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export async function getInvite(req, res, next) {
  try {
    const data = await inspectInviteToken(req.params.token);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function acceptInvite(req, res, next) {
  try {
    const parsed = acceptInviteSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message || "Invalid onboarding details",
        "VALIDATION_ERROR"
      );
    }
    const data = await acceptInviteToken(req.params.token, parsed.data);
    return sendSuccess(res, data, "Account activated successfully", 201);
  } catch (err) {
    return next(err);
  }
}
