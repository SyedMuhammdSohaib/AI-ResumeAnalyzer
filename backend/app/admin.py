"""Admin dashboard API. Every route requires a logged-in user whose email is in ADMIN_EMAILS."""
import logging
from collections import Counter
from datetime import datetime, timedelta, timezone
from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel

from .config import ADMIN_EMAILS
from .schemas import FeedbackComment, FeedbackSummary, ToolFeedback
from .services import app_settings, supabase_admin
from .services.analyzer import (
    MODEL_ORDER_SETTING,
    apply_model_order,
    check_models,
    configured_targets,
)

logger = logging.getLogger("resume-analyzer")
router = APIRouter(prefix="/admin", tags=["admin"])

SIGNUP_CHART_DAYS = 30


class AdminUser(BaseModel):
    id: str
    email: str | None
    name: str | None
    provider: str
    created_at: str
    last_sign_in_at: str | None
    confirmed: bool
    blocked: bool
    results: int
    last_result_at: str | None


class DayCount(BaseModel):
    date: str
    count: int


class AdminStats(BaseModel):
    total_users: int
    new_7d: int
    new_30d: int
    active_7d: int
    blocked: int
    total_results: int
    results_by_kind: dict[str, int]
    providers: dict[str, int]
    signups_by_day: list[DayCount]


class AdminOverview(BaseModel):
    generated_at: str
    stats: AdminStats
    users: list[AdminUser]


class BlockRequest(BaseModel):
    blocked: bool


def _error(exc: supabase_admin.SupabaseAdminError) -> HTTPException:
    logger.error("Admin Supabase call failed: %s", exc.message)
    return HTTPException(status_code=exc.status_code, detail=exc.message)


