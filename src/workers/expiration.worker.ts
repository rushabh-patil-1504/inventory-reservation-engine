import { pool } from "../database/connection.js";
import { executeTransaction } from "../database/transaction.js";

export class ExpirationWorker {
  private isRunning = false;

  async processExpiredReservations(): Promise<void> {
    if (this.isRunning) {
      return;
    }

    this.isRunning = true;

    try {
      // Find expired active reservations
      const [rows] = await pool.execute(
        `SELECT id
         FROM reservations
         WHERE status = 'ACTIVE'
         AND expires_at <= UTC_TIMESTAMP()
         ORDER BY expires_at ASC
         LIMIT 50`
      );
      console.log("Expired reservations found:", (rows as any[]).length);

      const reservations = rows as { id: number }[];

    if (reservations.length === 0) {
  console.log("No expired reservations found.");
  return;
}

      for (const reservation of reservations) {
        try {
          await this.expireReservation(reservation.id);
        } catch (error) {
          console.error(
            `Failed to expire reservation ${reservation.id}:`,
            error
          );
        }
      }

      console.log(
        `Expiration worker processed ${reservations.length} reservation(s).`
      );
    } catch (error) {
      console.error("Expiration worker failed:", error);
    } finally {
      this.isRunning = false;
    }
  }

  private async expireReservation(
    reservationId: number
  ): Promise<void> {
    await executeTransaction(async (connection) => {
      // Lock reservation
      const [reservationRows] = await connection.execute(
        `SELECT id, inventory_item_id, quantity, status
         FROM reservations
         WHERE id = ?
         FOR UPDATE`,
        [reservationId]
      );

      const reservation = (reservationRows as any[])[0];

      if (!reservation || reservation.status !== "ACTIVE") {
        return;
      }

      // Check expiration again inside transaction
      const [timeRows] = await connection.execute(
        `SELECT expires_at <= UTC_TIMESTAMP() AS is_expired
         FROM reservations
         WHERE id = ?`,
        [reservationId]
      );

      const isExpired = Number(
        (timeRows as any[])[0]?.is_expired
      );

      if (!isExpired) {
        return;
      }

      // Lock inventory
      const [inventoryRows] = await connection.execute(
        `SELECT id
         FROM inventory_items
         WHERE id = ?
         FOR UPDATE`,
        [reservation.inventory_item_id]
      );

      if ((inventoryRows as any[]).length === 0) {
        throw new Error("Inventory item not found");
      }

      // Restore available stock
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

      // Mark reservation as expired
      await connection.execute(
        `UPDATE reservations
         SET status = 'EXPIRED'
         WHERE id = ?`,
        [reservationId]
      );

      console.log(
        `Reservation ${reservationId} expired successfully.`
      );
    });
  }
}

export const expirationWorker = new ExpirationWorker();