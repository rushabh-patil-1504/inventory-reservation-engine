import { pool } from "../database/connection.js";

export interface InventoryItem {
  id: number;
  sku: string;
  name: string;
  category: string;
  unit: string;
  available_quantity: string;
  reserved_quantity: string;
}

export class InventoryRepository {
  async findAll(): Promise<InventoryItem[]> {
    const [rows] = await pool.query(
      `SELECT 
        id,
        sku,
        name,
        category,
        unit,
        available_quantity,
        reserved_quantity
      FROM inventory_items
      ORDER BY id ASC`
    );

    return rows as InventoryItem[];
  }

  async findById(id: number): Promise<InventoryItem | null> {
    const [rows] = await pool.query(
      `SELECT 
        id,
        sku,
        name,
        category,
        unit,
        available_quantity,
        reserved_quantity
      FROM inventory_items
      WHERE id = ?`,
      [id]
    );

    const items = rows as InventoryItem[];

    return items.length > 0 ? items[0] : null;
  }

  async findBySku(sku: string): Promise<InventoryItem | null> {
    const [rows] = await pool.query(
      `SELECT 
        id,
        sku,
        name,
        category,
        unit,
        available_quantity,
        reserved_quantity
      FROM inventory_items
      WHERE sku = ?`,
      [sku]
    );

    const items = rows as InventoryItem[];

    return items.length > 0 ? items[0] : null;
  }
}

export const inventoryRepository = new InventoryRepository();