import express from "express";
import helmet from "helmet";

import reservationRoutes from "./routes/reservation.routes.js";
import { errorMiddleware } from "./middleware/error.middleware.js";
import { apiRateLimiter } from "./middleware/rate-limit.middleware.js";

export const app = express();

// Security headers
app.use(helmet());

// Request body size limit
app.use(express.json({ limit: "10kb" }));

// Health check (excluded from rate limiting)
app.get("/health", (_req, res) => {
  res.status(200).json({
    success: true,
    message: "Inventory Reservation Engine is running",
  });
});

// Apply rate limiting to API routes
app.use("/api", apiRateLimiter);

// Reservation routes
app.use("/api/reservations", reservationRoutes);

// Global error handler
app.use(errorMiddleware);