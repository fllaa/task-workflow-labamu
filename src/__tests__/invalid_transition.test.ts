// Test: Invalid state transitions return 409

import { describe, it, expect, beforeEach } from "vitest";
import { createTestDatabase } from "../infrastructure/database/database.js";
import { createTaskRepository } from "../infrastructure/repositories/task_repository.js";
import { createEventRepository } from "../infrastructure/repositories/event_repository.js";
import { createIdempotencyRepository } from "../infrastructure/repositories/idempotency_repository.js";
import { createCreateTaskUseCase } from "../application/usecases/create_task.js";
import {
  createTransitionTaskUseCase,
  TransitionTaskError,
} from "../application/usecases/transition_task.js";
import { TaskState } from "../domain/entities/task.js";

describe("Invalid Transition", () => {
  beforeEach(() => {
    createTestDatabase();
  });

  it("should return error for invalid NEW -> DONE transition", () => {
    const taskRepo = createTaskRepository();
    const eventRepo = createEventRepository();
    const idempotencyRepo = createIdempotencyRepository();
    const createTask = createCreateTaskUseCase(
      taskRepo,
      eventRepo,
      idempotencyRepo,
    );
    const transitionTask = createTransitionTaskUseCase(taskRepo, eventRepo);

    // Create a task (starts in NEW state)
    const { task } = createTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Test Task",
    });

    // Try invalid transition NEW -> DONE (should fail)
    expect(() => {
      transitionTask({
        tenantId: "tenant1",
        workspaceId: "ws1",
        taskId: task.id,
        toState: TaskState.DONE,
        expectedVersion: 1,
        auth: { role: "manager" },
      });
    }).toThrow(TransitionTaskError);

    try {
      transitionTask({
        tenantId: "tenant1",
        workspaceId: "ws1",
        taskId: task.id,
        toState: TaskState.DONE,
        expectedVersion: 1,
        auth: { role: "manager" },
      });
    } catch (error) {
      expect(error).toBeInstanceOf(TransitionTaskError);
      expect((error as TransitionTaskError).code).toBe("INVALID_TRANSITION");
    }
  });

  it("should allow valid NEW -> IN_PROGRESS transition", () => {
    const taskRepo = createTaskRepository();
    const eventRepo = createEventRepository();
    const idempotencyRepo = createIdempotencyRepository();
    const createTask = createCreateTaskUseCase(
      taskRepo,
      eventRepo,
      idempotencyRepo,
    );
    const transitionTask = createTransitionTaskUseCase(taskRepo, eventRepo);

    const { task } = createTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Test Task",
    });

    // Valid transition
    const updatedTask = transitionTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      taskId: task.id,
      toState: TaskState.IN_PROGRESS,
      expectedVersion: 1,
      auth: { role: "manager" },
    });

    expect(updatedTask.state).toBe(TaskState.IN_PROGRESS);
    expect(updatedTask.version).toBe(2);
  });

  it("should not allow transition from terminal states", () => {
    const taskRepo = createTaskRepository();
    const eventRepo = createEventRepository();
    const idempotencyRepo = createIdempotencyRepository();
    const createTask = createCreateTaskUseCase(
      taskRepo,
      eventRepo,
      idempotencyRepo,
    );
    const transitionTask = createTransitionTaskUseCase(taskRepo, eventRepo);

    const { task } = createTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Test Task",
    });

    // Cancel the task
    transitionTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      taskId: task.id,
      toState: TaskState.CANCELLED,
      expectedVersion: 1,
      auth: { role: "manager" },
    });

    // Try to transition from CANCELLED (should fail)
    expect(() => {
      transitionTask({
        tenantId: "tenant1",
        workspaceId: "ws1",
        taskId: task.id,
        toState: TaskState.IN_PROGRESS,
        expectedVersion: 2,
        auth: { role: "manager" },
      });
    }).toThrow(TransitionTaskError);
  });
});
