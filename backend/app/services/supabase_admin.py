"""Server-side calls to Supabase for the admin dashboard, using the service role key."""
from datetime import datetime, timezone
from typing import Any

import httpx

from ..config import SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL

TIMEOUT = httpx.Timeout(15.0)
PAGE_SIZE = 1000


class SupabaseAdminError(RuntimeError):
    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def configured() -> bool:
    return bool(SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)


def _service_headers() -> dict[str, str]:
    headers = {"apikey": SUPABASE_SERVICE_ROLE_KEY or ""}
    # Legacy service_role keys are JWTs and go in Authorization too. Newer secret keys
    # (sb_secret_...) must only be sent as apikey.
    if (SUPABASE_SERVICE_ROLE_KEY or "").startswith("eyJ"):
        headers["Authorization"] = f"Bearer {SUPABASE_SERVICE_ROLE_KEY}"
    return headers


async def _request(method: str, path: str, **kwargs) -> httpx.Response:
    try:
        async with httpx.AsyncClient(base_url=SUPABASE_URL or "", timeout=TIMEOUT) as client:
            return await client.request(method, path, **kwargs)
    except httpx.HTTPError as exc:
        raise SupabaseAdminError(f"Could not reach Supabase ({type(exc).__name__}).") from exc


def _check(response: httpx.Response, action: str) -> None:
    if response.status_code >= 400:
        detail = response.text[:200]
        raise SupabaseAdminError(f"Supabase refused to {action} ({response.status_code}): {detail}")


async def user_for_token(access_token: str) -> dict[str, Any] | None:
    """The user a login token belongs to, or None if the token is invalid or expired."""
    response = await _request(
        "GET",
        "/auth/v1/user",
        headers={"apikey": SUPABASE_SERVICE_ROLE_KEY or "", "Authorization": f"Bearer {access_token}"},
    )
    if response.status_code in (401, 403):
        return None
    _check(response, "check the login")
    return response.json()


async def list_users() -> list[dict[str, Any]]:
    users: list[dict[str, Any]] = []
    page = 1
    while True:
        response = await _request(
            "GET",
            "/auth/v1/admin/users",
            params={"page": page, "per_page": PAGE_SIZE},
            headers=_service_headers(),
        )
        _check(response, "list users")
        batch = response.json().get("users", [])
        users.extend(batch)
        if len(batch) < PAGE_SIZE:
            return users
        page += 1


async def list_history_summary() -> list[dict[str, Any]]:
    """user_id, kind and created_at of every saved result (no result contents)."""
    rows: list[dict[str, Any]] = []
    offset = 0
    while True:
        response = await _request(
            "GET",
            "/rest/v1/history",
            params={
                "select": "user_id,kind,created_at",
                "order": "created_at.desc",
                "limit": PAGE_SIZE,
                "offset": offset,
            },
            headers=_service_headers(),
        )
        if response.status_code == 404:
            return []  # history table not created yet
        _check(response, "read history")
        batch = response.json()
        rows.extend(batch)
        if len(batch) < PAGE_SIZE:
            return rows
        offset += PAGE_SIZE


async def user_history(user_id: str, limit: int = 100) -> list[dict[str, Any]]:
    response = await _request(
        "GET",
        "/rest/v1/history",
        params={
            "select": "id,kind,file_name,result,created_at",
            "user_id": f"eq.{user_id}",
            "order": "created_at.desc",
            "limit": limit,
        },
        headers=_service_headers(),
    )
    if response.status_code == 404:
        return []
    _check(response, "read this user's history")
    return response.json()


async def delete_user(user_id: str) -> None:
    response = await _request("DELETE", f"/auth/v1/admin/users/{user_id}", headers=_service_headers())
    _check(response, "delete the user")


async def set_banned(user_id: str, banned: bool) -> dict[str, Any]:
    # Supabase has no permanent ban, so "blocked" is a ban of about 100 years.
    response = await _request(
        "PUT",
        f"/auth/v1/admin/users/{user_id}",
        json={"ban_duration": "876000h" if banned else "none"},
        headers=_service_headers(),
    )
    _check(response, "block the user" if banned else "unblock the user")
    return response.json()


