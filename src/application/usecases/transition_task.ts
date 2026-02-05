// Transition Task use case with state machine and authorization

import { v4 as uuidv4 } from "uuid";
import type { Task, TaskState } from "../../domain/entities/task.js";
import { canTransition } from "../../domain/services/state_machine.js";
import {
  canPerformTransition,
  type AuthContext,
} from "../../domain/services/authorization.js";
import { createTaskEvent, EventType } from "../../domain/events/task_events.js";
import type { TaskRepository, EventRepository } from "../ports/repositories.js";
import { runInTransaction } from "../../infrastructure/database/database.js";

export interface TransitionTaskInput {
  tenantId: string;
  workspaceId: string;
  taskId: string;
  toState: TaskState;
  expectedVersion: number;
  auth: AuthContext;
}

export class TransitionTaskError extends Error {
  constructor(
    message: string,
    public code:
      | "NOT_FOUND"
      | "FORBIDDEN"
      | "INVALID_TRANSITION"
      | "VERSION_CONFLICT",
  ) {
    super(message);
    this.name = "TransitionTaskError";
  }
}

export function createTransitionTaskUseCase(
  taskRepo: TaskRepository,
  eventRepo: EventRepository,
) {
  return function execute(input: TransitionTaskInput): Task {
    return runInTransaction(() => {
      const now = new Date().toISOString();

      // Find task
      const task = taskRepo.findById(
        input.tenantId,
        input.workspaceId,
        input.taskId,
      );
      if (!task) {
        throw new TransitionTaskError("Task not found", "NOT_FOUND");
      }

      // Check state machine - is the transition valid?
      if (!canTransition(task.state, input.toState)) {
        throw new TransitionTaskError(
          `Invalid transition from ${task.state} to ${input.toState}`,
          "INVALID_TRANSITION",
        );
      }

      // Check authorization - can this user perform this transition?
      const authResult = canPerformTransition(input.auth, task, input.toState);
      if (!authResult.allowed) {
        throw new TransitionTaskError(
          authResult.reason ?? "Forbidden",
          "FORBIDDEN",
        );
      }

      const fromState = task.state;

      // Update task state
      const updatedTask: Task = {
        ...task,
        state: input.toState,
        updatedAt: now,
      };

      const result = taskRepo.update(updatedTask, input.expectedVersion);
      if (!result) {
        throw new TransitionTaskError(
          "Version conflict - task was modified by another request",
          "VERSION_CONFLICT",
        );
      }

      // Create event (outbox pattern)
      const event = createTaskEvent(
        uuidv4(),
        task.id,
        EventType.TASK_STATE_CHANGED,
        {
          taskId: task.id,
          fromState,
          toState: input.toState,
        },
        now,
      );

      eventRepo.create(event);

      return result;
    });
  };
}
