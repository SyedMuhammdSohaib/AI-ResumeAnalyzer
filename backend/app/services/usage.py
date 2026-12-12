"""Daily AI request limits per person, counted in Supabase (supabase/usage.sql)."""
import hashlib
import hmac
import logging
from dataclasses import dataclass

from fastapi import HTTPException, Request

from ..config import ADMIN_EMAILS, DAILY_LIMIT_GUEST, DAILY_LIMIT_USER, SUPABASE_SERVICE_ROLE_KEY
from . import supabase_admin

logger = logging.getLogger("resume-analyzer")


@dataclass(frozen=True)
class Quota:
    key: str
    limit: int
    guest: bool


def _client_ip(request: Request) -> str:
    # Vercel sets these itself and doesn't pass on values sent by the visitor, so they can't
    # be faked to get around the daily limit. x-vercel-forwarded-for survives other proxies.
    forwarded = request.headers.get("x-vercel-forwarded-for") or request.headers.get(
        "x-forwarded-for", ""
    )
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _guest_key(request: Request) -> str:
    # A keyed hash, so stored values can't be turned back into IP addresses.
    secret = (SUPABASE_SERVICE_ROLE_KEY or "").encode()
    digest = hmac.new(secret, _client_ip(request).encode(), hashlib.sha256).hexdigest()
    return f"ip:{digest[:32]}"


async def _quota_for(request: Request) -> Quota | None:
    """Who is asking and their limit, or None when they have no limit."""
    authorization = request.headers.get("authorization", "")
    if authorization.lower().startswith("bearer "):
        try:
            user = await supabase_admin.user_for_token(authorization[7:].strip())
        except supabase_admin.SupabaseAdminError as exc:
            logger.warning("Could not check the login for the daily limit: %s", exc.message)
            user = None
        if user:
            email = (user.get("email") or "").lower()
            if user.get("email_confirmed_at") and email in ADMIN_EMAILS:
                return None
            if not DAILY_LIMIT_USER:
                return None
            return Quota(f"user:{user['id']}", DAILY_LIMIT_USER, guest=False)
    if not DAILY_LIMIT_GUEST:
        return None
    return Quota(_guest_key(request), DAILY_LIMIT_GUEST, guest=True)


def _limit_message(quota: Quota) -> str:
    if quota.guest:
        extra = (
            f" Log in for {DAILY_LIMIT_USER} a day, or come back tomorrow."
            if DAILY_LIMIT_USER > DAILY_LIMIT_GUEST
            else " Please come back tomorrow."
        )
        return f"You've used today's {quota.limit} free AI requests.{extra}"
    return (
        f"You've used your {quota.limit} AI requests for today. "
        "They reset at midnight UTC."
    )


async def reserve(request: Request) -> Quota | None:
    """Count one AI request, or raise 429 if the daily limit is reached.

    Limits are skipped (with a warning) when Supabase isn't configured or usage.sql hasn't
    been run, so the app keeps working before setup is finished.
    """
    if not supabase_admin.configured():
        return None
    quota = await _quota_for(request)
    if quota is None:
        return None
    try:
        count = await supabase_admin.use_ai_credit(quota.key, quota.limit)
    except supabase_admin.SupabaseAdminError as exc:
        logger.warning("Daily limit not checked: %s", exc.message)
        return None
    if count is None:
        raise HTTPException(status_code=429, detail=_limit_message(quota))
    return quota


async def refund(quota: Quota | None) -> None:
    if quota is None:
        return
    try:
        await supabase_admin.refund_ai_credit(quota.key)
    except supabase_admin.SupabaseAdminError as exc:
        logger.warning("Could not give back a daily request: %s", exc.message)


async def today(request: Request) -> dict[str, int | bool | None]:
    """Today's AI requests for whoever is asking, without counting one.

    limit is None when they have no limit (admins, or limits turned off). used and
    remaining are None when the count can't be read (Supabase or usage.sql not set up).
    """
    if not supabase_admin.configured():
        return {"limit": None, "used": None, "remaining": None, "guest": True}
    quota = await _quota_for(request)
    if quota is None:
        guest = not request.headers.get("authorization", "").lower().startswith("bearer ")
        return {"limit": None, "used": None, "remaining": None, "guest": guest}
    try:
        used = await supabase_admin.ai_credits_used(quota.key)
    except supabase_admin.SupabaseAdminError as exc:
        logger.warning("Could not read today's AI requests: %s", exc.message)
        return {"limit": quota.limit, "used": None, "remaining": None, "guest": quota.guest}
    return {
        "limit": quota.limit,
        "used": used,
        "remaining": max(quota.limit - used, 0),
        "guest": quota.guest,
    }
