import { createHash } from "node:crypto";

export function createRequestHash(data: unknown): string {
  const normalizedData = JSON.stringify(data);

  return createHash("sha256")
    .update(normalizedData)
    .digest("hex");
}