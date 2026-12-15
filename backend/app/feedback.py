"""In-app feedback: app ratings and "Was this helpful?" votes (supabase/feedback.sql).

Guests can send feedback too. Like the daily AI limit, they are told apart by a keyed hash
of their IP address, never the address itself. A vote stores only the tool's name and the
thumb, never the result or the resume.
"""
import logging

from fastapi import APIRouter, HTTPException, Request

from .schemas import FeedbackSaved, HelpfulRequest, RatingRequest
from .services import supabase_admin, usage

logger = logging.getLogger("resume-analyzer")
router = APIRouter(prefix="/feedback", tags=["feedback"])

# "Was this helpful?" votes per person per day, so one person can't flood the numbers.
MAX_VOTES_A_DAY = 30

NOT_SET_UP = "Feedback is not set up on this server."
ALREADY_RATED = "You've already rated the app today. Thank you!"
TOO_MANY_VOTES = "Thanks! That's a lot of feedback for one day. Please try again tomorrow."


async def _who(request: Request) -> tuple[str, str | None]:
    """(person_key, user_id) of whoever is sending. Guests and expired logins: by IP hash."""
    authorization = request.headers.get("authorization", "")
    if authorization.lower().startswith("bearer "):
        try:
            user = await supabase_admin.user_for_token(authorization[7:].strip())
        except supabase_admin.SupabaseAdminError as exc:
            logger.warning("Could not check the login for feedback: %s", exc.message)
            user = None
        if user:
            return f"user:{user['id']}", user["id"]
    return usage.guest_key(request), None


def _error(exc: supabase_admin.SupabaseAdminError) -> HTTPException:
    # A missing table is a setup step, not a bug: a warning, not an error report.
    (logger.warning if exc.status_code == 503 else logger.error)(
        "Feedback not saved: %s", exc.message
    )
    return HTTPException(status_code=exc.status_code, detail=exc.message)


def _require_supabase() -> None:
    if not supabase_admin.configured():
        raise HTTPException(status_code=503, detail=NOT_SET_UP)


@router.post("/rating", response_model=FeedbackSaved, status_code=201)
async def rate_app(body: RatingRequest, request: Request) -> FeedbackSaved:
    """1-5 stars and an optional comment. One per person per day."""
    _require_supabase()
    person_key, user_id = await _who(request)
    comment = (body.comment or "").strip() or None
    row = {
        "kind": "rating",
        "rating": body.rating,
        "comment": comment,
        "platform": body.platform,
        "user_id": user_id,
        "person_key": person_key,
    }
    try:
        saved = await supabase_admin.add_feedback(row)
    except supabase_admin.SupabaseAdminError as exc:
        raise _error(exc)
    if not saved:
        raise HTTPException(status_code=409, detail=ALREADY_RATED)
    return FeedbackSaved(saved=True)


@router.post("/helpful", response_model=FeedbackSaved, status_code=201)
async def vote(body: HelpfulRequest, request: Request) -> FeedbackSaved:
    """Thumbs up or down on a tool's result. Only the tool's name is stored."""
    _require_supabase()
    person_key, user_id = await _who(request)
    try:
        if await supabase_admin.feedback_today(person_key, "helpful") >= MAX_VOTES_A_DAY:
            raise HTTPException(status_code=429, detail=TOO_MANY_VOTES)
        await supabase_admin.add_feedback(
            {
                "kind": "helpful",
                "tool": body.tool,
                "helpful": body.helpful,
                "platform": body.platform,
                "user_id": user_id,
                "person_key": person_key,
            }
        )
    except supabase_admin.SupabaseAdminError as exc:
        raise _error(exc)
    return FeedbackSaved(saved=True)
