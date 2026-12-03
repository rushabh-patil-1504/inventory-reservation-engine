import { pool } from "../database/connection.js";
import { createRequestHash } from "../utils/hash.js";
import { AppError } from "../errors/AppError.js";

export interface IdempotencyResult {
  isReplay: boolean;
  responseStatus?: number;
  responseBody?: unknown;
}

export class IdempotencyService {
  async checkKey(
    key: string,
    requestData: unknown
  ): Promise<IdempotencyResult> {
    if (!key || key.trim() === "") {
      throw new AppError(
        "Idempotency-Key header is required",
        400,
        "IDEMPOTENCY_KEY_REQUIRED"
      );
    }

    const requestHash = createRequestHash(requestData);

    const [rows] = await pool.execute(
      `SELECT request_hash, response_status, response_body, state
       FROM idempotency_keys
       WHERE idempotency_key = ?`,
      [key]
    );

    const records = rows as any[];

    if (records.length === 0) {
      return {
        isReplay: false,
      };
    }

    const record = records[0];

    if (record.request_hash !== requestHash) {
      throw new AppError(
        "Idempotency key was already used with a different request",
        409,
        "IDEMPOTENCY_KEY_CONFLICT"
      );
    }

    if (record.state === "PROCESSING") {
      throw new AppError(
        "Request is currently being processed",
        409,
        "REQUEST_PROCESSING"
      );
    }

    return {
      isReplay: true,
      responseStatus: record.response_status,
      responseBody:
        typeof record.response_body === "string"
          ? JSON.parse(record.response_body)
          : record.response_body,
    };
  }
}

export const idempotencyService = new IdempotencyService();