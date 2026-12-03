import { executeTransaction } from "../database/transaction.js";
import { AppError } from "../errors/AppError.js";
import { createRequestHash } from "../utils/hash.js";

import type { PoolConnection } from "mysql2/promise";

export interface CreateReservationInput {
  orderId: string;
  inventoryItemId: number;
  quantity: number;
  expirationMinutes?: number;
}

interface InventoryRow {
  id: number;
  sku: string;
  name: string;
  available_quantity: string;
  reserved_quantity: string;
}

interface IdempotencyRow {
  request_hash: string;
  response_status: number | null;
  response_body: unknown;
  state: "PROCESSING" | "COMPLETED";
}

interface ReservationRow {
  id: number;
  inventory_item_id: number;
  quantity: string;
  status: "ACTIVE" | "RELEASED" | "CONFIRMED" | "EXPIRED";
  expires_at: Date | string;
}

export class ReservationService {
  async createReservation(
    input: CreateReservationInput,
    idempotencyKey: string
  ) {
    const {
      orderId,
      inventoryItemId,
      quantity,
      expirationMinutes = 15,
    } = input;

    // -----------------------------
    // Input validation
    // -----------------------------

    if (!orderId || orderId.trim() === "") {
      throw new AppError(
        "Order ID is required",
        400,
        "INVALID_ORDER_ID"
      );
    }

    if (!Number.isInteger(inventoryItemId) || inventoryItemId <= 0) {
      throw new AppError(
        "Invalid inventory item ID",
        400,
        "INVALID_INVENTORY_ID"
      );
    }

    if (
      !Number.isFinite(quantity) ||
      quantity <= 0 ||
      !Number.isInteger(quantity * 1000)
    ) {
      throw new AppError(
        "Quantity must be positive and have at most 3 decimal places",
        400,
        "INVALID_QUANTITY"
      );
    }

    if (
      !Number.isFinite(expirationMinutes) ||
      expirationMinutes <= 0
    ) {
      throw new AppError(
        "Expiration time must be greater than zero",
        400,
        "INVALID_EXPIRATION"
      );
    }

    if (!idempotencyKey || idempotencyKey.trim() === "") {
      throw new AppError(
        "Idempotency-Key header is required",
        400,
        "IDEMPOTENCY_KEY_REQUIRED"
      );
    }

    // Normalize request for hashing
    const normalizedInput = {
      orderId,
      inventoryItemId,
      quantity,
      expirationMinutes,
    };

    const requestHash = createRequestHash(normalizedInput);

    return executeTransaction(async (connection) => {
      // -----------------------------
      // 1. Lock/check idempotency key
      // -----------------------------

      await connection.execute(
        `INSERT INTO idempotency_keys
          (idempotency_key, request_hash, state)
         VALUES (?, ?, 'PROCESSING')
         ON DUPLICATE KEY UPDATE idempotency_key = idempotency_key`,
        [idempotencyKey, requestHash]
      );

      const [idempotencyRows] = await connection.execute(
        `SELECT request_hash, response_status, response_body, state
         FROM idempotency_keys
         WHERE idempotency_key = ?
         FOR UPDATE`,
        [idempotencyKey]
      );

      const idempotencyRecord =
        (idempotencyRows as IdempotencyRow[])[0];

      if (!idempotencyRecord) {
        throw new AppError(
          "Unable to process idempotency key",
          500,
          "IDEMPOTENCY_ERROR"
        );
      }

      // Key reused with a different request
      if (idempotencyRecord.request_hash !== requestHash) {
        throw new AppError(
          "Idempotency key was used with a different request",
          409,
          "IDEMPOTENCY_KEY_CONFLICT"
        );
      }

      // Request already completed
      if (idempotencyRecord.state === "COMPLETED") {
        const savedResponse =
          typeof idempotencyRecord.response_body === "string"
            ? JSON.parse(idempotencyRecord.response_body)
            : idempotencyRecord.response_body;

        return {
          replay: true,
          status: idempotencyRecord.response_status ?? 201,
          data: savedResponse,
        };
      }

      // -----------------------------
      // 2. Lock inventory row
      // -----------------------------

      const [inventoryRows] = await connection.execute(
        `SELECT id, sku, name, available_quantity, reserved_quantity
         FROM inventory_items
         WHERE id = ?
         FOR UPDATE`,
        [inventoryItemId]
      );

      const inventory =
        (inventoryRows as InventoryRow[])[0];

      if (!inventory) {
        throw new AppError(
          "Inventory item not found",
          404,
          "INVENTORY_NOT_FOUND"
        );
      }

      // -----------------------------
      // 3. Check available quantity
      // -----------------------------

      const availableQuantity = Number(
        inventory.available_quantity
      );

      if (availableQuantity < quantity) {
        throw new AppError(
          `Insufficient stock. Available quantity: ${availableQuantity}`,
          409,
          "INSUFFICIENT_STOCK"
        );
      }

      // -----------------------------
      // 4. Calculate expiration
      // -----------------------------

     

      // -----------------------------
      // 5. Update inventory
      // -----------------------------

      await connection.execute(
        `UPDATE inventory_items
         SET available_quantity = available_quantity - ?,
             reserved_quantity = reserved_quantity + ?
         WHERE id = ?`,
        [quantity, quantity, inventoryItemId]
      );

      // -----------------------------
      // 6. Create reservation
      // -----------------------------

     const [reservationResult] = await connection.execute(
  `INSERT INTO reservations
   (order_id, inventory_item_id, quantity, status, expires_at)
   VALUES (
     ?, ?, ?, 'ACTIVE',
     DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? MINUTE)
   )`,
  [orderId, inventoryItemId, quantity, expirationMinutes]
);

      const reservationId = (
        reservationResult as { insertId: number }
      ).insertId;

      const [expiryRows] = await connection.execute(
  `SELECT expires_at
   FROM reservations
   WHERE id = ?`,
  [reservationId]
);

const expiresAt = (expiryRows as any[])[0].expires_at;

      // -----------------------------
      // 7. Build response
      // -----------------------------

      const responseBody = {
        reservationId,
        orderId,
        inventoryItemId,
        itemName: inventory.name,
        sku: inventory.sku,
        quantity,
        status: "ACTIVE",
        expiresAt,
      };

      // -----------------------------
      // 8. Save idempotency response
      // -----------------------------

      await connection.execute(
        `UPDATE idempotency_keys
         SET response_status = ?,
             response_body = ?,
             state = 'COMPLETED'
         WHERE idempotency_key = ?`,
        [
          201,
          JSON.stringify(responseBody),
          idempotencyKey,
        ]
      );

      return {
        replay: false,
        status: 201,
        data: responseBody,
      };
    });
  }

