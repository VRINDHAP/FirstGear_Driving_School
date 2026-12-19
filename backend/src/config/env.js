import dotenv from "dotenv";

dotenv.config();

export const env = {
  appName: process.env.APP_NAME || "FirstGear Driving School API",
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT || 8000),
  apiV1Prefix: "/api/v1",

  supabaseUrl: process.env.SUPABASE_URL || "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  supabaseStorageBucket: process.env.SUPABASE_STORAGE_BUCKET || "firstgear-documents",

  jwtSecretKey: process.env.JWT_SECRET_KEY || "change-me-in-production",
  accessTokenExpiresIn: process.env.ACCESS_TOKEN_EXPIRES_IN || "1h",
  refreshTokenExpiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || "7d",

  corsOrigins: (process.env.CORS_ORIGINS || "http://localhost:3000,http://127.0.0.1:3000")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),

  gstRatePercent: Number(process.env.GST_RATE_PERCENT || 18),
  extraLessonFeeInr: Number(process.env.EXTRA_LESSON_FEE_INR || 450),
  lateCancellationHours: Number(process.env.LATE_CANCELLATION_HOURS || 3),
  llMinWaitDays: Number(process.env.LL_MIN_WAIT_DAYS || 30),
  llValidityMonths: Number(process.env.LL_VALIDITY_MONTHS || 6),
};
