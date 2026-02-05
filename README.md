# Task Workflow API

A small service demonstrating clean architecture, state machines, idempotency, optimistic locking, and the outbox pattern.

## Quick Start

```bash
# Install dependencies
yarn install

# Run tests
yarn test

# Start development server
yarn dev

# Build for production
yarn build && yarn start
```

The server runs on `http://localhost:3000` by default.

## API Endpoints

### Create Task (Idempotent)
```bash
curl -X POST http://localhost:3000/v1/workspaces/ws1/tasks \
  -H "Content-Type: application/json" \
  -H "X-Tenant-Id: tenant1" \
  -H "X-Role: manager" \
  -H "Idempotency-Key: unique-key-123" \
  -d '{"title": "Follow up customer", "priority": "HIGH"}'
```

### Assign Task
```bash
curl -X POST http://localhost:3000/v1/workspaces/ws1/tasks/{taskId}/assign \
  -H "Content-Type: application/json" \
  -H "X-Tenant-Id: tenant1" \
  -H "X-Role: manager" \
  -H "If-Match-Version: 1" \
  -d '{"assignee_id": "u_123"}'
```

### Transition Task State
```bash
curl -X POST http://localhost:3000/v1/workspaces/ws1/tasks/{taskId}/transition \
  -H "Content-Type: application/json" \
  -H "X-Tenant-Id: tenant1" \
  -H "X-Role: agent" \
  -H "X-User-Id: u_123" \
  -H "If-Match-Version: 2" \
  -d '{"to_state": "IN_PROGRESS"}'
```

### Get Task with Timeline
```bash
curl http://localhost:3000/v1/workspaces/ws1/tasks/{taskId} \
  -H "X-Tenant-Id: tenant1" \
  -H "X-Role: agent"
```

### List Tasks
```bash
curl "http://localhost:3000/v1/workspaces/ws1/tasks?state=NEW&limit=10" \
  -H "X-Tenant-Id: tenant1" \
  -H "X-Role: agent"
```

### Get Events (Outbox)
```bash
curl "http://localhost:3000/v1/events?limit=50"
```

## Architecture

```
src/
├── domain/           # Core business logic (no dependencies)
│   ├── entities/     # Task entity, value objects
│   ├── events/       # Domain events (TaskCreated, etc.)
│   └── services/     # State machine, authorization
├── application/      # Use cases & orchestration
│   ├── usecases/     # CreateTask, AssignTask, etc.
│   └── ports/        # Repository interfaces
├── infrastructure/   # External concerns
│   ├── database/     # SQLite setup, migrations
│   └── repositories/ # Concrete implementations
└── api/              # HTTP layer
    ├── routes/       # Express routes
    ├── controllers/  # Request handlers
    └── middleware/   # Auth, validation, errors
```

## Implementation Notes

### State Machine
- Pure function validation in domain layer (`state_machine.ts`)
- Allowed transitions:
  - `NEW → IN_PROGRESS`, `NEW → CANCELLED`
  - `IN_PROGRESS → DONE`, `IN_PROGRESS → CANCELLED`

### Authorization
- **Manager**: Can assign tasks, cancel any task, perform any transition
- **Agent**: Can only transition tasks assigned to them

### Idempotency
- Optional `Idempotency-Key` header on task creation
- Cached responses stored in `idempotency_keys` table
- Returns cached response if same key is used again

### Optimistic Locking
- `version` column incremented on every update
- `If-Match-Version` header required for assign/transition
- Returns 409 Conflict if version mismatch

### Outbox Pattern
- Events written to `task_events` table in same transaction as task update
- Poll events via `GET /v1/events`
- Event types: `TaskCreated`, `TaskAssigned`, `TaskStateChanged`

## Testing

```bash
# Run all tests
yarn test

# Watch mode
yarn test:watch
```

Tests cover:
1. Idempotent create (same key returns same response)
2. Invalid transitions return 409
3. Agent cannot complete unassigned task
4. Optimistic locking version conflict
5. Outbox events created on transitions
