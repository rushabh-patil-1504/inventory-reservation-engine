import { z } from "zod";

export const createReservationSchema = z.object({
  orderId: z
    .string()
    .trim()
    .min(1, "Order ID is required")
    .max(100, "Order ID cannot exceed 100 characters"),

  inventoryItemId: z
    .number()
    .int("Inventory item ID must be an integer")
    .positive("Inventory item ID must be positive"),

  quantity: z
    .number()
    .finite()
    .positive("Quantity must be greater than zero")
    .refine(
      (value) => Number.isInteger(value * 1000),
      "Quantity can have at most 3 decimal places"
    ),

  expirationMinutes: z
    .number()
    .int("Expiration must be an integer")
    .positive("Expiration must be greater than zero")
    .max(1440, "Expiration cannot exceed 24 hours")
    .optional(),
});

export type CreateReservationRequest = z.infer<
  typeof createReservationSchema
>;