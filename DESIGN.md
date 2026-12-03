# Inventory Reservation Engine

## 1. Purpose

This system manages inventory for a textile manufacturing unit.

Inventory includes:
- Yarn and yarn cones
- Greige fabric
- Dyed fabric
- Dyes and chemicals
- Packaging materials

The system reserves stock against orders and prevents overselling.

## 2. Entities

### Inventory Item
Stores SKU, item name, unit, available stock, and reserved stock.

### Order
Represents a customer or production order.

### Reservation
Connects an order with inventory and reserved quantity.

Reservation statuses:
- ACTIVE
- RELEASED
- EXPIRED
- CONFIRMED

### Idempotency Record
Stores operation keys and responses to prevent duplicate operations.

## 3. Stock Management

When reserving stock:

- Available quantity decreases.
- Reserved quantity increases.

When releasing or expiring stock:

- Available quantity increases.
- Reserved quantity decreases.

When confirming stock:

- Reserved quantity decreases.
- The stock is considered consumed or committed.

## 4. Concurrency Strategy

MySQL transactions and SELECT FOR UPDATE row-level locking are used.

The inventory row is locked during reservation.

The quantity is checked and updated inside the same transaction.

This prevents concurrent requests from reserving the same stock.

## 5. Idempotency

Write operations require an idempotency key.

The system stores the operation key, request hash, and original response.

Repeated requests with the same key and payload return the original response.

Reusing the same key with a different payload is rejected.

## 6. Expiration

Reservations contain an expires_at timestamp.

A background worker scans expired ACTIVE reservations.

It locks each reservation and inventory row, marks the reservation EXPIRED, and restores stock in the same transaction.

## 7. Edge Cases

- Zero or negative quantity
- Insufficient stock
- Duplicate requests
- Idempotency key reused with different payload
- Expired reservation confirmation
- Duplicate release
- Concurrent reservation requests
- Worker running multiple times
- Invalid inventory or reservation ID
- Database failure
- Network retry after successful database commit

## 8. Invariants

- Available stock must never be negative.
- Reserved stock must never be negative.
- Stock changes and reservation changes must occur atomically.
- A reservation must never be released twice.
- An operation must not duplicate its side effects when retried.