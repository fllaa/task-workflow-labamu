// Task controller with all route handlers

import type { Request, Response, NextFunction } from "express";
import type { Priority, TaskState } from "../../domain/entities/task.js";
import { createCreateTaskUseCase } from "../../application/usecases/create_task.js";
import { createAssignTaskUseCase } from "../../application/usecases/assign_task.js";
import { createTransitionTaskUseCase } from "../../application/usecases/transition_task.js";
import { createGetTaskUseCase } from "../../application/usecases/get_task.js";
import { createListTasksUseCase } from "../../application/usecases/list_tasks.js";
import type {
  TaskRepository,
  EventRepository,
  IdempotencyRepository,
} from "../../application/ports/repositories.js";

function getString(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export function createTaskController(
  taskRepo: TaskRepository,
  eventRepo: EventRepository,
  idempotencyRepo: IdempotencyRepository,
) {
  const createTask = createCreateTaskUseCase(
    taskRepo,
    eventRepo,
    idempotencyRepo,
  );
  const assignTask = createAssignTaskUseCase(taskRepo, eventRepo);
  const transitionTask = createTransitionTaskUseCase(taskRepo, eventRepo);
  const getTask = createGetTaskUseCase(taskRepo, eventRepo);
  const listTasks = createListTasksUseCase(taskRepo);

  return {
    create(req: Request, res: Response, next: NextFunction): void {
      try {
        const { title, priority } = req.body as {
          title: string;
          priority?: string;
        };
        const workspaceId = getString(req.params["workspaceId"]);

        if (!workspaceId) {
          res.status(400).json({ error: "workspaceId is required" });
          return;
        }

        const result = createTask({
          tenantId: req.tenantId,
          workspaceId,
          title,
          priority: priority as Priority | undefined,
          idempotencyKey: req.idempotencyKey,
        });

        const statusCode = result.fromCache ? 200 : 201;
        res.status(statusCode).json({
          task_id: result.task.id,
          tenant_id: result.task.tenantId,
          workspace_id: result.task.workspaceId,
          title: result.task.title,
          priority: result.task.priority,
          state: result.task.state,
          assignee_id: result.task.assigneeId,
          version: result.task.version,
          created_at: result.task.createdAt,
          updated_at: result.task.updatedAt,
        });
      } catch (error) {
        next(error);
      }
    },

    assign(req: Request, res: Response, next: NextFunction): void {
      try {
        const { assignee_id } = req.body as { assignee_id: string };
        const workspaceId = getString(req.params["workspaceId"]);
        const taskId = getString(req.params["taskId"]);

        if (!workspaceId || !taskId) {
          res
            .status(400)
            .json({ error: "workspaceId and taskId are required" });
          return;
        }

        if (req.expectedVersion === undefined) {
          res
            .status(400)
            .json({ error: "If-Match-Version header is required" });
          return;
        }

        const task = assignTask({
          tenantId: req.tenantId,
          workspaceId,
          taskId,
          assigneeId: assignee_id,
          expectedVersion: req.expectedVersion,
          auth: { role: req.role, userId: req.userId },
        });

        res.json(task);
      } catch (error) {
        next(error);
      }
    },

    transition(req: Request, res: Response, next: NextFunction): void {
      try {
        const { to_state } = req.body as { to_state: string };
        const workspaceId = getString(req.params["workspaceId"]);
        const taskId = getString(req.params["taskId"]);

        if (!workspaceId || !taskId) {
          res
            .status(400)
            .json({ error: "workspaceId and taskId are required" });
          return;
        }

        if (req.expectedVersion === undefined) {
          res
            .status(400)
            .json({ error: "If-Match-Version header is required" });
          return;
        }

        const task = transitionTask({
          tenantId: req.tenantId,
          workspaceId,
          taskId,
          toState: to_state as TaskState,
          expectedVersion: req.expectedVersion,
          auth: { role: req.role, userId: req.userId },
        });

        res.json(task);
      } catch (error) {
        next(error);
      }
    },

    get(req: Request, res: Response, next: NextFunction): void {
      try {
        const workspaceId = getString(req.params["workspaceId"]);
        const taskId = getString(req.params["taskId"]);

        if (!workspaceId || !taskId) {
          res
            .status(400)
            .json({ error: "workspaceId and taskId are required" });
          return;
        }

        const result = getTask({
          tenantId: req.tenantId,
          workspaceId,
          taskId,
        });

        res.json({
          ...result.task,
          timeline: result.timeline,
        });
      } catch (error) {
        next(error);
      }
    },

    list(req: Request, res: Response, next: NextFunction): void {
      try {
        const workspaceId = getString(req.params["workspaceId"]);

        if (!workspaceId) {
          res.status(400).json({ error: "workspaceId is required" });
          return;
        }

        const { state, assignee_id, limit, cursor } = req.query as {
          state?: string;
          assignee_id?: string;
          limit?: string;
          cursor?: string;
        };

        const result = listTasks({
          tenantId: req.tenantId,
          workspaceId,
          state: state as TaskState | undefined,
          assigneeId: assignee_id,
          limit: limit ? Number.parseInt(limit, 10) : 20,
          cursor,
        });

        res.json({
          items: result.items,
          next_cursor: result.nextCursor,
        });
      } catch (error) {
        next(error);
      }
    },
  };
}
