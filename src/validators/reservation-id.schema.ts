import { z } from "zod";

export const reservationIdSchema = z.object({
  id: z
    .string()
    .regex(/^[1-9]\d*$/, "Reservation ID must be a positive integer")
    .refine(
      (value) => Number.isSafeInteger(Number(value)),
      "Reservation ID is too large"
    ),
});