import type { Request, Response, NextFunction } from "express";
import { reservationService } from "../services/reservation.service.js";

export class ReservationController {
  async create(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const idempotencyKey = req.header("Idempotency-Key");

      // Validate Idempotency-Key
      if (
        !idempotencyKey ||
        idempotencyKey.trim().length === 0 ||
        idempotencyKey.length > 255
      ) {
        res.status(400).json({
          success: false,
          error: {
            code: "INVALID_IDEMPOTENCY_KEY",
            message:
              "A valid Idempotency-Key header is required (1-255 characters).",
          },
        });
        return;
      }

      const result = await reservationService.createReservation(
        req.body,
        idempotencyKey.trim()
      );

      res.status(result.status).json({
        success: true,
        message: result.replay
          ? "Original reservation response returned"
          : "Inventory reserved successfully",
        replayed: result.replay,
        data: result.data,
      });
    } catch (error) {
      next(error);
    }
  }

  async release(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const reservationId = Number(req.params.id);

      const result = await reservationService.releaseReservation(
        reservationId
      );

      res.status(200).json({
        success: true,
        message: result.message,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async confirm(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const reservationId = Number(req.params.id);

      const result = await reservationService.confirmReservation(
        reservationId
      );

      res.status(200).json({
        success: true,
        message: result.message,
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const reservationController = new ReservationController();