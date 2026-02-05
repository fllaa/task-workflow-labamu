// Create Task use case with idempotency support

import { v4 as uuidv4 } from "uuid";
import {
  createTask,
  type Priority,
  type Task,
} from "../../domain/entities/task.js";
import { createTaskEvent, EventType } from "../../domain/events/task_events.js";
import type {
  TaskRepository,
  EventRepository,
  IdempotencyRepository,
} from "../ports/repositories.js";
import { runInTransaction } from "../../infrastructure/database/database.js";

export interface CreateTaskInput {
  tenantId: string;
  workspaceId: string;
  title: string;
  priority?: Priority | undefined;
  idempotencyKey?: string | undefined;
}

export interface CreateTaskResult {
  task: Task;
  fromCache: boolean;
}

export class CreateTaskError extends Error {
  constructor(
    message: string,
    public code: "VALIDATION_ERROR" | "INTERNAL_ERROR",
  ) {
    super(message);
    this.name = "CreateTaskError";
  }
}

export function createCreateTaskUseCase(
  taskRepo: TaskRepository,
  eventRepo: EventRepository,
  idempotencyRepo: IdempotencyRepository,
) {
  return function execute(input: CreateTaskInput): CreateTaskResult {
    // Validate input
    if (!input.title || input.title.trim() === "") {
      throw new CreateTaskError("Title is required", "VALIDATION_ERROR");
    }

    if (input.title.length > 120) {
      throw new CreateTaskError(
        "Title must be at most 120 characters",
        "VALIDATION_ERROR",
      );
    }

    // Check idempotency key
    if (input.idempotencyKey) {
      const cachedResponse = idempotencyRepo.find(
        input.idempotencyKey,
        input.tenantId,
        input.workspaceId,
      );

      if (cachedResponse) {
        const cached = JSON.parse(cachedResponse) as Task;
        return { task: cached, fromCache: true };
      }
    }

    // Create task in transaction
    const result = runInTransaction(() => {
      const now = new Date().toISOString();
      const taskId = uuidv4();
      const eventId = uuidv4();

      const task = createTask(
        {
          tenantId: input.tenantId,
          workspaceId: input.workspaceId,
          title: input.title.trim(),
          priority: input.priority,
        },
        taskId,
        now,
      );

      taskRepo.create(task);

      // Create event in same transaction (outbox pattern)
      const event = createTaskEvent(
        eventId,
        taskId,
        EventType.TASK_CREATED,
        {
          taskId,
          tenantId: input.tenantId,
          workspaceId: input.workspaceId,
          title: task.title,
          priority: task.priority,
        },
        now,
      );

      eventRepo.create(event);

      // Store idempotency key if provided
      if (input.idempotencyKey) {
        idempotencyRepo.create(
          input.idempotencyKey,
          input.tenantId,
          input.workspaceId,
          JSON.stringify(task),
        );
      }

      return task;
    });

    return { task: result, fromCache: false };
  };
}
