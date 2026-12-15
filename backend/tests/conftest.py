"""Shared test setup. Supabase and the AI models are replaced by in-memory fakes, so the
tests need no network access and no real keys."""
import os

# Settings are read when the app is imported, so set them first. Empty values switch
# optional features off even if a local backend/.env has them.
os.environ.update(
    GROQ_API_KEY="test-groq-key",
    GROQ_MODEL="main-model",
    GROQ_FALLBACK_MODEL="",
    GROQ_FALLBACK_MODELS="",
    GEMINI_API_KEY="",
    GEMINI_MODEL="",
    OPENROUTER_API_KEY="",
    OPENROUTER_MODEL="",
    SUPABASE_URL="https://supabase.test",
    SUPABASE_SERVICE_ROLE_KEY="sb_secret_test",
    ADMIN_EMAILS="Admin@Example.com",
    DAILY_LIMIT_GUEST="2",
    DAILY_LIMIT_USER="3",
    ALLOWED_ORIGINS="http://localhost:3000",
    SENTRY_DSN="",
)

import io  # noqa: E402
from datetime import datetime, timedelta, timezone  # noqa: E402

import pytest  # noqa: E402
from docx import Document  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from langchain_core.language_models.fake_chat_models import FakeListChatModel  # noqa: E402

import app.main as main  # noqa: E402
from app.services import analyzer, app_settings, supabase_admin  # noqa: E402

ADMIN_ID = "aaaaaaaa-0000-4000-8000-000000000001"
USER_ID = "bbbbbbbb-0000-4000-8000-000000000002"
UNCONFIRMED_ID = "cccccccc-0000-4000-8000-000000000003"


def iso(delta: timedelta = timedelta()) -> str:
    return (datetime.now(timezone.utc) + delta).isoformat()


def auth(user_id: str) -> dict[str, str]:
    return {"Authorization": f"Bearer tok-{user_id}"}


