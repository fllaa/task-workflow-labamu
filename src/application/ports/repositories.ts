// Repository interfaces (ports) for dependency inversion

import type { Task, TaskState } from "../../domain/entities/task.js";
import type { TaskEvent } from "../../domain/events/task_events.js";

export interface TaskRepository {
  findById(tenantId: string, workspaceId: string, taskId: string): Task | null;
  findByWorkspace(
    tenantId: string,
    workspaceId: string,
    filters: TaskFilters,
    pagination: PaginationOptions,
  ): PaginatedResult<Task>;
  create(task: Task): Task;
  update(task: Task, expectedVersion: number): Task | null; // null if version mismatch
}

export interface TaskFilters {
  state?: TaskState | undefined;
  assigneeId?: string | undefined;
}

export interface PaginationOptions {
  limit: number;
  cursor?: string | undefined;
}

export interface PaginatedResult<T> {
  items: T[];
  nextCursor?: string | undefined;
}

export interface EventRepository {
  create(event: TaskEvent): TaskEvent;
  findByTaskId(taskId: string, limit: number): TaskEvent[];
  findRecent(limit: number): TaskEvent[];
}

export interface IdempotencyRepository {
  find(key: string, tenantId: string, workspaceId: string): string | null; // returns cached response JSON
  create(
    key: string,
    tenantId: string,
    workspaceId: string,
    response: string,
  ): void;
}
