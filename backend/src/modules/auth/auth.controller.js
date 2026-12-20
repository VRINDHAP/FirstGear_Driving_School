import { z } from "zod";
import {
  changeAccountPassword,
  confirmEmailVerification,
  getAccountProfile,
  loginUser,
  refreshAccessToken,
  registerUser,
  requestEmailVerification,
  requestPasswordReset,
  resetPasswordWithToken,
  updateAccountProfile,
} from "./auth.service.js";
import { acceptInviteToken, inspectInviteToken } from "../invites/invites.service.js";
import { AppError, sendSuccess } from "../../utils/response.js";

// Email ID is the sole unique identifier for authentication.
const loginSchema = z
  .object({
    email: z.string().trim().email("Enter a valid email address").optional(),
    identifier: z.string().trim().email("Enter a valid email address").optional(),
    password: z.string().min(1, "Password is required"),
  })
  .refine((data) => Boolean(data.email || data.identifier), {
    message: "Email address is required",
  });

const registerSchema = z
  .object({
    full_name: z.string().trim().min(2, "Full name must be at least 2 characters").max(150),
    email: z.string().trim().email("Enter a valid email address"),
    phone: z.string().trim().min(10, "Enter a valid contact phone number").max(20),
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirm_password: z.string().min(6, "Please confirm your password"),
    role: z.enum(["LEARNER", "PARENT"]).default("LEARNER"),
    gender: z.enum(["MALE", "FEMALE", "OTHER"]).default("OTHER"),
    child_email: z.string().trim().email("Enter your child's valid email address").optional().or(z.literal("")).nullable(),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  })
  .refine(
    (data) =>
      data.role !== "PARENT" ||
      (typeof data.child_email === "string" && data.child_email.includes("@")),
    {
      message: "Enter your child's registered email address",
      path: ["child_email"],
    }
  )
  .refine(
    (data) =>
      data.role !== "PARENT" ||
      String(data.child_email || "").trim().toLowerCase() !== data.email.trim().toLowerCase(),
    {
      message: "Parent email must be different from your child's learner email",
      path: ["child_email"],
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
    const email = parsed.data.email || parsed.data.identifier;
    const data = await loginUser({ email, password: parsed.data.password });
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

const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2, "Full name must be at least 2 characters").max(150).optional(),
  phone: z.string().trim().min(10, "Enter a valid phone number").max(20).optional(),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional(),
});

const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Current password is required"),
    new_password: z.string().min(6, "New password must be at least 6 characters"),
    confirm_password: z.string().min(6, "Please confirm your new password"),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    message: "New passwords do not match",
    path: ["confirm_password"],
  });

export async function getProfile(req, res, next) {
  try {
    const data = await getAccountProfile(req.user.id);
    return sendSuccess(res, data);
  } catch (err) {
    return next(err);
  }
}

export async function updateProfile(req, res, next) {
  try {
    const parsed = updateProfileSchema.safeParse(req.body || {});
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message || "Invalid profile update",
        "VALIDATION_ERROR"
      );
    }
    const data = await updateAccountProfile(req.user.id, parsed.data);
    return sendSuccess(res, data, "Profile updated successfully");
  } catch (err) {
    return next(err);
  }
}

export async function changePassword(req, res, next) {
  try {
    const parsed = changePasswordSchema.safeParse(req.body || {});
    if (!parsed.success) {
      throw new AppError(
        400,
        parsed.error.issues[0]?.message || "Invalid password update",
        "VALIDATION_ERROR"
      );
    }
    const data = await changeAccountPassword(req.user.id, parsed.data);
    return sendSuccess(res, data, data.message);
  } catch (err) {
    return next(err);
  }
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

const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});

const resetPasswordSchema = z
  .object({
    token: z.string().min(10, "Reset token is required"),
    password: z.string().min(6, "Password must be at least 6 characters"),
    confirm_password: z.string().min(6, "Please confirm your password"),
  })
  .refine((d) => d.password === d.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

export async function forgotPassword(req, res, next) {
  try {
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || "Enter a valid email address", "VALIDATION_ERROR");
    }
    const data = await requestPasswordReset(parsed.data.email, req.headers.origin);
    return sendSuccess(res, data, data.message);
  } catch (err) {
    return next(err);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, parsed.error.issues[0]?.message || "Invalid reset payload", "VALIDATION_ERROR");
    }
    const data = await resetPasswordWithToken(parsed.data.token, parsed.data.password);
    return sendSuccess(res, data, data.message);
  } catch (err) {
    return next(err);
  }
}

export async function sendEmailVerify(req, res, next) {
  try {
    const data = await requestEmailVerification(req.user, req.headers.origin);
    return sendSuccess(res, data, data.message);
  } catch (err) {
    return next(err);
  }
}

export async function confirmEmailVerify(req, res, next) {
  try {
    const data = await confirmEmailVerification(req.params.token);
    return sendSuccess(res, data, "Email verified successfully");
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
