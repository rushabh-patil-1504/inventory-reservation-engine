import { describe, it, expect, beforeEach, afterAll } from "vitest";
import request from "supertest";

import { app } from "../src/app.js";
import { pool } from "../src/database/connection.js";

describe("Reservation API Tests", () => {
  beforeEach(async () => {
    // Clean previous test reservations
    await pool.execute("DELETE FROM reservations");
    await pool.execute("DELETE FROM idempotency_keys");

    // Reset test inventory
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

  // Test 1: Successful reservation
  it("should create a reservation successfully", async () => {
    const response = await request(app)
      .post("/api/reservations")
      .set("Idempotency-Key", "test-create-001")
      .send({
        orderId: "TEST-ORDER-001",
        inventoryItemId: 1,
        quantity: 100,
        expirationMinutes: 15,
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe("ACTIVE");
  });

  // Test 2: Insufficient stock
  it("should reject reservation when stock is insufficient", async () => {
    const response = await request(app)
      .post("/api/reservations")
      .set("Idempotency-Key", "test-insufficient-001")
      .send({
        orderId: "TEST-ORDER-002",
        inventoryItemId: 1,
        quantity: 2000,
        expirationMinutes: 15,
      });

    expect(response.status).toBe(409);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe("INSUFFICIENT_STOCK");
  });

  // Test 3: Duplicate request
  it("should not deduct stock twice for duplicate requests", async () => {
    const payload = {
      orderId: "TEST-ORDER-003",
      inventoryItemId: 1,
      quantity: 100,
      expirationMinutes: 15,
    };

    const firstResponse = await request(app)
      .post("/api/reservations")
      .set("Idempotency-Key", "test-duplicate-001")
      .send(payload);

    const secondResponse = await request(app)
      .post("/api/reservations")
      .set("Idempotency-Key", "test-duplicate-001")
      .send(payload);

    expect(firstResponse.status).toBe(201);
    expect(secondResponse.status).toBe(201);
    expect(secondResponse.body.replayed).toBe(true);

    const [rows] = await pool.execute(
      `SELECT available_quantity, reserved_quantity
       FROM inventory_items
       WHERE sku = 'TEST-YARN-001'`
    );

    const inventory = (rows as any[])[0];

    expect(Number(inventory.available_quantity)).toBe(900);
    expect(Number(inventory.reserved_quantity)).toBe(100);
  });

  // Test 4: Idempotency key conflict
  it("should reject the same key with a different payload", async () => {
    const firstPayload = {
      orderId: "TEST-ORDER-004",
      inventoryItemId: 1,
      quantity: 100,
      expirationMinutes: 15,
    };

    const secondPayload = {
      ...firstPayload,
      quantity: 200,
    };

    await request(app)
      .post("/api/reservations")
      .set("Idempotency-Key", "test-conflict-001")
      .send(firstPayload);

    const response = await request(app)
      .post("/api/reservations")
      .set("Idempotency-Key", "test-conflict-001")
      .send(secondPayload);

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe(
      "IDEMPOTENCY_KEY_CONFLICT"
    );
  });

  // Test 5: Release active reservation
  it("should release an active reservation and restore stock", async () => {
    const createResponse = await request(app)
      .post("/api/reservations")
      .set("Idempotency-Key", "test-release-001")
      .send({
        orderId: "TEST-ORDER-005",
        inventoryItemId: 1,
        quantity: 100,
        expirationMinutes: 15,
      });


    expect(createResponse.status).toBe(201);

const reservationId = createResponse.body.data.reservationId;

    const releaseResponse = await request(app)
      .post(`/api/reservations/${reservationId}/release`);

  

    expect(releaseResponse.status).toBe(200);

    const [rows] = await pool.execute(
      `SELECT available_quantity, reserved_quantity
       FROM inventory_items
       WHERE sku = 'TEST-YARN-001'`
    );

    const inventory = (rows as any[])[0];

    expect(Number(inventory.available_quantity)).toBe(1000);
    expect(Number(inventory.reserved_quantity)).toBe(0);
  });

  // Test 6: Confirm active reservation
  it("should confirm an active reservation", async () => {
    const createResponse = await request(app)
      .post("/api/reservations")
      .set("Idempotency-Key", "test-confirm-001")
      .send({
        orderId: "TEST-ORDER-006",
        inventoryItemId: 1,
        quantity: 100,
        expirationMinutes: 15,
      });

    console.log(
      "FULL CREATE RESPONSE:",
      JSON.stringify(createResponse.body, null, 2)
    );

    expect(createResponse.status).toBe(201);

    const reservationId = createResponse.body.data.reservationId;

    const confirmResponse = await request(app)
      .post(`/api/reservations/${reservationId}/confirm`);

   

    expect(confirmResponse.status).toBe(200);

    const [rows] = await pool.execute(
      `SELECT available_quantity, reserved_quantity
       FROM inventory_items
       WHERE sku = 'TEST-YARN-001'`
    );

    const inventory = (rows as any[])[0];

    expect(Number(inventory.available_quantity)).toBe(900);
    expect(Number(inventory.reserved_quantity)).toBe(0);
  });

  // Test 7: Release already released reservation
  it("should handle releasing an already released reservation", async () => {
    const createResponse = await request(app)
      .post("/api/reservations")
      .set("Idempotency-Key", "test-release-002")
      .send({
        orderId: "TEST-ORDER-007",
        inventoryItemId: 1,
        quantity: 100,
        expirationMinutes: 15,
      });

    console.log(
      "FULL CREATE RESPONSE:",
      JSON.stringify(createResponse.body, null, 2)
    );
    console.log("CREATE RESPONSE:", createResponse.body);

    const reservationId = createResponse.body.data.reservationId;

    await request(app)
      .post(`/api/reservations/${reservationId}/release`);

    const secondRelease = await request(app)
      .post(`/api/reservations/${reservationId}/release`);

    expect(secondRelease.status).toBe(200);

    const [rows] = await pool.execute(
      `SELECT available_quantity, reserved_quantity
       FROM inventory_items
       WHERE sku = 'TEST-YARN-001'`
    );

    const inventory = (rows as any[])[0];

    // Stock must not be restored twice.
    expect(Number(inventory.available_quantity)).toBe(1000);
    expect(Number(inventory.reserved_quantity)).toBe(0);
  });

  // Test 8: Confirm already confirmed reservation
  it("should handle confirming an already confirmed reservation", async () => {
    const createResponse = await request(app)
      .post("/api/reservations")
      .set("Idempotency-Key", "test-confirm-002")
      .send({
        orderId: "TEST-ORDER-008",
        inventoryItemId: 1,
        quantity: 100,
        expirationMinutes: 15,
      });

    console.log(
      "FULL CREATE RESPONSE:",
      JSON.stringify(createResponse.body, null, 2)
    );

  const reservationId = createResponse.body.data.reservationId;

    const firstConfirm = await request(app)
      .post(`/api/reservations/${reservationId}/confirm`);

    const secondConfirm = await request(app)
      .post(`/api/reservations/${reservationId}/confirm`);

    expect(firstConfirm.status).toBe(200);
    expect(secondConfirm.status).toBe(200);

    const [rows] = await pool.execute(
      `SELECT available_quantity, reserved_quantity
       FROM inventory_items
       WHERE sku = 'TEST-YARN-001'`
    );

    const inventory = (rows as any[])[0];

    // Stock must not be deducted twice.
    expect(Number(inventory.available_quantity)).toBe(900);
    expect(Number(inventory.reserved_quantity)).toBe(0);
  });
});