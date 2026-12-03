import {
  describe,
  it,
  expect,
  beforeEach,
  afterAll,
} from "vitest";

import request from "supertest";

import { app } from "../src/app.js";
import { pool } from "../src/database/connection.js";

describe("Reservation Concurrency Tests", () => {
  beforeEach(async () => {
    await pool.execute("DELETE FROM reservations");
    await pool.execute("DELETE FROM idempotency_keys");

    await pool.execute(
      `UPDATE inventory_items
       SET available_quantity = 1000,
           reserved_quantity = 0
       WHERE sku = 'TEST-YARN-001'`
    );
  });

  afterAll(async () => {
    await pool.end();
  });

  it("should prevent overselling during simultaneous requests", async () => {
    const requests = [
      request(app)
        .post("/api/reservations")
        .set("Idempotency-Key", "concurrent-test-001")
        .send({
          orderId: "CONCURRENT-ORDER-001",
          inventoryItemId: 1,
          quantity: 800,
          expirationMinutes: 15,
        }),

      request(app)
        .post("/api/reservations")
        .set("Idempotency-Key", "concurrent-test-002")
        .send({
          orderId: "CONCURRENT-ORDER-002",
          inventoryItemId: 1,
          quantity: 500,
          expirationMinutes: 15,
        }),
    ];

    const responses = await Promise.all(requests);

    // Only one reservation should succeed
    const successfulRequests = responses.filter(
      (response) => response.status === 201
    );

    const failedRequests = responses.filter(
      (response) => response.status === 409
    );

    expect(successfulRequests.length).toBe(1);
    expect(failedRequests.length).toBe(1);

    // Verify database inventory
    const [rows] = await pool.execute(
      `SELECT available_quantity, reserved_quantity
       FROM inventory_items
       WHERE sku = 'TEST-YARN-001'`
    );

    const inventory = (rows as any[])[0];

    const available = Number(inventory.available_quantity);
    const reserved = Number(inventory.reserved_quantity);

    expect(available).toBe(200);
    expect(reserved).toBe(800);

    // Stock must never exceed initial quantity
    expect(available + reserved).toBe(1000);
  });
});