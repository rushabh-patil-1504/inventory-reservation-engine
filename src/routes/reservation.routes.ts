import { Router } from "express";

import { reservationController } from "../controllers/reservation.controller.js";
import { validateCreateReservation } from "../middleware/validate.middleware.js";
import { validateReservationId } from "../middleware/validate-reservation-id.middleware.js";

const router = Router();

// Create reservation
router.post("/", validateCreateReservation, (req, res, next) => {
  reservationController.create(req, res, next);
});

// Release reservation
router.post("/:id/release", validateReservationId, (req, res, next) => {
  reservationController.release(req, res, next);
});

// Confirm reservation
router.post("/:id/confirm", validateReservationId, (req, res, next) => {
  reservationController.confirm(req, res, next);
});

export default router;