// Event repository for outbox pattern

import type { Database } from "better-sqlite3";
import type { TaskEvent } from "../../domain/events/task_events.js";
import type { EventRepository } from "../../application/ports/repositories.js";
import { getDatabase } from "../database/database.js";

interface EventRow {
  id: string;
  task_id: string;
  event_type: string;
  payload: string;
  created_at: string;
}

function rowToEvent(row: EventRow): TaskEvent {
  return {
    id: row.id,
    taskId: row.task_id,
    eventType: row.event_type as TaskEvent["eventType"],
    payload: JSON.parse(row.payload) as Record<string, unknown>,
    createdAt: row.created_at,
  };
}

export function createEventRepository(db?: Database): EventRepository {
  const getDb = () => db ?? getDatabase();

  return {
    create(event: TaskEvent): TaskEvent {
      const stmt = getDb().prepare(`
        INSERT INTO task_events (id, task_id, event_type, payload, created_at)
        VALUES (?, ?, ?, ?, ?)
      `);

      stmt.run(
        event.id,
        event.taskId,
        event.eventType,
        JSON.stringify(event.payload),
        event.createdAt,
      );

      return event;
    },

    findByTaskId(taskId: string, limit: number): TaskEvent[] {
      const stmt = getDb().prepare(`
        SELECT * FROM task_events 
        WHERE task_id = ?
        ORDER BY created_at DESC
        LIMIT ?
      `);

      const rows = stmt.all(taskId, limit) as EventRow[];
      return rows.map(rowToEvent);
    },

    findRecent(limit: number): TaskEvent[] {
      const stmt = getDb().prepare(`
        SELECT * FROM task_events 
        ORDER BY created_at DESC
        LIMIT ?
      `);

      const rows = stmt.all(limit) as EventRow[];
      return rows.map(rowToEvent);
    },
  };
}
