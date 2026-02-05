// Get Task use case with event timeline

import type { Task } from "../../domain/entities/task.js";
import type { TaskEvent } from "../../domain/events/task_events.js";
import type { TaskRepository, EventRepository } from "../ports/repositories.js";

export interface GetTaskInput {
  tenantId: string;
  workspaceId: string;
  taskId: string;
}

export interface GetTaskResult {
  task: Task;
  timeline: TaskEvent[];
}

export class GetTaskError extends Error {
  constructor(
    message: string,
    public code: "NOT_FOUND",
  ) {
    super(message);
    this.name = "GetTaskError";
  }
}

export function createGetTaskUseCase(
  taskRepo: TaskRepository,
  eventRepo: EventRepository,
) {
  return function execute(input: GetTaskInput): GetTaskResult {
    const task = taskRepo.findById(
      input.tenantId,
      input.workspaceId,
      input.taskId,
    );
    if (!task) {
      throw new GetTaskError("Task not found", "NOT_FOUND");
    }

    // Get last 20 events for timeline
    const timeline = eventRepo.findByTaskId(task.id, 20);

    return { task, timeline };
  };
}
