// State machine for task state transitions

import { TaskState } from "../entities/task.js";

// Define allowed transitions as a map
const allowedTransitions: Record<TaskState, TaskState[]> = {
  [TaskState.NEW]: [TaskState.IN_PROGRESS, TaskState.CANCELLED],
  [TaskState.IN_PROGRESS]: [TaskState.DONE, TaskState.CANCELLED],
  [TaskState.DONE]: [],
  [TaskState.CANCELLED]: [],
};

export function canTransition(from: TaskState, to: TaskState): boolean {
  const allowed = allowedTransitions[from];
  return allowed !== undefined && allowed.includes(to);
}

export function isTerminalState(state: TaskState): boolean {
  return state === TaskState.DONE || state === TaskState.CANCELLED;
}

export function canBeAssigned(state: TaskState): boolean {
  return state === TaskState.NEW || state === TaskState.IN_PROGRESS;
}
