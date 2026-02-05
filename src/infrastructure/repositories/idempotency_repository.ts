// Idempotency repository for handling duplicate requests

import type { Database } from "better-sqlite3";
import type { IdempotencyRepository } from "../../application/ports/repositories.js";
import { getDatabase } from "../database/database.js";

export function createIdempotencyRepository(
  db?: Database,
): IdempotencyRepository {
  const getDb = () => db ?? getDatabase();

  return {
    find(key: string, tenantId: string, workspaceId: string): string | null {
      const stmt = getDb().prepare(`
        SELECT response FROM idempotency_keys 
        WHERE key = ? AND tenant_id = ? AND workspace_id = ?
      `);

      const row = stmt.get(key, tenantId, workspaceId) as
        | { response: string }
        | undefined;
      return row?.response ?? null;
    },

    create(
      key: string,
      tenantId: string,
      workspaceId: string,
      response: string,
    ): void {
      const stmt = getDb().prepare(`
        INSERT INTO idempotency_keys (key, tenant_id, workspace_id, response, created_at)
        VALUES (?, ?, ?, ?, ?)
      `);

      stmt.run(key, tenantId, workspaceId, response, new Date().toISOString());
    },
  };
}