  async releaseReservation(reservationId: number) {
    if (!Number.isInteger(reservationId) || reservationId <= 0) {
      throw new AppError(
        "Invalid reservation ID",
        400,
        "INVALID_RESERVATION_ID"
      );
    }

    return executeTransaction(async (connection) => {
      // Lock the reservation
      const [reservationRows] = await connection.execute(
        `SELECT id, inventory_item_id, quantity, status
         FROM reservations
         WHERE id = ?
         FOR UPDATE`,
        [reservationId]
      );

      const reservation = (reservationRows as ReservationRow[])[0];

      if (!reservation) {
        throw new AppError(
          "Reservation not found",
          404,
          "RESERVATION_NOT_FOUND"
        );
      }

      // Already released
      if (reservation.status === "RELEASED") {
        return {
          reservationId,
          status: "RELEASED",
          message: "Reservation was already released",
          alreadyReleased: true,
        };
      }

      // Cannot release confirmed stock
      if (reservation.status === "CONFIRMED") {
        throw new AppError(
          "Confirmed reservation cannot be released",
          409,
          "RESERVATION_ALREADY_CONFIRMED"
        );
      }

      // Cannot release expired stock again
      if (reservation.status === "EXPIRED") {
        return {
          reservationId,
          status: "EXPIRED",
          message: "Reservation has already expired",
          alreadyReleased: true,
        };
      }

      // Lock inventory
      const [inventoryRows] = await connection.execute(
        `SELECT id, available_quantity, reserved_quantity
         FROM inventory_items
         WHERE id = ?
         FOR UPDATE`,
        [reservation.inventory_item_id]
      );

      const inventory = (inventoryRows as InventoryRow[])[0];

      if (!inventory) {
        throw new AppError(
          "Inventory item not found",
          404,
          "INVENTORY_NOT_FOUND"
        );
      }

      // Restore inventory
      await connection.execute(
        `UPDATE inventory_items
         SET available_quantity = available_quantity + ?,
             reserved_quantity = reserved_quantity - ?
         WHERE id = ?`,
        [
          reservation.quantity,
          reservation.quantity,
          reservation.inventory_item_id,
        ]
      );

      // Update reservation status
      await connection.execute(
        `UPDATE reservations
         SET status = 'RELEASED'
         WHERE id = ?`,
        [reservationId]
      );

      return {
        reservationId,
        status: "RELEASED",
        message: "Reservation released successfully",
        alreadyReleased: false,
      };
    });
  }

