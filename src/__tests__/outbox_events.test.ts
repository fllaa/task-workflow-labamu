// Test: Outbox events created on transition

import { describe, it, expect, beforeEach } from "vitest";
import { createTestDatabase } from "../infrastructure/database/database.js";
import { createTaskRepository } from "../infrastructure/repositories/task_repository.js";
import { createEventRepository } from "../infrastructure/repositories/event_repository.js";
import { createIdempotencyRepository } from "../infrastructure/repositories/idempotency_repository.js";
import { createCreateTaskUseCase } from "../application/usecases/create_task.js";
import { createAssignTaskUseCase } from "../application/usecases/assign_task.js";
import { createTransitionTaskUseCase } from "../application/usecases/transition_task.js";
import { TaskState } from "../domain/entities/task.js";
import { EventType } from "../domain/events/task_events.js";

describe("Outbox Events", () => {
  beforeEach(() => {
    createTestDatabase();
  });

  it("should create TaskCreated event when task is created", () => {
    const taskRepo = createTaskRepository();
    const eventRepo = createEventRepository();
    const idempotencyRepo = createIdempotencyRepository();
    const createTask = createCreateTaskUseCase(
      taskRepo,
      eventRepo,
      idempotencyRepo,
    );

    const { task } = createTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Test Task",
    });

    const events = eventRepo.findByTaskId(task.id, 10);
    expect(events.length).toBe(1);
    expect(events[0]?.eventType).toBe(EventType.TASK_CREATED);
    expect(events[0]?.payload).toMatchObject({
      taskId: task.id,
      title: "Test Task",
    });
  });

  it("should create TaskAssigned event when task is assigned", () => {
    const taskRepo = createTaskRepository();
    const eventRepo = createEventRepository();
    const idempotencyRepo = createIdempotencyRepository();
    const createTask = createCreateTaskUseCase(
      taskRepo,
      eventRepo,
      idempotencyRepo,
    );
    const assignTask = createAssignTaskUseCase(taskRepo, eventRepo);

    const { task } = createTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Test Task",
    });

    assignTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      taskId: task.id,
      assigneeId: "agent_123",
      expectedVersion: 1,
      auth: { role: "manager" },
    });

    const events = eventRepo.findByTaskId(task.id, 10);
    expect(events.length).toBe(2);

    const assignEvent = events.find(
      (e) => e.eventType === EventType.TASK_ASSIGNED,
    );
    expect(assignEvent).toBeDefined();
    expect(assignEvent?.payload).toMatchObject({
      taskId: task.id,
      assigneeId: "agent_123",
      previousAssigneeId: null,
    });
  });

  it("should create TaskStateChanged event on state transition", () => {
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

    transitionTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      taskId: task.id,
      toState: TaskState.IN_PROGRESS,
      expectedVersion: 1,
      auth: { role: "manager" },
    });

    const events = eventRepo.findByTaskId(task.id, 10);
    expect(events.length).toBe(2);

    const stateEvent = events.find(
      (e) => e.eventType === EventType.TASK_STATE_CHANGED,
    );
    expect(stateEvent).toBeDefined();
    expect(stateEvent?.payload).toMatchObject({
      taskId: task.id,
      fromState: TaskState.NEW,
      toState: TaskState.IN_PROGRESS,
    });
  });

  it("should be able to retrieve all events via findRecent", () => {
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

    // Create task 1
    const { task: task1 } = createTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Task 1",
    });

    // Create task 2
    const { task: task2 } = createTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      title: "Task 2",
    });

    // Assign task 1
    assignTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      taskId: task1.id,
      assigneeId: "agent_123",
      expectedVersion: 1,
      auth: { role: "manager" },
    });

    // Transition task 2
    transitionTask({
      tenantId: "tenant1",
      workspaceId: "ws1",
      taskId: task2.id,
      toState: TaskState.CANCELLED,
      expectedVersion: 1,
      auth: { role: "manager" },
    });

    // Get all recent events (outbox)
    const allEvents = eventRepo.findRecent(50);
    expect(allEvents.length).toBe(4); // 2 created + 1 assigned + 1 state changed
  });
});
