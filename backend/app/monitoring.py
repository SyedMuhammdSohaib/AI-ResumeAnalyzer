"""Error reports to Sentry. Optional: nothing is sent unless SENTRY_DSN is set.

Only errors are sent (no performance tracing, no logs, no profiling), and never
personal data: no resume files or text, no job descriptions, no emails, no login
tokens, no user ids. Three layers make sure of that:

1. ``data_collection`` turns off what the SDK would collect by itself: user info,
   cookies, headers, query strings, request/response bodies, AI prompts and answers,
   and the variables inside functions (which can hold resume text).
2. Only WARNING and ERROR logs become breadcrumbs. INFO logs carry the uploaded file
   name, which is often the person's name.
3. ``scrub_event`` / ``scrub_breadcrumb`` run on everything before it leaves the
   server: they drop the request and user, drop exception messages (only the type and
   the place in the code are sent), and mask emails, file names and keys in log
   messages, then cut them short.
"""

import logging
import os
import re
from typing import Any
from urllib.parse import urlsplit, urlunsplit

from .config import SENTRY_DSN

MAX_TEXT = 160

_EMAIL = re.compile(r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
# Uploaded files: "Ali_Khan_CV.pdf", "Ali Khan CV.docx" (with up to 3 capitalised words
# before the last part, since names often have spaces).
_FILE_NAME = re.compile(
    r"(?:\b[A-Z0-9][^\s/\\:'\"()]*\s){0,3}[^\s/\\:'\"()]{1,80}\.(?i:pdf|docx?)\b"
)
# API keys and login tokens: Groq, OpenAI/OpenRouter, Google, Supabase, JWTs, Bearer.
_SECRET = re.compile(
    r"\b(?:gsk_|sk-|sk_|AIza|sb_secret_|sb_publishable_)[\w-]{8,}"
    r"|\beyJ[\w-]+\.[\w-]+\.[\w-]+"
    r"|\bBearer\s+[\w.-]+",
)


# Some AI errors carry the model's own answer after this word, and it can quote the resume.
_AI_ANSWER = re.compile(r"failed_generation.*", re.I | re.S)


def scrub_text(text: str) -> str:
    """Mask emails, file names and keys, then keep at most MAX_TEXT characters.

    The cap keeps an error message to its first sentence or two: enough to see what went
    wrong, too short for a resume or an AI answer quoting one.
    """
    text = _AI_ANSWER.sub("failed_generation [removed]", text)
    text = _SECRET.sub("[key]", text)
    text = _EMAIL.sub("[email]", text)
    text = _FILE_NAME.sub("[file]", text)
    if len(text) > MAX_TEXT:
        text = text[:MAX_TEXT] + "…"
    return text


def _scrub(value: Any) -> Any:
    if isinstance(value, str):
        return scrub_text(value)
    if isinstance(value, list):
        return [_scrub(item) for item in value]
    if isinstance(value, dict):
        return {key: _scrub(item) for key, item in value.items()}
    return value


def _without_query(url: Any) -> Any:
    if not isinstance(url, str):
        return url
    parts = urlsplit(url)
    return urlunsplit((parts.scheme, parts.netloc, parts.path, "", ""))


def scrub_breadcrumb(crumb: dict, _hint: Any = None) -> dict:
    """Keep what happened (method, address without query, status), nothing typed in."""
    if "message" in crumb:
        crumb["message"] = _scrub(crumb["message"])
    data = crumb.get("data")
    if isinstance(data, dict):
        kept = {
            key: value
            for key, value in data.items()
            if key in ("method", "status_code", "reason", "url", "http.method")
        }
        if "url" in kept:
            kept["url"] = _without_query(kept["url"])
        crumb["data"] = _scrub(kept)
    return crumb


def scrub_event(event: dict, _hint: Any = None) -> dict:
    """Remove the request and user, and mask every message, before sending."""
    event.pop("user", None)
    event.pop("extra", None)
    event.pop("server_name", None)

    request = event.get("request")
    if isinstance(request, dict):
        # The method and path are enough to find the endpoint.
        event["request"] = {
            key: value
            for key, value in {
                "method": request.get("method"),
                "url": _without_query(request.get("url")),
            }.items()
            if value
        }

    exceptions = (event.get("exception") or {}).get("values") or []
    logentry = event.get("logentry")
    if isinstance(logentry, dict):
        # Keep the code's own template and the masked values; the formatted copy would
        # repeat the values unmasked.
        logentry.pop("formatted", None)
        if exceptions:
            # logger.exception("...: %s", exc) repeats the exception's message.
            logentry.pop("params", None)
    for key in ("message", "logentry"):
        if key in event:
            event[key] = _scrub(event[key])

    for exception in exceptions:
        # An exception's message can be anything, including text from the resume, so
        # only its type and the place in the code are sent.
        if "value" in exception:
            exception["value"] = "[removed]"
        for frame in (exception.get("stacktrace") or {}).get("frames") or []:
            frame.pop("vars", None)

    breadcrumbs = event.get("breadcrumbs")
    values = breadcrumbs.get("values") if isinstance(breadcrumbs, dict) else breadcrumbs
    for crumb in values or []:
        if isinstance(crumb, dict):
            scrub_breadcrumb(crumb)
    return event


# What the SDK may collect by itself: almost nothing (see the module docstring).
DATA_COLLECTION: dict = {
    "user_info": False,
    "cookies": {"mode": "off"},
    "http_headers": {"request": {"mode": "off"}},
    "http_bodies": [],
    "url_query_params": {"mode": "off"},
    "gen_ai": {"inputs": False, "outputs": False},
    "stack_frame_variables": False,
    "database_query_data": False,
}


def init_sentry(dsn: str | None = SENTRY_DSN, **options: Any) -> bool:
    """Start Sentry when a DSN is set. Returns whether it started.

    ``options`` go to ``sentry_sdk.init`` (the tests pass a transport that keeps events).
    """
    if not dsn:
        return False

    import sentry_sdk
    from sentry_sdk.integrations.fastapi import FastApiIntegration
    from sentry_sdk.integrations.httpx import HttpxIntegration
    from sentry_sdk.integrations.logging import LoggingIntegration
    from sentry_sdk.integrations.starlette import StarletteIntegration

    sentry_sdk.init(
        dsn=dsn,
        # Vercel sets these; locally it is "development".
        environment=os.getenv("VERCEL_ENV") or "development",
        release=os.getenv("VERCEL_GIT_COMMIT_SHA") or None,
        data_collection=DATA_COLLECTION,
        before_send=scrub_event,
        before_breadcrumb=scrub_breadcrumb,
        # Errors only: no tracing or profiling, to stay inside the free plan.
        traces_sample_rate=None,
        # Only the integrations listed here; e.g. no LangChain one, which records prompts.
        auto_enabling_integrations=False,
        integrations=[
            # HTTP errors are reported through logging instead (see main._ai_error and
            # the 500 handler), so a 502 is not counted twice.
            StarletteIntegration(failed_request_status_codes=set()),
            FastApiIntegration(failed_request_status_codes=set()),
            HttpxIntegration(),
            # logger.error/exception -> an error report; warnings -> breadcrumbs only.
            LoggingIntegration(
                level=None, event_level=logging.ERROR, breadcrumb_level=logging.WARNING
            ),
        ],
        **options,
    )
    return True
