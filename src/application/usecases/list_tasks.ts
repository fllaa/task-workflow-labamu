// List Tasks use case with filtering and pagination

import type { Task, TaskState } from "../../domain/entities/task.js";
import type { TaskRepository, PaginatedResult } from "../ports/repositories.js";

export interface ListTasksInput {
  tenantId: string;
  workspaceId: string;
  state?: TaskState | undefined;
  assigneeId?: string | undefined;
  limit: number;
  cursor?: string | undefined;
}

export function createListTasksUseCase(taskRepo: TaskRepository) {
  return function execute(input: ListTasksInput): PaginatedResult<Task> {
    const limit = Math.min(Math.max(input.limit, 1), 100); // clamp between 1 and 100

    return taskRepo.findByWorkspace(
      input.tenantId,
      input.workspaceId,
      {
        state: input.state,
        assigneeId: input.assigneeId,
      },
      {
        limit,
        cursor: input.cursor,
      },
    );
  };
}
