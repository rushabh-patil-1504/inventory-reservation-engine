CREATE DATABASE IF NOT EXISTS inventory_reservation_engine;

USE inventory_reservation_engine;

-- ==========================================
-- TABLE 1: INVENTORY ITEMS
-- ==========================================

CREATE TABLE IF NOT EXISTS inventory_items (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    sku VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,

    unit VARCHAR(30) NOT NULL,

    available_quantity DECIMAL(15,3) NOT NULL DEFAULT 0,
    reserved_quantity DECIMAL(15,3) NOT NULL DEFAULT 0,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT chk_available_quantity
        CHECK (available_quantity >= 0),

    CONSTRAINT chk_reserved_quantity
        CHECK (reserved_quantity >= 0)
) ENGINE=InnoDB;


-- ==========================================
-- TABLE 2: RESERVATIONS
-- ==========================================

CREATE TABLE IF NOT EXISTS reservations (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    order_id VARCHAR(100) NOT NULL,

    inventory_item_id BIGINT UNSIGNED NOT NULL,

    quantity DECIMAL(15,3) NOT NULL,

    status ENUM(
        'ACTIVE',
        'RELEASED',
        'EXPIRED',
        'CONFIRMED'
    ) NOT NULL DEFAULT 'ACTIVE',

    expires_at DATETIME NOT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_reservation_inventory
        FOREIGN KEY (inventory_item_id)
        REFERENCES inventory_items(id),

    CONSTRAINT chk_reservation_quantity
        CHECK (quantity > 0),

    INDEX idx_reservation_status_expiry (status, expires_at),
    INDEX idx_reservation_order (order_id),
    INDEX idx_reservation_inventory (inventory_item_id)
) ENGINE=InnoDB;


-- ==========================================
-- TABLE 3: IDEMPOTENCY KEYS
-- ==========================================

CREATE TABLE IF NOT EXISTS idempotency_keys (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,

    idempotency_key VARCHAR(255) NOT NULL UNIQUE,

    request_hash CHAR(64) NOT NULL,

    response_status INT NULL,

    response_body JSON NULL,

    state ENUM(
        'PROCESSING',
        'COMPLETED'
    ) NOT NULL DEFAULT 'PROCESSING',

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP,

    INDEX idx_idempotency_created_at (created_at)
) ENGINE=InnoDB;