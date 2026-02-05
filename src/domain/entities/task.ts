// Task entity and value objects

export const TaskState = {
  NEW: "NEW",
  IN_PROGRESS: "IN_PROGRESS",
  DONE: "DONE",
  CANCELLED: "CANCELLED",
} as const;

export type TaskState = (typeof TaskState)[keyof typeof TaskState];

export const Priority = {
  LOW: "LOW",
  MEDIUM: "MEDIUM",
  HIGH: "HIGH",
} as const;

export type Priority = (typeof Priority)[keyof typeof Priority];

export const Role = {
  AGENT: "agent",
  MANAGER: "manager",
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export interface Task {
  id: string;
  tenantId: string;
  workspaceId: string;
  title: string;
  priority: Priority;
  state: TaskState;
  assigneeId: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskInput {
  tenantId: string;
  workspaceId: string;
  title: string;
  priority?: Priority | undefined;
}

export function createTask(
  input: CreateTaskInput,
  id: string,
  now: string,
): Task {
  return {
    id,
    tenantId: input.tenantId,
    workspaceId: input.workspaceId,
    title: input.title,
    priority: input.priority ?? Priority.MEDIUM,
    state: TaskState.NEW,
    assigneeId: null,
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
}
