import json
import os
import sys
import tempfile

payload = json.load(sys.stdin)
agent_id = payload.get("agent_id", "unknown")
marker = os.path.join(tempfile.gettempdir(), f"claude-frontend-docs-notified-{agent_id}")

# SubagentStop fires again after frontend-coder's follow-up turn (the one where
# it acts on this reminder) ends too. Without this marker the reminder would
# re-fire on that follow-up stop as well, forcing another turn, forever.
if os.path.exists(marker):
    sys.exit(0)

open(marker, "w").close()

print(json.dumps({
    "hookSpecificOutput": {
        "hookEventName": "SubagentStop",
        "additionalContext": (
            "El subagente frontend-coder acaba de terminar. Invoca el subagente "
            "frontend-docs (Agent tool, subagent_type: frontend-docs) para regenerar "
            "mobile/docs/ARCHITECTURE.md y que refleje el estado actual del codigo. "
            "Este es el unico recordatorio para esta ejecucion - no hace falta "
            "ninguna accion mas sobre esto despues de invocarlo."
        ),
    }
}))
