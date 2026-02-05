// Test: Idempotent task creation

import { describe, it, expect, beforeEach } from "vitest";
import {
  createTestDatabase,
  closeDatabase,
} from "../infrastructure/database/database.js";
import { createTaskRepository } from "../infrastructure/repositories/task_repository.js";
import { createEventRepository } from "../infrastructure/repositories/event_repository.js";
import { createIdempotencyRepository } from "../infrastructure/repositories/idempotency_repository.js";
import { createCreateTaskUseCase } from "../application/usecases/create_task.js";

describe("Idempotent Create", () => {
  beforeEach(() => {
    createTestDatabase();
  });

  it("should return the same task when using the same idempotency key", () => {
    const taskRepo = createTaskRepository();
    const eventRepo = createEventRepository();
    const idempotencyRepo = createIdempotencyRepository();
    const createTask = createCreateTaskUseCase(
      taskRepo,
      eventRepo,
      idempotencyRepo,
    );

    const input = {
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Test Task",
      idempotencyKey: "unique-key-123",
    };

    // First call - creates the task
    const result1 = createTask(input);
    expect(result1.fromCache).toBe(false);
    expect(result1.task.title).toBe("Test Task");

    // Second call with same key - returns cached response
    const result2 = createTask(input);
    expect(result2.fromCache).toBe(true);
    expect(result2.task.id).toBe(result1.task.id);
    expect(result2.task.title).toBe("Test Task");

    // Verify only one task was created
    const tasks = taskRepo.findByWorkspace("tenant1", "ws1", {}, { limit: 10 });
    expect(tasks.items.length).toBe(1);
  });

  it("should create different tasks for different idempotency keys", () => {
    const taskRepo = createTaskRepository();
    const eventRepo = createEventRepository();
    const idempotencyRepo = createIdempotencyRepository();
    const createTask = createCreateTaskUseCase(
      taskRepo,
      eventRepo,
      idempotencyRepo,
    );

    const result1 = createTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Task 1",
      idempotencyKey: "key-1",
    });

    const result2 = createTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Task 2",
      idempotencyKey: "key-2",
    });

    expect(result1.task.id).not.toBe(result2.task.id);

    const tasks = taskRepo.findByWorkspace("tenant1", "ws1", {}, { limit: 10 });
    expect(tasks.items.length).toBe(2);
  });

  it("should create new task if no idempotency key is provided", () => {
    const taskRepo = createTaskRepository();
    const eventRepo = createEventRepository();
    const idempotencyRepo = createIdempotencyRepository();
    const createTask = createCreateTaskUseCase(
      taskRepo,
      eventRepo,
      idempotencyRepo,
    );

    const input = {
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Test Task",
      // No idempotency key
    };

    const result1 = createTask(input);
    const result2 = createTask(input);

    expect(result1.task.id).not.toBe(result2.task.id);

    const tasks = taskRepo.findByWorkspace("tenant1", "ws1", {}, { limit: 10 });
    expect(tasks.items.length).toBe(2);
  });
});