async def use_ai_credit(key: str, limit: int) -> int | None:
    """Count one AI request (supabase/usage.sql). None means the limit was already reached."""
    response = await _request(
        "POST",
        "/rest/v1/rpc/use_ai_credit",
        json={"p_key": key, "p_limit": limit},
        headers=_service_headers(),
    )
    _check(response, "count the AI request")
    return response.json()


async def refund_ai_credit(key: str) -> None:
    response = await _request(
        "POST",
        "/rest/v1/rpc/refund_ai_credit",
        json={"p_key": key},
        headers=_service_headers(),
    )
    _check(response, "give back the AI request")


async def ai_credits_used(key: str) -> int:
    """AI requests counted for this key today (UTC), as in use_ai_credit. 0 if none yet."""
    today = datetime.now(timezone.utc).date().isoformat()
    response = await _request(
        "GET",
        "/rest/v1/ai_usage",
        params={"select": "count", "key": f"eq.{key}", "day": f"eq.{today}"},
        headers=_service_headers(),
    )
    _check(response, "read today's AI requests")
    rows = response.json()
    return int(rows[0]["count"]) if rows else 0


async def get_setting(key: str):
    """A value from app_settings (supabase/settings.sql), or None if unset or no table."""
    response = await _request(
        "GET",
        "/rest/v1/app_settings",
        params={"select": "value", "key": f"eq.{key}"},
        headers=_service_headers(),
    )
    if response.status_code == 404:
        return None
    _check(response, "read settings")
    rows = response.json()
    return rows[0]["value"] if rows else None


async def put_setting(key: str, value) -> None:
    response = await _request(
        "POST",
        "/rest/v1/app_settings",
        json={"key": key, "value": value, "updated_at": datetime.now(timezone.utc).isoformat()},
        headers={**_service_headers(), "Prefer": "resolution=merge-duplicates"},
    )
    if response.status_code == 404:
        raise SupabaseAdminError(
            "The settings table is missing. Run supabase/settings.sql in Supabase.", 503
        )
    _check(response, "save settings")


# --- Feedback (supabase/feedback.sql) ---

FEEDBACK_MISSING = "Feedback is not set up yet. Run supabase/feedback.sql in Supabase."


async def add_feedback(row: dict[str, Any]) -> bool:
    """Save one feedback row. False when it breaks the one-rating-a-day rule."""
    response = await _request(
        "POST",
        "/rest/v1/feedback",
        json=row,
        headers={**_service_headers(), "Prefer": "return=minimal"},
    )
    if response.status_code == 404:
        raise SupabaseAdminError(FEEDBACK_MISSING, 503)
    if response.status_code == 409:
        return False
    _check(response, "save the feedback")
    return True


async def feedback_today(person_key: str, kind: str) -> int:
    """How many feedback rows of this kind the person sent today (UTC)."""
    today = datetime.now(timezone.utc).date().isoformat()
    response = await _request(
        "GET",
        "/rest/v1/feedback",
        params={
            "select": "id",
            "person_key": f"eq.{person_key}",
            "kind": f"eq.{kind}",
            "day": f"eq.{today}",
        },
        headers=_service_headers(),
    )
    if response.status_code == 404:
        raise SupabaseAdminError(FEEDBACK_MISSING, 503)
    _check(response, "read today's feedback")
    return len(response.json())


async def list_feedback() -> list[dict[str, Any]] | None:
    """Every feedback row, newest first, or None if feedback.sql hasn't been run."""
    rows: list[dict[str, Any]] = []
    offset = 0
    while True:
        response = await _request(
            "GET",
            "/rest/v1/feedback",
            params={
                "select": "kind,rating,comment,tool,helpful,platform,user_id,person_key,created_at",
                "order": "created_at.desc",
                "limit": PAGE_SIZE,
                "offset": offset,
            },
            headers=_service_headers(),
        )
        if response.status_code == 404:
            return None
        _check(response, "read feedback")
        batch = response.json()
        rows.extend(batch)
        if len(batch) < PAGE_SIZE:
            return rows
        offset += PAGE_SIZE
