// Task routes

import { Router } from "express";
import { createTaskController } from "../controllers/task_controller.js";
import { headersMiddleware } from "../middleware/headers.js";
import {
  validateCreateTask,
  validateAssignTask,
  validateTransitionTask,
} from "../middleware/validation.js";
import type {
  TaskRepository,
  EventRepository,
  IdempotencyRepository,
} from "../../application/ports/repositories.js";

export function createTaskRoutes(
  taskRepo: TaskRepository,
  eventRepo: EventRepository,
  idempotencyRepo: IdempotencyRepository,
): Router {
  const router = Router();
  const controller = createTaskController(taskRepo, eventRepo, idempotencyRepo);

  // Apply headers middleware to all routes
  router.use(headersMiddleware);

  // POST /v1/workspaces/:workspaceId/tasks - Create task
  router.post(
    "/workspaces/:workspaceId/tasks",
    validateCreateTask,
    controller.create,
  );

  // POST /v1/workspaces/:workspaceId/tasks/:taskId/assign - Assign task
  router.post(
    "/workspaces/:workspaceId/tasks/:taskId/assign",
    validateAssignTask,
    controller.assign,
  );

  // POST /v1/workspaces/:workspaceId/tasks/:taskId/transition - Transition task state
  router.post(
    "/workspaces/:workspaceId/tasks/:taskId/transition",
    validateTransitionTask,
    controller.transition,
  );

  // GET /v1/workspaces/:workspaceId/tasks/:taskId - Get task with timeline
  router.get("/workspaces/:workspaceId/tasks/:taskId", controller.get);

  // GET /v1/workspaces/:workspaceId/tasks - List tasks
  router.get("/workspaces/:workspaceId/tasks", controller.list);

  return router;
}
