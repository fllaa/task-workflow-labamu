// Events routes for outbox polling

import { Router } from "express";
import type { EventRepository } from "../../application/ports/repositories.js";

export function createEventRoutes(eventRepo: EventRepository): Router {
  const router = Router();

  // GET /v1/events - Get recent events (outbox)
  router.get("/events", (req, res) => {
    const { limit } = req.query as { limit?: string };
    const limitNum = limit ? Math.min(Number.parseInt(limit, 10), 100) : 50;

    const events = eventRepo.findRecent(limitNum);

    res.json({
      items: events,
      count: events.length,
    });
  });

  return router;
}
