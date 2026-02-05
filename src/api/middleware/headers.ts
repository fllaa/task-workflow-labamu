// Header parsing middleware

import type { Request, Response, NextFunction } from "express";
import type { Role } from "../../domain/entities/task.js";

// Extend Express Request type
declare global {
  namespace Express {
    interface Request {
      tenantId: string;
      role: Role;
      userId?: string | undefined;
      idempotencyKey?: string | undefined;
      expectedVersion?: number | undefined;
    }
  }
}

function getHeader(req: Request, name: string): string | undefined {
  const value = req.headers[name];
  if (Array.isArray(value)) return value[0];
  return value;
}

export function headersMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const tenantId = getHeader(req, "x-tenant-id");
  const role = getHeader(req, "x-role");
  const userId = getHeader(req, "x-user-id");
  const idempotencyKey = getHeader(req, "idempotency-key");
  const ifMatchVersion = getHeader(req, "if-match-version");

  if (!tenantId) {
    res.status(400).json({ error: "X-Tenant-Id header is required" });
    return;
  }

  if (!role || (role !== "agent" && role !== "manager")) {
    res
      .status(400)
      .json({ error: 'X-Role header must be "agent" or "manager"' });
    return;
  }

  req.tenantId = tenantId;
  req.role = role as Role;

  if (userId) {
    req.userId = userId;
  }

  if (idempotencyKey) {
    req.idempotencyKey = idempotencyKey;
  }

  if (ifMatchVersion) {
    const version = Number.parseInt(ifMatchVersion, 10);
    if (!Number.isNaN(version)) {
      req.expectedVersion = version;
    }
  }

  next();
}
