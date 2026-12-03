# Inventory Reservation Engine

A secure and reliable inventory reservation system designed for manufacturing businesses.

This project is developed using Node.js, TypeScript, Express.js, and MySQL. It helps manufacturing companies reserve inventory against customer orders while preventing overselling during simultaneous requests.

---

## 1. Project Overview

The Inventory Reservation Engine is a backend system that manages inventory reservations for a manufacturing unit.

When a customer order is received, the system reserves the required inventory temporarily.

The reservation can then be:

- Confirmed when the order is accepted.
- Released when the order is cancelled.
- Automatically expired when the reservation time ends.

The system maintains accurate inventory quantities using database transactions, row-level locking, and idempotency.

## 2. Problem Statement

Manufacturing businesses may receive multiple orders for the same inventory at the same time.

Without proper inventory management, multiple orders may reserve the same stock. This can cause:

- Inventory overselling.
- Incorrect stock quantities.
- Duplicate reservations.
- Inconsistent database records.
- Order processing problems.

This project solves these problems using MySQL transactions, row-level locking, request validation, and automated reservation expiration.

## 3. Project Objectives

- Prevent inventory overselling.
- Manage inventory reservations safely.
- Support reservation confirmation and release.
- Automatically expire reservations.
- Prevent duplicate reservation processing.
- Maintain accurate inventory records.
- Provide secure REST APIs.
- Support concurrent reservation requests.

## 4. Key Features

- Inventory reservation against customer orders.
- Prevention of overselling during concurrent requests.
- MySQL transactions for safe stock updates.
- Row-level locking using `SELECT ... FOR UPDATE`.
- Reservation confirmation.
- Reservation release.
- Automatic reservation expiration.
- Idempotency key support.
- Request validation using Zod.
- Centralized error handling.
- API rate limiting.
- Security headers using Helmet.
- Environment variable validation.
- Automated testing using Vitest and Supertest.

## 5. Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | Backend runtime |
| TypeScript | Programming language |
| Express.js | REST API framework |
| MySQL | Relational database |
| mysql2 | MySQL connection |
| Zod | Request validation |
| Vitest | Automated testing |
| Supertest | API testing |
| Helmet | HTTP security headers |
| express-rate-limit | API rate limiting |
| node-cron | Scheduled tasks |

## 6. System Architecture

The application follows a modular backend architecture.

```text
             Client / Postman
                    |
                    v
             Express Application
                    |
                    v
             Security Middleware
                    |
                    v
             Request Validation
                    |
                    v
              API Routes
                    |
                    v
               Controllers
                    |
                    v
              Services Layer
                    |
                    v
             Repository Layer
                    |
                    v
              MySQL Database
```

The expiration worker checks expired reservations and restores inventory quantities.

## 7. Reservation Lifecycle

A reservation follows this lifecycle:

```text
              Create Reservation
                      |
                      v
                    ACTIVE
                   /      \
                  /        \
                 v          v
            CONFIRMED    RELEASED

                    ACTIVE
                      |
                      | Expiration time reached
                      v
                   EXPIRED
                      |
                      v
              Inventory Restored
```

### Reservation Status

| Status | Description |
|---|---|
| ACTIVE | Inventory is reserved temporarily |
| CONFIRMED | Reservation is confirmed |
| RELEASED | Reservation is released |
| EXPIRED | Reservation has expired |

## 8. Database Design

The project uses MySQL with three main database tables.

### 8.1 inventory_items

Stores inventory information.

Important fields:

- `id`
- `item_name`
- `sku`
- `available_quantity`
- `reserved_quantity`

### 8.2 reservations

Stores reservation information.

Important fields:

- `id`
- `order_id`
- `inventory_item_id`
- `quantity`
- `status`
- `expires_at`

### 8.3 idempotency_keys

Stores idempotency information to prevent duplicate reservation processing.

The database schema is available at:

`database/migrations/001_initial_schema.sql`

