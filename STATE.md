# Factory state

Estado operativo durable. Requisitos y plan: `openspec/`.
El bloque JSON es canónico; la tabla es una vista generada. No guardar secretos.

Orchestrator actual: **codex**

| Tarea | Provider | Estado | Worktree |
|---|---|---|---|

<!-- factory-state:v1 -->
```json
{
  "schema": 1,
  "orchestrator": "codex",
  "tasks": {},
  "events": []
}
```
<!-- /factory-state -->
