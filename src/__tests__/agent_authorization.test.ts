// Test: Agent cannot complete unassigned task

import { describe, it, expect, beforeEach } from "vitest";
import { createTestDatabase } from "../infrastructure/database/database.js";
import { createTaskRepository } from "../infrastructure/repositories/task_repository.js";
import { createEventRepository } from "../infrastructure/repositories/event_repository.js";
import { createIdempotencyRepository } from "../infrastructure/repositories/idempotency_repository.js";
import { createCreateTaskUseCase } from "../application/usecases/create_task.js";
import { createAssignTaskUseCase } from "../application/usecases/assign_task.js";
import {
  createTransitionTaskUseCase,
  TransitionTaskError,
} from "../application/usecases/transition_task.js";
import { TaskState } from "../domain/entities/task.js";

describe("Agent Authorization", () => {
  beforeEach(() => {
    createTestDatabase();
  });

  it("should not allow agent to transition unassigned task", () => {
    const taskRepo = createTaskRepository();
    const eventRepo = createEventRepository();
    const idempotencyRepo = createIdempotencyRepository();
    const createTask = createCreateTaskUseCase(
      taskRepo,
      eventRepo,
      idempotencyRepo,
    );
    const transitionTask = createTransitionTaskUseCase(taskRepo, eventRepo);

    // Create an unassigned task
    const { task } = createTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Test Task",
    });

    // Agent tries to transition - should fail because task is not assigned to them
    expect(() => {
      transitionTask({
        tenantId: "tenant1",
        workspaceId: "ws1",
        taskId: task.id,
        toState: TaskState.IN_PROGRESS,
        expectedVersion: 1,
        auth: { role: "agent", userId: "agent_123" },
      });
    }).toThrow(TransitionTaskError);

    try {
      transitionTask({
        tenantId: "tenant1",
        workspaceId: "ws1",
        taskId: task.id,
        toState: TaskState.IN_PROGRESS,
        expectedVersion: 1,
        auth: { role: "agent", userId: "agent_123" },
      });
    } catch (error) {
      expect(error).toBeInstanceOf(TransitionTaskError);
      expect((error as TransitionTaskError).code).toBe("FORBIDDEN");
    }
  });

  it("should allow agent to transition task assigned to them", () => {
    const taskRepo = createTaskRepository();
    const eventRepo = createEventRepository();
    const idempotencyRepo = createIdempotencyRepository();
    const createTask = createCreateTaskUseCase(
      taskRepo,
      eventRepo,
      idempotencyRepo,
    );
    const assignTask = createAssignTaskUseCase(taskRepo, eventRepo);
    const transitionTask = createTransitionTaskUseCase(taskRepo, eventRepo);

    // Create a task
    const { task } = createTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Test Task",
    });

    // Assign to agent (by manager)
    assignTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      taskId: task.id,
      assigneeId: "agent_123",
      expectedVersion: 1,
      auth: { role: "manager" },
    });

    // Agent can now transition
    const updatedTask = transitionTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      taskId: task.id,
      toState: TaskState.IN_PROGRESS,
      expectedVersion: 2,
      auth: { role: "agent", userId: "agent_123" },
    });

    expect(updatedTask.state).toBe(TaskState.IN_PROGRESS);
  });

  it("should not allow agent to complete task assigned to different agent", () => {
    const taskRepo = createTaskRepository();
    const eventRepo = createEventRepository();
    const idempotencyRepo = createIdempotencyRepository();
    const createTask = createCreateTaskUseCase(
      taskRepo,
      eventRepo,
      idempotencyRepo,
    );
    const assignTask = createAssignTaskUseCase(taskRepo, eventRepo);
    const transitionTask = createTransitionTaskUseCase(taskRepo, eventRepo);

    // Create a task
    const { task } = createTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Test Task",
    });

    // Assign to agent_123
    assignTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      taskId: task.id,
      assigneeId: "agent_123",
      expectedVersion: 1,
      auth: { role: "manager" },
    });

    // Different agent tries to transition - should fail
    expect(() => {
      transitionTask({
        tenantId: "tenant1",
        workspaceId: "ws1",
        taskId: task.id,
        toState: TaskState.IN_PROGRESS,
        expectedVersion: 2,
        auth: { role: "agent", userId: "agent_456" },
      });
    }).toThrow(TransitionTaskError);
  });
});