  async confirmReservation(reservationId: number) {
    if (!Number.isInteger(reservationId) || reservationId <= 0) {
      throw new AppError(
        "Invalid reservation ID",
        400,
        "INVALID_RESERVATION_ID"
      );
    }

    return executeTransaction(async (connection) => {
      // Lock reservation
      const [reservationRows] = await connection.execute(
        `SELECT id, inventory_item_id, quantity, status, expires_at
         FROM reservations
         WHERE id = ?
         FOR UPDATE`,
        [reservationId]
      );

      const reservation = (reservationRows as ReservationRow[])[0];

      if (!reservation) {
        throw new AppError(
          "Reservation not found",
          404,
          "RESERVATION_NOT_FOUND"
        );
      }

      if (reservation.status === "CONFIRMED") {
        return {
          reservationId,
          status: "CONFIRMED",
          message: "Reservation was already confirmed",
          alreadyConfirmed: true,
        };
      }

      if (reservation.status !== "ACTIVE") {
        throw new AppError(
          `Cannot confirm reservation with status ${reservation.status}`,
          409,
          "INVALID_RESERVATION_STATUS"
        );
      }

      // Check expiration
      const [expiryRows] = await connection.execute(
  `SELECT
     expires_at <= UTC_TIMESTAMP() AS is_expired
   FROM reservations
   WHERE id = ?`,
  [reservationId]
);

const isExpired = Number(
  (expiryRows as any[])[0].is_expired
);

if (isExpired === 1) {
  throw new AppError(
    "Reservation has expired",
    409,
    "RESERVATION_EXPIRED"
  );
}

      // Lock inventory
      const [inventoryRows] = await connection.execute(
        `SELECT id, reserved_quantity
         FROM inventory_items
         WHERE id = ?
         FOR UPDATE`,
        [reservation.inventory_item_id]
      );

      const inventory = (inventoryRows as InventoryRow[])[0];

      if (!inventory) {
        throw new AppError(
          "Inventory item not found",
          404,
          "INVENTORY_NOT_FOUND"
        );
      }

      // Remove confirmed quantity from reserved stock
      await connection.execute(
        `UPDATE inventory_items
         SET reserved_quantity = reserved_quantity - ?
         WHERE id = ?`,
        [reservation.quantity, reservation.inventory_item_id]
      );

      // Update reservation status
      await connection.execute(
        `UPDATE reservations
         SET status = 'CONFIRMED'
         WHERE id = ?`,
        [reservationId]
      );

      return {
        reservationId,
        status: "CONFIRMED",
        message: "Reservation confirmed successfully",
        alreadyConfirmed: false,
      };
    });
  }
}

export const reservationService = new ReservationService();