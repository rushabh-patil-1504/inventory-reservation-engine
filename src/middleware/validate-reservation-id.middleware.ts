import type { Request, Response, NextFunction } from "express";
import { reservationIdSchema } from "../validators/reservation-id.schema.js";

export function validateReservationId(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const result = reservationIdSchema.safeParse({
    id: req.params.id,
  });

  if (!result.success) {
    res.status(400).json({
      success: false,
      error: {
        code: "INVALID_RESERVATION_ID",
        message: "Reservation ID must be a positive integer",
      },
    });
    return;
  }

  next();
}