// Authorization rules for task operations

import { type Task, TaskState, Role } from "../entities/task.js";

export interface AuthContext {
  role: Role;
  userId?: string | undefined;
}

export interface AuthorizationResult {
  allowed: boolean;
  reason?: string | undefined;
}

// Check if user can assign a task
export function canAssign(auth: AuthContext): AuthorizationResult {
  if (auth.role !== Role.MANAGER) {
    return { allowed: false, reason: "Only managers can assign tasks" };
  }
  return { allowed: true };
}

// Check if user can perform a state transition
export function canPerformTransition(
  auth: AuthContext,
  task: Task,
  toState: TaskState,
): AuthorizationResult {
  const { role, userId } = auth;

  // Manager can cancel any task in NEW or IN_PROGRESS
  if (role === Role.MANAGER && toState === TaskState.CANCELLED) {
    if (task.state === TaskState.NEW || task.state === TaskState.IN_PROGRESS) {
      return { allowed: true };
    }
    return { allowed: false, reason: "Cannot cancel a completed task" };
  }

  // Agent rules
  if (role === Role.AGENT) {
    // Agent must be assigned to the task
    if (!userId || task.assigneeId !== userId) {
      return { allowed: false, reason: "Task is not assigned to you" };
    }

    // Agent can move NEW -> IN_PROGRESS (if assigned)
    if (task.state === TaskState.NEW && toState === TaskState.IN_PROGRESS) {
      return { allowed: true };
    }

    // Agent can move IN_PROGRESS -> DONE (if assigned)
    if (task.state === TaskState.IN_PROGRESS && toState === TaskState.DONE) {
      return { allowed: true };
    }

    return { allowed: false, reason: "Transition not allowed for agent" };
  }

  // Manager can do agent transitions too
  if (role === Role.MANAGER) {
    // Manager can transition assigned tasks or any task
    if (task.state === TaskState.NEW && toState === TaskState.IN_PROGRESS) {
      return { allowed: true };
    }
    if (task.state === TaskState.IN_PROGRESS && toState === TaskState.DONE) {
      return { allowed: true };
    }
  }

  return { allowed: false, reason: "Transition not allowed" };
}
