import os
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")

# AI provider settings — always come from the environment, never hardcoded.
def _clean(value: str | None) -> str | None:
    """Strip whitespace and wrapping quotes often pasted into hosting dashboards."""
    if value is None:
        return None
    return value.strip().strip("'\"").strip() or None


GROQ_API_KEY: str | None = _clean(os.getenv("GROQ_API_KEY"))
GROQ_MODEL: str | None = _clean(os.getenv("GROQ_MODEL"))
# Optional second model, used when GROQ_MODEL hits its rate limit. Groq counts free-tier
# limits per model, so a fallback roughly doubles the free usage.
GROQ_FALLBACK_MODEL: str | None = _clean(os.getenv("GROQ_FALLBACK_MODEL"))


def _list(name: str) -> list[str]:
    return [item.strip() for item in os.getenv(name, "").split(",") if item.strip()]


# More Groq models to try, in order, after GROQ_MODEL and GROQ_FALLBACK_MODEL.
GROQ_FALLBACK_MODELS: list[str] = _list("GROQ_FALLBACK_MODELS")

# Optional last-resort providers, tried only after every Groq model is rate limited.
GEMINI_API_KEY: str | None = _clean(os.getenv("GEMINI_API_KEY"))
GEMINI_MODEL: str | None = _clean(os.getenv("GEMINI_MODEL"))
OPENROUTER_API_KEY: str | None = _clean(os.getenv("OPENROUTER_API_KEY"))
OPENROUTER_MODEL: str | None = _clean(os.getenv("OPENROUTER_MODEL"))

# Admin dashboard (optional). The service role key reads every user's data, so it must
# only ever be set on the backend, never in the frontend.
SUPABASE_URL: str | None = (_clean(os.getenv("SUPABASE_URL")) or "").rstrip("/") or None
SUPABASE_SERVICE_ROLE_KEY: str | None = _clean(os.getenv("SUPABASE_SERVICE_ROLE_KEY"))
ADMIN_EMAILS: set[str] = {
    email.strip().lower()
    for email in os.getenv("ADMIN_EMAILS", "").split(",")
    if email.strip()
}



def _int(name: str, default: int) -> int:
    try:
        return max(0, int(os.getenv(name, str(default))))
    except ValueError:
        return default


# AI requests allowed per person per day (UTC); 0 turns the limit off. Needs the Supabase
# settings above and supabase/usage.sql. Admins have no limit.
DAILY_LIMIT_GUEST = _int("DAILY_LIMIT_GUEST", 5)
DAILY_LIMIT_USER = _int("DAILY_LIMIT_USER", 20)

# Error reports (optional): the DSN of a Sentry project. Empty = nothing is sent.
SENTRY_DSN: str | None = _clean(os.getenv("SENTRY_DSN"))

MAX_FILE_SIZE_MB = 5
MAX_FILE_SIZE = MAX_FILE_SIZE_MB * 1024 * 1024

# Comma-separated list of allowed frontend origins for CORS.
# Example: "https://my-app.vercel.app,http://localhost:3000"
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]
