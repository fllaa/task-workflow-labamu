// Error handling middleware

import type { Request, Response, NextFunction } from "express";
import { CreateTaskError } from "../../application/usecases/create_task.js";
import { AssignTaskError } from "../../application/usecases/assign_task.js";
import { TransitionTaskError } from "../../application/usecases/transition_task.js";
import { GetTaskError } from "../../application/usecases/get_task.js";

export function errorHandler(
  error: Error,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  console.error("Error:", error);

  if (error instanceof CreateTaskError) {
    const statusCode = error.code === "VALIDATION_ERROR" ? 400 : 500;
    res.status(statusCode).json({ error: error.message });
    return;
  }

  if (error instanceof AssignTaskError) {
    const statusMap = {
      NOT_FOUND: 404,
      FORBIDDEN: 403,
      INVALID_STATE: 409,
      VERSION_CONFLICT: 409,
    };
    res.status(statusMap[error.code]).json({ error: error.message });
    return;
  }

  if (error instanceof TransitionTaskError) {
    const statusMap = {
      NOT_FOUND: 404,
      FORBIDDEN: 403,
      INVALID_TRANSITION: 409,
      VERSION_CONFLICT: 409,
    };
    res.status(statusMap[error.code]).json({ error: error.message });
    return;
  }

  if (error instanceof GetTaskError) {
    res.status(404).json({ error: error.message });
    return;
  }

  // Default error
  res.status(500).json({ error: "Internal server error" });
}
