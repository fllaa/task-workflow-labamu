// Task repository implementation with optimistic locking

import type { Database } from "better-sqlite3";
import type { Task } from "../../domain/entities/task.js";
import type {
  TaskRepository,
  TaskFilters,
  PaginationOptions,
  PaginatedResult,
} from "../../application/ports/repositories.js";
import { getDatabase } from "../database/database.js";

interface TaskRow {
  id: string;
  tenant_id: string;
  workspace_id: string;
  title: string;
  priority: string;
  state: string;
  assignee_id: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

function rowToTask(row: TaskRow): Task {
  return {
    id: row.id,
    tenantId: row.tenant_id,
    workspaceId: row.workspace_id,
    title: row.title,
    priority: row.priority as Task["priority"],
    state: row.state as Task["state"],
    assigneeId: row.assignee_id,
    version: row.version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createTaskRepository(db?: Database): TaskRepository {
  const getDb = () => db ?? getDatabase();

  return {
    findById(
      tenantId: string,
      workspaceId: string,
      taskId: string,
    ): Task | null {
      const stmt = getDb().prepare(`
        SELECT * FROM tasks 
        WHERE id = ? AND tenant_id = ? AND workspace_id = ?
      `);
      const row = stmt.get(taskId, tenantId, workspaceId) as
        | TaskRow
        | undefined;
      return row ? rowToTask(row) : null;
    },

    findByWorkspace(
      tenantId: string,
      workspaceId: string,
      filters: TaskFilters,
      pagination: PaginationOptions,
    ): PaginatedResult<Task> {
      const conditions = ["tenant_id = ?", "workspace_id = ?"];
      const params: (string | number)[] = [tenantId, workspaceId];

      if (filters.state) {
        conditions.push("state = ?");
        params.push(filters.state);
      }

      if (filters.assigneeId) {
        conditions.push("assignee_id = ?");
        params.push(filters.assigneeId);
      }

      // Cursor-based pagination (cursor is base64 encoded "id")
      if (pagination.cursor) {
        const cursorId = Buffer.from(pagination.cursor, "base64").toString(
          "utf-8",
        );
        conditions.push("id > ?");
        params.push(cursorId);
      }

      const limit = Math.min(pagination.limit, 100) + 1; // fetch one extra to check for next page
      params.push(limit);

      const query = `
        SELECT * FROM tasks 
        WHERE ${conditions.join(" AND ")}
        ORDER BY id ASC
        LIMIT ?
      `;

      const stmt = getDb().prepare(query);
      const rows = stmt.all(...params) as TaskRow[];

      const hasMore = rows.length > pagination.limit;
      const items = rows.slice(0, pagination.limit).map(rowToTask);

      return {
        items,
        nextCursor:
          hasMore && items.length > 0
            ? Buffer.from(items.at(-1)!.id).toString("base64")
            : undefined,
      };
    },

    create(task: Task): Task {
      const stmt = getDb().prepare(`
        INSERT INTO tasks (id, tenant_id, workspace_id, title, priority, state, assignee_id, version, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      stmt.run(
        task.id,
        task.tenantId,
        task.workspaceId,
        task.title,
        task.priority,
        task.state,
        task.assigneeId,
        task.version,
        task.createdAt,
        task.updatedAt,
      );

      return task;
    },

    update(task: Task, expectedVersion: number): Task | null {
      // Optimistic locking: only update if version matches
      const stmt = getDb().prepare(`
        UPDATE tasks 
        SET title = ?, priority = ?, state = ?, assignee_id = ?, 
            version = version + 1, updated_at = ?
        WHERE id = ? AND tenant_id = ? AND workspace_id = ? AND version = ?
      `);

      const result = stmt.run(
        task.title,
        task.priority,
        task.state,
        task.assigneeId,
        task.updatedAt,
        task.id,
        task.tenantId,
        task.workspaceId,
        expectedVersion,
      );

      if (result.changes === 0) {
        return null; // Version mismatch or task not found
      }

      return { ...task, version: expectedVersion + 1 };
    },
  };
}
