import type {
  Request,
  Response,
  NextFunction,
} from "express";

import { createReservationSchema } from "../validators/reservation.schema.js";

export function validateCreateReservation(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const result = createReservationSchema.safeParse(req.body);

  if (!result.success) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Invalid request data",
        details: result.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
    });

    return;
  }

  req.body = result.data;

  next();
}