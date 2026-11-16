"""Interface profiles: how the agent adapts its interfaces to the customer (idea and values
from the LLM benchmark, table ui_profiles of its test database).

The page sends the profile chosen by the customer with every message (useAgentContext,
description PROFILE_CONTEXT); ag-ui-langgraph places it in state["ag-ui"]["context"].
"""

import json

# Description of the context entry sent by the page (frontend/src/features/uiProfile/)
PROFILE_CONTEXT = "ui_profile"
DEFAULT_PROFILE = "standard"

PROFILES = {
    "standard": {"label": "Standard", "max_components": 6, "vocabulary": "standard", "charts": "full"},
    "senior": {"label": "Senior (simplifié)", "max_components": 3, "vocabulary": "simple_no_jargon", "charts": "simple"},
    "compact": {"label": "Compact (utilisateur avancé)", "max_components": 10, "vocabulary": "technical", "charts": "full"},
}


def profile_from_state(state: dict) -> str:
    """Return the profile id chosen on the page, or the default one.

    Only the known ids are accepted: the value comes from the page and is never
    copied as such into the prompt.
    """
    for entry in (state.get("ag-ui") or {}).get("context") or []:
        description = entry.get("description") if isinstance(entry, dict) else getattr(entry, "description", None)
        value = entry.get("value") if isinstance(entry, dict) else getattr(entry, "value", None)
        if description != PROFILE_CONTEXT or not isinstance(value, str):
            continue
        try:
            value = json.loads(value)
        except json.JSONDecodeError:
            pass
        if value in PROFILES:
            return value
    return DEFAULT_PROFILE


def profile_rules(profile_id: str) -> str:
    """Rules of the profile, written as in the benchmark (build_system_prompt)."""
    profile = PROFILES.get(profile_id, PROFILES[DEFAULT_PROFILE])
    return (
        f"profil {profile['label']} : {profile['max_components']} composants maximum par écran ; "
        f"vocabulaire {profile['vocabulary']} ; graphiques {profile['charts']}."
    )
