// Assign Task use case with authorization and optimistic locking

import { v4 as uuidv4 } from "uuid";
import type { Task } from "../../domain/entities/task.js";
import { canBeAssigned } from "../../domain/services/state_machine.js";
import {
  canAssign,
  type AuthContext,
} from "../../domain/services/authorization.js";
import { createTaskEvent, EventType } from "../../domain/events/task_events.js";
import type { TaskRepository, EventRepository } from "../ports/repositories.js";
import { runInTransaction } from "../../infrastructure/database/database.js";

export interface AssignTaskInput {
  tenantId: string;
  workspaceId: string;
  taskId: string;
  assigneeId: string;
  expectedVersion: number;
  auth: AuthContext;
}

export class AssignTaskError extends Error {
  constructor(
    message: string,
    public code:
      | "NOT_FOUND"
      | "FORBIDDEN"
      | "INVALID_STATE"
      | "VERSION_CONFLICT",
  ) {
    super(message);
    this.name = "AssignTaskError";
  }
}

export function createAssignTaskUseCase(
  taskRepo: TaskRepository,
  eventRepo: EventRepository,
) {
  return function execute(input: AssignTaskInput): Task {
    // Check authorization
    const authResult = canAssign(input.auth);
    if (!authResult.allowed) {
      throw new AssignTaskError(authResult.reason ?? "Forbidden", "FORBIDDEN");
    }

    return runInTransaction(() => {
      const now = new Date().toISOString();

      // Find task
      const task = taskRepo.findById(
        input.tenantId,
        input.workspaceId,
        input.taskId,
      );
      if (!task) {
        throw new AssignTaskError("Task not found", "NOT_FOUND");
      }

      // Check if task can be assigned
      if (!canBeAssigned(task.state)) {
        throw new AssignTaskError(
          `Cannot assign task in ${task.state} state`,
          "INVALID_STATE",
        );
      }

      const previousAssigneeId = task.assigneeId;

      // Update task with assignee
      const updatedTask: Task = {
        ...task,
        assigneeId: input.assigneeId,
        updatedAt: now,
      };

      const result = taskRepo.update(updatedTask, input.expectedVersion);
      if (!result) {
        throw new AssignTaskError(
          "Version conflict - task was modified by another request",
          "VERSION_CONFLICT",
        );
      }

      // Create event (outbox pattern)
      const event = createTaskEvent(
        uuidv4(),
        task.id,
        EventType.TASK_ASSIGNED,
        {
          taskId: task.id,
          assigneeId: input.assigneeId,
          previousAssigneeId,
        },
        now,
      );

      eventRepo.create(event);

      return result;
    });
  };
}