## 9. Idempotency

The application uses idempotency keys to prevent duplicate reservation processing.

When the same request is submitted multiple times with the same idempotency key and request data, the application returns the original response.

This prevents inventory from being deducted multiple times for the same request.

If the same idempotency key is reused with different request data, the application returns a conflict error.

Example:

First request:

```text
Idempotency-Key: order-1001
```

Response:

```json
{
  "success": true,
  "replayed": false
}
```

Second identical request:

```text
Idempotency-Key: order-1001
```

Response:

```json
{
  "success": true,
  "replayed": true
}
```

## 10. Installation and Setup

### 10.1 Prerequisites

Install the following software:

- Node.js
- npm
- MySQL Server
- Git

### 10.2 Clone the Repository

```bash
git clone https://github.com/rushabh-patil-1504/inventory-reservation-engine.git
```

Move into the project directory:

```bash
cd inventory-reservation-engine
```

### 10.3 Install Dependencies

```bash
npm install
```

### 10.4 Configure Environment Variables

Create a `.env` file in the project root directory.

Add the following configuration:

```env
PORT=3000

DB_HOST=localhost
DB_PORT=3306
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_NAME=inventory_reservation_engine
```

Replace the database username and password with your own MySQL credentials.

### 10.5 Create the Application Database

Open MySQL and execute:

```sql
CREATE DATABASE inventory_reservation_engine;
```

### 10.6 Run the Application Database Migration

Run the following command from the project root:

```bash
mysql -u your_database_user -p inventory_reservation_engine < database/migrations/001_initial_schema.sql
```

Enter your MySQL password when prompted.

This creates the required database tables.

### 10.7 Configure the Test Database

The project uses a separate MySQL database for automated testing.

This keeps test data separate from application data.

Create the test database:

```sql
CREATE DATABASE inventory_reservation_test;
```

Create a `.env.test` file in the project root directory.

Add:

```env
PORT=3001

DB_HOST=localhost
DB_PORT=3306
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_NAME=inventory_reservation_test
```

Replace the username and password with your own MySQL credentials.

### 10.8 Run the Test Database Migration

Run:

```bash
mysql -u your_database_user -p inventory_reservation_test < database/migrations/001_initial_schema.sql
```

Enter your MySQL password when prompted.

This creates the required tables in the test database.

### 10.9 Important Environment Security

Never upload these files to GitHub:

- `.env`
- `.env.test`

Both files contain private database configuration.

The `.gitignore` file excludes these files from Git tracking.

Use `.env.example` as a reference when configuring the application.

## 11. Running the Application

Start the development server:

```bash
npm run dev
```

The application runs at:

```text
http://localhost:3000
```

Check the health endpoint:

```text
http://localhost:3000/health
```

Expected response:

```json
{
  "success": true,
  "message": "Inventory Reservation Engine is running"
}
```

## 12. Available Scripts

