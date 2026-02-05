// Domain events for outbox pattern

export const EventType = {
  TASK_CREATED: "TaskCreated",
  TASK_ASSIGNED: "TaskAssigned",
  TASK_STATE_CHANGED: "TaskStateChanged",
} as const;

export type EventType = (typeof EventType)[keyof typeof EventType];

export interface TaskEvent {
  id: string;
  taskId: string;
  eventType: EventType;
  payload: Record<string, unknown>;
  createdAt: string;
}

export interface TaskCreatedPayload {
  taskId: string;
  tenantId: string;
  workspaceId: string;
  title: string;
  priority: string;
}

export interface TaskAssignedPayload {
  taskId: string;
  assigneeId: string;
  previousAssigneeId: string | null;
}

export interface TaskStateChangedPayload {
  taskId: string;
  fromState: string;
  toState: string;
}

export function createTaskEvent(
  id: string,
  taskId: string,
  eventType: EventType,
  payload: Record<string, unknown>,
  now: string,
): TaskEvent {
  return {
    id,
    taskId,
    eventType,
    payload,
    createdAt: now,
  };
}
