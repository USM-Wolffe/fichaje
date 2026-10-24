import os
from pathlib import Path
import sys

# Runs in the task worktree. Exceptions/nonzero exit block the lifecycle.
if not Path('AGENTS.md').is_file():
    raise SystemExit('Missing project instructions')
print(f"{sys.argv[1]} task={os.environ['FACTORY_TASK']} provider={os.environ['FACTORY_PROVIDER']}")
