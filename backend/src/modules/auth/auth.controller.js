import { z } from "zod";
import { loginUser, registerUser } from "./auth.service.js";
import { AppError, sendSuccess } from "../../utils/response.js";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const registerSchema = z.object({
  email: z.string().email(),
  phone: z.string().min(8).max(20),
  password: z.string().min(6),
  full_name: z.string().min(2).max(150),
  role: z.enum(["ADMIN", "INSTRUCTOR", "STAFF", "LEARNER", "PARENT"]).optional(),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional(),
});

export async function login(req, res, next) {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, "Invalid login payload", "VALIDATION_ERROR");
    }
    const data = await loginUser(parsed.data);
    return sendSuccess(res, data, "Login successful");
  } catch (err) {
    return next(err);
  }
}

export async function register(req, res, next) {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      throw new AppError(400, "Invalid registration payload", "VALIDATION_ERROR");
    }
    const data = await registerUser(parsed.data);
    return sendSuccess(res, data, "Account created", 201);
  } catch (err) {
    return next(err);
  }
}

export function me(req, res) {
  return sendSuccess(res, req.user);
}
