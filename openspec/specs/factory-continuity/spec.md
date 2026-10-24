# Factory continuity

## Purpose
Preserve project continuity across coding assistants without depending on chat memory.

## Requirements

### Requirement: Durable task ownership
The factory SHALL preserve the task branch, worktree and notes when its provider changes.

#### Scenario: Resume with another provider
- **WHEN** an active task is handed from Codex to Claude
- **THEN** the same worktree and outstanding changes remain available with a durable handoff packet