def _parse(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


async def _logged_in_user(authorization: str | None) -> dict[str, Any] | None:
    if not authorization or not authorization.lower().startswith("bearer "):
        return None
    try:
        return await supabase_admin.user_for_token(authorization[7:].strip())
    except supabase_admin.SupabaseAdminError as exc:
        raise _error(exc)


def _is_admin(user: dict[str, Any] | None) -> bool:
    # A confirmed email is required, so nobody can claim an admin address they don't own.
    return bool(
        user
        and user.get("email_confirmed_at")
        and (user.get("email") or "").lower() in ADMIN_EMAILS
    )


async def require_admin(authorization: str | None = Header(default=None)) -> dict[str, Any]:
    if not supabase_admin.configured() or not ADMIN_EMAILS:
        raise HTTPException(
            status_code=503,
            detail="The admin dashboard is not set up. Add SUPABASE_URL, "
            "SUPABASE_SERVICE_ROLE_KEY and ADMIN_EMAILS to the backend.",
        )
    user = await _logged_in_user(authorization)
    if not user:
        raise HTTPException(status_code=401, detail="Please log in again.")
    if not _is_admin(user):
        raise HTTPException(status_code=403, detail="This account is not an admin.")
    return user


@router.get("/me")
async def me(authorization: str | None = Header(default=None)) -> dict[str, bool]:
    """Whether the logged-in user is an admin. Never errors, so the UI can always ask."""
    if not supabase_admin.configured() or not ADMIN_EMAILS:
        return {"admin": False}
    try:
        return {"admin": _is_admin(await _logged_in_user(authorization))}
    except HTTPException:
        return {"admin": False}


def _to_admin_user(user: dict[str, Any], results: Counter, last_result: dict, now: datetime):
    meta = user.get("user_metadata") or {}
    banned_until = _parse(user.get("banned_until"))
    return AdminUser(
        id=user["id"],
        email=user.get("email"),
        name=meta.get("full_name") or meta.get("name"),
        provider=(user.get("app_metadata") or {}).get("provider") or "email",
        created_at=user.get("created_at") or "",
        last_sign_in_at=user.get("last_sign_in_at"),
        confirmed=bool(user.get("email_confirmed_at")),
        blocked=bool(banned_until and banned_until > now),
        results=results.get(user["id"], 0),
        last_result_at=last_result.get(user["id"]),
    )


@router.get("/overview", response_model=AdminOverview)
async def overview(_: dict = Depends(require_admin)) -> AdminOverview:
    try:
        raw_users = await supabase_admin.list_users()
        history = await supabase_admin.list_history_summary()
    except supabase_admin.SupabaseAdminError as exc:
        raise _error(exc)

    now = datetime.now(timezone.utc)
    results = Counter(row["user_id"] for row in history)
    last_result: dict[str, str] = {}
    for row in history:  # newest first
        last_result.setdefault(row["user_id"], row["created_at"])

    users = [_to_admin_user(u, results, last_result, now) for u in raw_users]
    users.sort(key=lambda u: u.created_at, reverse=True)

    def since(days: int, field: str) -> int:
        cutoff = now - timedelta(days=days)
        return sum(1 for u in users if (d := _parse(getattr(u, field))) and d >= cutoff)

    today = now.date()
    signups = Counter(d.date() for u in users if (d := _parse(u.created_at)))
    days = [today - timedelta(days=i) for i in range(SIGNUP_CHART_DAYS - 1, -1, -1)]

    stats = AdminStats(
        total_users=len(users),
        new_7d=since(7, "created_at"),
        new_30d=since(30, "created_at"),
        active_7d=since(7, "last_sign_in_at"),
        blocked=sum(u.blocked for u in users),
        total_results=len(history),
        results_by_kind=dict(Counter(row["kind"] for row in history)),
        providers=dict(Counter(u.provider for u in users)),
        signups_by_day=[DayCount(date=d.isoformat(), count=signups.get(d, 0)) for d in days],
    )
    return AdminOverview(generated_at=now.isoformat(), stats=stats, users=users)


@router.get("/users/{user_id}/history")
async def history(user_id: UUID, _: dict = Depends(require_admin)) -> list[dict[str, Any]]:
    try:
        return await supabase_admin.user_history(str(user_id))
    except supabase_admin.SupabaseAdminError as exc:
        raise _error(exc)


def _not_self(user_id: UUID, admin: dict[str, Any]) -> None:
    if str(user_id) == admin.get("id"):
        raise HTTPException(status_code=400, detail="You can't do this to your own admin account.")


@router.post("/users/{user_id}/block")
async def block(
    user_id: UUID, body: BlockRequest, admin: dict = Depends(require_admin)
) -> dict[str, bool]:
    _not_self(user_id, admin)
    try:
        await supabase_admin.set_banned(str(user_id), body.blocked)
    except supabase_admin.SupabaseAdminError as exc:
        raise _error(exc)
    logger.info("Admin %s set blocked=%s for user %s", admin.get("email"), body.blocked, user_id)
    return {"blocked": body.blocked}


@router.delete("/users/{user_id}")
async def delete(user_id: UUID, admin: dict = Depends(require_admin)) -> dict[str, bool]:
    _not_self(user_id, admin)
    try:
        await supabase_admin.delete_user(str(user_id))
    except supabase_admin.SupabaseAdminError as exc:
        raise _error(exc)
    logger.info("Admin %s deleted user %s", admin.get("email"), user_id)
    return {"deleted": True}


class ModelUsage(BaseModel):
    requests_limit: int
    requests_remaining: int
    requests_reset: str
    tokens_limit: int
    tokens_remaining: int
    tokens_reset: str


class ModelCheck(BaseModel):
    id: str
    provider: str
    model: str
    enabled: bool
    status: str  # "ok", "limited" or "error"
    message: str
    seconds: float
    usage: ModelUsage | None = None


class ModelEntry(BaseModel):
    id: str
    provider: str
    model: str
    enabled: bool


class ModelSettings(BaseModel):
    models: list[ModelEntry]
    customized: bool


class ModelOrderRequest(BaseModel):
    order: list[str]
    disabled: list[str] = []


async def _model_settings() -> ModelSettings:
    try:
        configured = configured_targets()
    except RuntimeError as exc:  # e.g. GROQ_API_KEY or GROQ_MODEL missing
        raise HTTPException(status_code=503, detail=str(exc))
    saved = await app_settings.get(MODEL_ORDER_SETTING)
    active = apply_model_order(configured, saved)
    ordered = active + [t for t in configured if t not in active]
    return ModelSettings(
        models=[
            ModelEntry(id=str(t), provider=t.provider, model=t.model, enabled=t in active)
            for t in ordered
        ],
        customized=bool(saved),
    )


@router.get("/models", response_model=ModelSettings)
async def models(_: dict = Depends(require_admin)) -> ModelSettings:
    """The AI models the app uses, in order, as set in the environment and by admins."""
    return await _model_settings()


@router.put("/models", response_model=ModelSettings)
async def save_models(
    body: ModelOrderRequest, admin: dict = Depends(require_admin)
) -> ModelSettings:
    """Change which model is tried first (and next), or turn models off, without a redeploy."""
    try:
        known = {str(t) for t in configured_targets()}
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    unknown = [i for i in body.order + body.disabled if i not in known]
    if unknown:
        raise HTTPException(status_code=422, detail=f"Unknown models: {', '.join(unknown)}")
    if known and known <= set(body.disabled):
        raise HTTPException(status_code=422, detail="Keep at least one model turned on.")
    try:
        await app_settings.put(
            MODEL_ORDER_SETTING, {"order": body.order, "disabled": sorted(set(body.disabled))}
        )
    except supabase_admin.SupabaseAdminError as exc:
        raise _error(exc)
    logger.info(
        "Admin %s set the model order to %s (off: %s)",
        admin.get("email"),
        body.order,
        body.disabled,
    )
    return await _model_settings()


@router.post("/models/check", response_model=list[ModelCheck])
async def models_check(_: dict = Depends(require_admin)) -> list[ModelCheck]:
    """Ask every configured AI model a one-word question, to see which ones work."""
    try:
        return [ModelCheck(**row) for row in await check_models()]
    except RuntimeError as exc:  # e.g. GROQ_API_KEY or GROQ_MODEL missing
        raise HTTPException(status_code=503, detail=str(exc))


# Tools in the order the apps list them, so the dashboard reads the same way.
FEEDBACK_TOOLS = (
    "analysis", "auto_improve", "bullet_rewriter", "roadmap", "interview", "cover_letter"
)
RECENT_COMMENTS = 20


def summarize_feedback(rows: list[dict[str, Any]] | None) -> FeedbackSummary:
    """Ratings, recent comments and thumbs per tool. rows are newest first."""
    if rows is None:
        return FeedbackSummary(
            set_up=False, average_rating=None, ratings=0, people=0,
            stars={n: 0 for n in range(1, 6)}, comments=[], tools=[],
        )
    ratings = [r for r in rows if r.get("kind") == "rating" and r.get("rating")]
    stars = Counter(int(r["rating"]) for r in ratings)
    comments = [
        FeedbackComment(
            rating=int(r["rating"]),
            comment=r["comment"],
            platform=r.get("platform") or "",
            created_at=r.get("created_at") or "",
            account=bool(r.get("user_id")),
        )
        for r in ratings
        if (r.get("comment") or "").strip()
    ][:RECENT_COMMENTS]
    votes = Counter(
        (r.get("tool"), bool(r.get("helpful"))) for r in rows if r.get("kind") == "helpful"
    )
    return FeedbackSummary(
        set_up=True,
        average_rating=round(sum(stars[n] * n for n in stars) / len(ratings), 2)
        if ratings
        else None,
        ratings=len(ratings),
        people=len({r.get("person_key") for r in rows if r.get("person_key")}),
        stars={n: stars.get(n, 0) for n in range(1, 6)},
        comments=comments,
        tools=[
            ToolFeedback(tool=tool, up=votes[(tool, True)], down=votes[(tool, False)])
            for tool in FEEDBACK_TOOLS
        ],
    )


@router.get("/feedback", response_model=FeedbackSummary)
async def feedback(_: dict = Depends(require_admin)) -> FeedbackSummary:
    """App ratings, recent comments and "Was this helpful?" votes per tool."""
    try:
        return summarize_feedback(await supabase_admin.list_feedback())
    except supabase_admin.SupabaseAdminError as exc:
        raise _error(exc)
