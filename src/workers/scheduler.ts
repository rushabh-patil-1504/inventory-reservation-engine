import cron from "node-cron";
import { expirationWorker } from "./expiration.worker.js";

export function startExpirationScheduler(): void {
  console.log("Starting reservation expiration scheduler...");

  cron.schedule("* * * * *", async () => {
    console.log("Checking expired reservations...");

    await expirationWorker.processExpiredReservations();
  });

  console.log("Expiration scheduler started successfully.");
}