| Command | Description |
|---|---|
| `npm install` | Install project dependencies |
| `npm run dev` | Start development server |
| `npm run build` | Compile TypeScript |
| `npm start` | Start the application |
| `npm test` | Run automated tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run db:test` | Test database connection |

## 13. API Documentation

Base URL:

```text
http://localhost:3000
```

### 13.1 Health Check

**Method:** GET

**Endpoint:**

```text
/health
```

Checks whether the application is running.

### 13.2 Create Reservation

**Method:** POST

**Endpoint:**

```text
/api/reservations
```

Headers:

```text
Content-Type: application/json
Idempotency-Key: unique-request-key
```

Request body:

```json
{
  "orderId": "ORDER-1001",
  "inventoryItemId": 1,
  "quantity": 50,
  "expirationMinutes": 15
}
```

Description:

Creates a new inventory reservation.

### 13.3 Confirm Reservation

**Method:** POST

**Endpoint:**

```text
/api/reservations/:id/confirm
```

Description:

Confirms an active reservation.

Example:

```text
/api/reservations/8/confirm
```

### 13.4 Release Reservation

**Method:** POST

**Endpoint:**

```text
/api/reservations/:id/release
```

Description:

Releases an active reservation and restores the inventory quantity.

Example:

```text
/api/reservations/9/release
```

## 14. Automated Testing

The project uses Vitest and Supertest for automated testing.

The test suite covers:

- Successful reservation creation.
- Insufficient inventory handling.
- Duplicate request handling.
- Idempotency key conflicts.
- Reservation confirmation.
- Reservation release.
- Repeated release handling.
- Repeated confirmation handling.
- Invalid reservation IDs.
- Missing idempotency keys.
- Invalid request bodies.
- Invalid quantities.
- Expired reservation confirmation.
- Automatic reservation expiration.
- Inventory restoration after expiration.
- Prevention of inventory overselling during concurrent requests.

Run the tests:

```bash
npm test
```

Build the project:

```bash
npm run build
```

The project has successfully passed 16 automated tests during development.

## 15. Security Features

The application includes the following security protections:

| Security Feature | Purpose |
|---|---|
| Helmet | Adds HTTP security headers |
| Rate Limiting | Limits excessive API requests |
| Zod Validation | Validates incoming request data |
| Error Middleware | Handles application errors safely |
| Environment Validation | Validates configuration variables |
| Request Size Limit | Restricts JSON request body size |
| Database Transactions | Protects database consistency |
| Row-Level Locking | Helps prevent overselling |
| Restricted DB User | Limits database permissions |

For production deployment, configure HTTPS and secure database credentials.

## 16. Project Structure

```text
inventory-reservation-engine/
│
├── database/
│   └── migrations/
│       └── 001_initial_schema.sql
│
├── src/
│   ├── config/
│   │   └── env.ts
│   │
│   ├── controllers/
│   │   └── reservation.controller.ts
│   │
│   ├── database/
│   │   ├── connection.ts
│   │   ├── transaction.ts
│   │   └── testConnection.ts
│   │
│   ├── errors/
│   │   └── AppError.ts
│   │
│   ├── middleware/
│   │   ├── error.middleware.ts
│   │   ├── rate-limit.middleware.ts
│   │   ├── validate.middleware.ts
│   │   └── validate-reservation-id.middleware.ts
│   │
│   ├── repositories/
│   │   └── inventory.repository.ts
│   │
│   ├── routes/
│   │   └── reservation.routes.ts
│   │
│   ├── services/
│   │   ├── reservation.service.ts
│   │   └── idempotency.service.ts
│   │
│   ├── utils/
│   │   └── hash.ts
│   │
│   ├── validators/
│   │   ├── reservation.schema.ts
│   │   └── reservation-id.schema.ts
│   │
│   ├── workers/
│   │   ├── expiration.worker.ts
│   │   └── scheduler.ts
│   │
│   ├── app.ts
│   └── server.ts
│
├── tests/
│   ├── setup.ts
│   ├── reservation.test.ts
│   ├── concurrency.test.ts
│   └── expiration.test.ts
│
├── .env.example
├── .gitignore
├── DESIGN.md
├── package.json
├── package-lock.json
├── tsconfig.json
├── vitest.config.ts
└── README.md
```

## 17. Future Improvements

Possible future improvements include:

- Inventory management dashboard.
- User authentication and role-based access.
- Detailed reservation history.
- Inventory reporting.
- Structured application logging.
- Monitoring and alerting.
- Production deployment with HTTPS.
- Improved decimal precision handling.

## 18. Author

**Rushabh Patil**

GitHub:

https://github.com/rushabh-patil-1504

Project Repository:

https://github.com/rushabh-patil-1504/inventory-reservation-engine

---

**Project Name:** Inventory Reservation Engine

**Category:** Backend Engineering / Manufacturing

**Technology:** Node.js, TypeScript, Express.js, MySQL

**Project Status:** Core implementation and automated testing completed.
