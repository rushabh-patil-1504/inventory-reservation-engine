# Inventory Reservation Engine

A secure and reliable inventory reservation system designed for manufacturing businesses.

This project is developed using Node.js, TypeScript, Express.js, and MySQL. It helps manufacturing companies reserve inventory against customer orders while preventing overselling during simultaneous requests.

## 1. Project Overview

The Inventory Reservation Engine manages stock reservations for a manufacturing unit.

When an order is received, the system temporarily reserves the required inventory. The reservation can then be confirmed or released.

If a reservation expires before confirmation, the system automatically restores the reserved stock.

## 2. Problem Statement

Manufacturing businesses may receive multiple orders for the same inventory at the same time.

Without proper inventory management, two or more orders may reserve the same stock. This can cause overselling and incorrect inventory records.

This project solves that problem using database transactions, row-level locking, and automated reservation expiration.

## 3. Key Features

- Inventory reservation against customer orders.
- Prevention of overselling during concurrent requests.
- MySQL transactions for safe stock updates.
- Row-level locking using `SELECT ... FOR UPDATE`.
- Reservation confirmation.
- Reservation release.
- Automatic expiration of reservations.
- Idempotency key support to prevent duplicate reservations.
- Request validation using Zod.
- Centralized error handling.
- API rate limiting.
- Security headers using Helmet.
- Environment variable validation.

## 4. Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | Backend runtime |
| TypeScript | Programming language |
| Express.js | REST API framework |
| MySQL | Database |
| mysql2 | MySQL connection |
| Zod | Request validation |
| Vitest | Automated testing |
| Supertest | API testing |
| Helmet | HTTP security headers |
| express-rate-limit | API rate limiting |
| node-cron | Scheduled tasks |

## 5. System Architecture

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
Reservation Routes
       |
       v
Controllers
       |
       v
Reservation Service
       |
       v
Repositories
       |
       v
MySQL Database
```

The expiration worker checks expired reservations and restores their inventory.

## 6. Reservation Lifecycle

```text
       Create Reservation
               |
               v
             ACTIVE
            /      \
           /        \
          v          v
      CONFIRMED   RELEASED
           
       ACTIVE
          |
          | Expiration time reached
          v
       EXPIRED
          |
          v
   Inventory Restored
```

## 7. Database Design

The project uses three main database tables.

### inventory_items

Stores inventory information.

Important fields:

- id
- item_name
- sku
- available_quantity
- reserved_quantity

### reservations

Stores reservation information.

Important fields:

- id
- order_id
- inventory_item_id
- quantity
- status
- expires_at

### idempotency_keys

Stores idempotency information to prevent duplicate reservation processing.

The database schema is available in:

`database/migrations/001_initial_schema.sql`

## 8. API Documentation

Base URL:

`http://localhost:3000`

### Health Check

**GET** `/health`

Checks whether the application is running.

### Create Reservation

**POST** `/api/reservations`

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

### Confirm Reservation

**POST** `/api/reservations/:id/confirm`

Confirms an active reservation.

### Release Reservation

**POST** `/api/reservations/:id/release`

Releases an active reservation and restores the inventory.

## 9. Idempotency

The application uses idempotency keys to prevent duplicate reservation processing.

If the same request is submitted again with the same idempotency key and request data, the application returns the original response.

This prevents inventory from being deducted multiple times for the same request.

If the same key is reused with different request data, the application returns a conflict error.

## 10. Installation and Setup

### Prerequisites

Install the following:

- Node.js
- npm
- MySQL
- Git

### Clone the Repository

```bash
git clone https://github.com/rushabh-patil-1504/inventory-reservation-engine.git
```

Move into the project folder:

```bash
cd inventory-reservation-engine
```

### Install Dependencies

```bash
npm install
```

### Configure Environment Variables

Create a `.env` file in the project root.

Example:

```env
PORT=3000

DB_HOST=localhost
DB_PORT=3306
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_NAME=inventory_reservation_engine
```

Use your own MySQL credentials.

Do not upload `.env` or `.env.test` to GitHub.

### Create the Database

Create the application database in MySQL:

```sql
CREATE DATABASE inventory_reservation_engine;
```

Run the migration:

```sql
SOURCE database/migrations/001_initial_schema.sql;
```

Configure the database user with the required permissions.

## 11. Running the Application

Start the development server:

```bash
npm run dev
```

The application runs at:

`http://localhost:3000`

Check the health endpoint:

`http://localhost:3000/health`

## 12. Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Compile TypeScript |
| `npm start` | Start application |
| `npm test` | Run automated tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run db:test` | Test database connection |

## 13. Automated Testing

The project uses Vitest and Supertest.

Test coverage includes:

- Successful reservation creation.
- Insufficient inventory handling.
- Duplicate request handling.
- Idempotency key conflicts.
- Reservation confirmation.
- Reservation release.
- Invalid reservation IDs.
- Request validation.
- Reservation expiration.
- Inventory restoration.
- Concurrent reservation requests.

Run tests:

```bash
npm test
```

## 14. Security Features

The application includes:

- Helmet security headers.
- API rate limiting.
- Request body size restriction.
- Zod input validation.
- Centralized error handling.
- Environment configuration validation.
- Database transactions.
- Row-level locking.
- Restricted database permissions.

For production deployment, configure HTTPS and secure database credentials.

## 15. Project Structure

```text
inventory-reservation-engine/
│
├── database/
│   └── migrations/
│       └── 001_initial_schema.sql
│
├── src/
│   ├── config/
│   ├── controllers/
│   ├── database/
│   ├── errors/
│   ├── middleware/
│   ├── repositories/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   ├── validators/
│   ├── workers/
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
├── tsconfig.json
├── vitest.config.ts
└── README.md
```

## 16. Future Improvements

- Add user authentication and role-based access.
- Build an inventory management dashboard.
- Add detailed reservation history.
- Add monitoring and structured logging.
- Improve deployment and production monitoring.

## 17. Author

**Rushabh Patil**

GitHub: https://github.com/rushabh-patil-1504

---

**Project:** Inventory Reservation Engine  
**Category:** Backend Engineering / Manufacturing  
**Status:** Core implementation and automated testing completed.
