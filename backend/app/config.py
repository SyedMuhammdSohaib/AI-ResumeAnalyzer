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

# Admin dashboard (optional). The service role key reads every user's data, so it must
# only ever be set on the backend, never in the frontend.
SUPABASE_URL: str | None = (_clean(os.getenv("SUPABASE_URL")) or "").rstrip("/") or None
SUPABASE_SERVICE_ROLE_KEY: str | None = _clean(os.getenv("SUPABASE_SERVICE_ROLE_KEY"))
ADMIN_EMAILS: set[str] = {
    email.strip().lower()
    for email in os.getenv("ADMIN_EMAILS", "").split(",")
    if email.strip()
}

MAX_FILE_SIZE_MB = 5
MAX_FILE_SIZE = MAX_FILE_SIZE_MB * 1024 * 1024

# Comma-separated list of allowed frontend origins for CORS.
# Example: "https://my-app.vercel.app,http://localhost:3000"
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("ALLOWED_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]
