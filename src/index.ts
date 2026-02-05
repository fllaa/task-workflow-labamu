// Application entry point

import express from "express";
import {
  initializeDatabase,
  closeDatabase,
} from "./infrastructure/database/database.js";
import { createTaskRepository } from "./infrastructure/repositories/task_repository.js";
import { createEventRepository } from "./infrastructure/repositories/event_repository.js";
import { createIdempotencyRepository } from "./infrastructure/repositories/idempotency_repository.js";
import { createTaskRoutes } from "./api/routes/tasks.js";
import { createEventRoutes } from "./api/routes/events.js";
import { errorHandler } from "./api/middleware/error_handler.js";

const app = express();
const port = process.env["PORT"] ?? 3000;

// Initialize database
const dbPath = process.env["DB_PATH"] ?? "./data/tasks.db";
initializeDatabase(dbPath);

// Create repositories
const taskRepo = createTaskRepository();
const eventRepo = createEventRepository();
const idempotencyRepo = createIdempotencyRepository();

// Middleware
app.use(express.json());

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

// Routes
app.use("/v1", createTaskRoutes(taskRepo, eventRepo, idempotencyRepo));
app.use("/v1", createEventRoutes(eventRepo));

// Error handling
app.use(errorHandler);

// Graceful shutdown
process.on("SIGINT", () => {
  console.log("Shutting down...");
  closeDatabase();
  process.exit(0);
});

process.on("SIGTERM", () => {
  console.log("Shutting down...");
  closeDatabase();
  process.exit(0);
});

app.listen(port, () => {
  console.log(`Task Workflow API listening on port ${port}`);
});

export { app };