class FakeSupabase:
    """Stands in for every function in app.services.supabase_admin."""

    def __init__(self):
        self.users = {
            ADMIN_ID: {"id": ADMIN_ID, "email": "admin@example.com",
                       "email_confirmed_at": iso(), "created_at": iso(timedelta(days=-40)),
                       "last_sign_in_at": iso(), "app_metadata": {"provider": "google"},
                       "user_metadata": {"full_name": "Admin"}},
            USER_ID: {"id": USER_ID, "email": "user@example.com",
                      "email_confirmed_at": iso(), "created_at": iso(timedelta(days=-2)),
                      "last_sign_in_at": iso(timedelta(days=-1)),
                      "app_metadata": {"provider": "email"}, "user_metadata": {}},
            # Someone who signed up with the admin's address but never confirmed it.
            UNCONFIRMED_ID: {"id": UNCONFIRMED_ID, "email": "ADMIN@example.com",
                             "email_confirmed_at": None, "created_at": iso(),
                             "last_sign_in_at": None, "app_metadata": {"provider": "email"},
                             "user_metadata": {}},
        }
        self.history = [
            {"id": "h1", "user_id": USER_ID, "kind": "analysis", "file_name": "cv.pdf",
             "result": {"ats_score": 70}, "created_at": iso()},
        ]
        self.usage: dict[str, int] = {}
        self.settings: dict = {}
        self.usage_table_missing = False
        self.settings_table_missing = False
        self.feedback: list[dict] = []
        self.feedback_table_missing = False
        self.calls: list[str] = []

    async def user_for_token(self, token):
        return self.users.get(token.removeprefix("tok-")) if token.startswith("tok-") else None

    async def list_users(self):
        return list(self.users.values())

    async def list_history_summary(self):
        return [{k: h[k] for k in ("user_id", "kind", "created_at")} for h in self.history]

    async def user_history(self, user_id, limit=100):
        return [h for h in self.history if h["user_id"] == user_id][:limit]

    async def delete_user(self, user_id):
        self.calls.append(f"delete {user_id}")
        self.users.pop(user_id, None)
        self.history = [h for h in self.history if h["user_id"] != user_id]

    async def set_banned(self, user_id, banned):
        self.calls.append(f"ban {user_id} {banned}")
        self.users[user_id]["banned_until"] = iso(timedelta(days=36500)) if banned else None
        return self.users[user_id]

    async def use_ai_credit(self, key, limit):
        if self.usage_table_missing:
            raise supabase_admin.SupabaseAdminError("function use_ai_credit not found", 404)
        if self.usage.get(key, 0) >= limit:
            return None
        self.usage[key] = self.usage.get(key, 0) + 1
        return self.usage[key]

    async def ai_credits_used(self, key):
        if self.usage_table_missing:
            raise supabase_admin.SupabaseAdminError("table ai_usage not found", 404)
        return self.usage.get(key, 0)

    async def refund_ai_credit(self, key):
        self.usage[key] = max(0, self.usage.get(key, 0) - 1)

    async def get_setting(self, key):
        return None if self.settings_table_missing else self.settings.get(key)

    async def put_setting(self, key, value):
        if self.settings_table_missing:
            raise supabase_admin.SupabaseAdminError(
                "The settings table is missing. Run supabase/settings.sql in Supabase.", 503
            )
        self.settings[key] = value


    # Like supabase/feedback.sql: one rating per person per day, newest rows first.
    async def add_feedback(self, row):
        if self.feedback_table_missing:
            raise supabase_admin.SupabaseAdminError(supabase_admin.FEEDBACK_MISSING, 503)
        today = datetime.now(timezone.utc).date().isoformat()
        if row["kind"] == "rating" and any(
            f["kind"] == "rating" and f["person_key"] == row["person_key"] and f["day"] == today
            for f in self.feedback
        ):
            return False
        self.feedback.insert(0, {**row, "day": today, "created_at": iso()})
        return True

    async def feedback_today(self, person_key, kind):
        if self.feedback_table_missing:
            raise supabase_admin.SupabaseAdminError(supabase_admin.FEEDBACK_MISSING, 503)
        today = datetime.now(timezone.utc).date().isoformat()
        return sum(
            1 for f in self.feedback
            if f["person_key"] == person_key and f["kind"] == kind and f["day"] == today
        )

    async def list_feedback(self):
        return None if self.feedback_table_missing else list(self.feedback)


@pytest.fixture
def supabase(monkeypatch):
    fake = FakeSupabase()
    for name in ("user_for_token", "list_users", "list_history_summary", "user_history",
                 "delete_user", "set_banned", "use_ai_credit", "refund_ai_credit", "ai_credits_used",
                 "get_setting", "put_setting", "add_feedback", "feedback_today", "list_feedback"):
        monkeypatch.setattr(supabase_admin, name, getattr(fake, name))
    app_settings._cache.clear()
    yield fake
    app_settings._cache.clear()


class FakeModels:
    """Replaces analyzer._llm. Each model answers `reply`, unless `failures` says to raise."""

    def __init__(self):
        self.reply = "Built a site\nLed a team\nShipped a feature"
        self.failures: dict[str, Exception] = {}
        self.tried: list[str] = []

    def __call__(self, target, temperature, max_retries=1, timeout=None):
        self.tried.append(str(target))
        failure = self.failures.get(str(target))

        class Model(FakeListChatModel):
            async def ainvoke(self, *args, **kwargs):
                if failure:
                    raise failure
                return await super().ainvoke(*args, **kwargs)

        return Model(responses=[self.reply])


@pytest.fixture
def models(monkeypatch):
    fake = FakeModels()
    monkeypatch.setattr(analyzer, "_llm", fake)
    return fake


@pytest.fixture
def client(supabase, models):
    return TestClient(main.app)


def make_docx(*lines: str) -> bytes:
    doc = Document()
    for line in lines:
        doc.add_paragraph(line)
    buf = io.BytesIO()
    doc.save(buf)
    return buf.getvalue()


@pytest.fixture
def docx_resume() -> bytes:
    return make_docx("Ali Khan", "Python developer", "Built a website")
