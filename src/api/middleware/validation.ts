// Request validation middleware

import type { Request, Response, NextFunction } from "express";
import { Priority, TaskState } from "../../domain/entities/task.js";

export interface CreateTaskBody {
  title: string;
  priority?: string;
}

export interface AssignTaskBody {
  assignee_id: string;
}

export interface TransitionTaskBody {
  to_state: string;
}

export function validateCreateTask(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const body = req.body as CreateTaskBody;

  if (
    !body.title ||
    typeof body.title !== "string" ||
    body.title.trim() === ""
  ) {
    res.status(400).json({ error: "title is required" });
    return;
  }

  if (body.title.length > 120) {
    res.status(400).json({ error: "title must be at most 120 characters" });
    return;
  }

  if (body.priority !== undefined) {
    const validPriorities = Object.values(Priority);
    if (!validPriorities.includes(body.priority as Priority)) {
      res.status(400).json({
        error: `priority must be one of: ${validPriorities.join(", ")}`,
      });
      return;
    }
  }

  next();
}

export function validateAssignTask(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const body = req.body as AssignTaskBody;

  if (!body.assignee_id || typeof body.assignee_id !== "string") {
    res.status(400).json({ error: "assignee_id is required" });
    return;
  }

  if (req.expectedVersion === undefined) {
    res.status(400).json({ error: "If-Match-Version header is required" });
    return;
  }

  next();
}

export function validateTransitionTask(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const body = req.body as TransitionTaskBody;

  if (!body.to_state || typeof body.to_state !== "string") {
    res.status(400).json({ error: "to_state is required" });
    return;
  }

  const validStates = Object.values(TaskState);
  if (!validStates.includes(body.to_state as TaskState)) {
    res.status(400).json({
      error: `to_state must be one of: ${validStates.join(", ")}`,
    });
    return;
  }

  if (req.expectedVersion === undefined) {
    res.status(400).json({ error: "If-Match-Version header is required" });
    return;
  }

  next();
}
