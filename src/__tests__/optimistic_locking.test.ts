// Test: Optimistic locking version conflict

import { describe, it, expect, beforeEach } from "vitest";
import { createTestDatabase } from "../infrastructure/database/database.js";
import { createTaskRepository } from "../infrastructure/repositories/task_repository.js";
import { createEventRepository } from "../infrastructure/repositories/event_repository.js";
import { createIdempotencyRepository } from "../infrastructure/repositories/idempotency_repository.js";
import { createCreateTaskUseCase } from "../application/usecases/create_task.js";
import {
  createAssignTaskUseCase,
  AssignTaskError,
} from "../application/usecases/assign_task.js";
import {
  createTransitionTaskUseCase,
  TransitionTaskError,
} from "../application/usecases/transition_task.js";
import { TaskState } from "../domain/entities/task.js";

describe("Optimistic Locking", () => {
  beforeEach(() => {
    createTestDatabase();
  });

  it("should fail with VERSION_CONFLICT when version is stale on assign", () => {
    const taskRepo = createTaskRepository();
    const eventRepo = createEventRepository();
    const idempotencyRepo = createIdempotencyRepository();
    const createTask = createCreateTaskUseCase(
      taskRepo,
      eventRepo,
      idempotencyRepo,
    );
    const assignTask = createAssignTaskUseCase(taskRepo, eventRepo);

    // Create a task (version 1)
    const { task } = createTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Test Task",
    });

    // First assign succeeds (version 1 -> 2)
    assignTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      taskId: task.id,
      assigneeId: "agent_123",
      expectedVersion: 1,
      auth: { role: "manager" },
    });

    // Second assign with stale version - should fail
    expect(() => {
      assignTask({
        tenantId: "tenant1",
        workspaceId: "ws1",
        taskId: task.id,
        assigneeId: "agent_456",
        expectedVersion: 1, // Stale version!
        auth: { role: "manager" },
      });
    }).toThrow(AssignTaskError);

    try {
      assignTask({
        tenantId: "tenant1",
        workspaceId: "ws1",
        taskId: task.id,
        assigneeId: "agent_456",
        expectedVersion: 1,
        auth: { role: "manager" },
      });
    } catch (error) {
      expect(error).toBeInstanceOf(AssignTaskError);
      expect((error as AssignTaskError).code).toBe("VERSION_CONFLICT");
    }
  });

  it("should fail with VERSION_CONFLICT when version is stale on transition", () => {
    const taskRepo = createTaskRepository();
    const eventRepo = createEventRepository();
    const idempotencyRepo = createIdempotencyRepository();
    const createTask = createCreateTaskUseCase(
      taskRepo,
      eventRepo,
      idempotencyRepo,
    );
    const transitionTask = createTransitionTaskUseCase(taskRepo, eventRepo);

    // Create a task (version 1)
    const { task } = createTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Test Task",
    });

    // First transition succeeds (version 1 -> 2)
    transitionTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      taskId: task.id,
      toState: TaskState.IN_PROGRESS,
      expectedVersion: 1,
      auth: { role: "manager" },
    });

    // Second transition with stale version - should fail
    expect(() => {
      transitionTask({
        tenantId: "tenant1",
        workspaceId: "ws1",
        taskId: task.id,
        toState: TaskState.DONE,
        expectedVersion: 1, // Stale version!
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
      expect((error as TransitionTaskError).code).toBe("VERSION_CONFLICT");
    }
  });

  it("should succeed with correct version", () => {
    const taskRepo = createTaskRepository();
    const eventRepo = createEventRepository();
    const idempotencyRepo = createIdempotencyRepository();
    const createTask = createCreateTaskUseCase(
      taskRepo,
      eventRepo,
      idempotencyRepo,
    );
    const transitionTask = createTransitionTaskUseCase(taskRepo, eventRepo);

    // Create a task (version 1)
    const { task } = createTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Test Task",
    });

    // Transition with correct version
    const updated1 = transitionTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      taskId: task.id,
      toState: TaskState.IN_PROGRESS,
      expectedVersion: 1,
      auth: { role: "manager" },
    });

    expect(updated1.version).toBe(2);

    // Transition again with updated version
    const updated2 = transitionTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      taskId: task.id,
      toState: TaskState.DONE,
      expectedVersion: 2,
      auth: { role: "manager" },
    });

    expect(updated2.version).toBe(3);
    expect(updated2.state).toBe(TaskState.DONE);
  });
});
