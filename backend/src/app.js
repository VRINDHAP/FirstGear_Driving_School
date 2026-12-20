import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { authRoutes } from "./modules/auth/auth.routes.js";
import { adminRoutes } from "./modules/admin/admin.routes.js";
import { learnerRoutes } from "./modules/learner/learner.routes.js";
import { instructorRoutes } from "./modules/instructor/instructor.routes.js";
import { staffRoutes } from "./modules/staff/staff.routes.js";
import { invoicePdfRoutes } from "./modules/invoices/invoices.routes.js";
import { schedulingRoutes } from "./modules/scheduling/scheduling.routes.js";
import { publicRoutes } from "./modules/public/public.routes.js";
import { fleetRoutes } from "./modules/fleet/fleet.routes.js";
import { rateLimit } from "./middleware/rateLimit.js";

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin(origin, callback) {
        // Allow server-to-server / curl (no origin), configured origins, and any localhost/127.0.0.1 port in dev.
        if (
          !origin ||
          env.corsOrigins.includes(origin) ||
          (env.nodeEnv !== "production" && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
        ) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(express.json());

  app.get("/", (_req, res) => {
    res.json({
      status: "ok",
      service: env.appName,
      health: "/health",
      api_prefix: env.apiV1Prefix,
      routes: [
        "/api/v1/auth",
        "/api/v1/admin",
        "/api/v1/learner",
        "/api/v1/instructor",
        "/api/v1/staff",
      ],
    });
  });

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", service: env.appName });
  });

  // Modular Team Routers
  app.use(`${env.apiV1Prefix}/auth`, authRoutes);
  app.use(`${env.apiV1Prefix}/admin`, adminRoutes); // Nandana
  app.use(`${env.apiV1Prefix}/learner`, learnerRoutes); // Sooraj
  app.use(`${env.apiV1Prefix}/instructor`, instructorRoutes); // Surya
  app.use(`${env.apiV1Prefix}/staff`, staffRoutes); // Vrindha
  app.use(`${env.apiV1Prefix}/invoices`, invoicePdfRoutes); // GST Tax Invoice PDF
  app.use(`${env.apiV1Prefix}/scheduling`, schedulingRoutes); // Smart slot scheduler
  app.use(`${env.apiV1Prefix}/vehicles`, fleetRoutes); // Shared Admin + Staff fleet add/remove
  app.use(
    `${env.apiV1Prefix}/public`,
    rateLimit({ name: "public", maxRequests: 20, windowMs: 15 * 60 * 1000 }),
    publicRoutes
  ); // Public landing page enquiries

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      detail: "Route not found",
      error: { code: "NOT_FOUND", detail: "Route not found" },
    });
  });

  app.use(errorHandler);

  return app;
}
