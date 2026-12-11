"""Falling back through AI models, admin model order, and error messages."""
import asyncio

import groq
import httpx
import openai
import pytest

from app.services import analyzer
from app.services.analyzer import AIServiceError, _Target, apply_model_order
from tests.conftest import ADMIN_ID, auth

REQ = httpx.Request("POST", "https://api.test")
DAILY_LIMIT_TEXT = ("Rate limit reached for model on tokens per day (TPD): Limit 200000. "
                    "Please try again in 7m12.5s.")


def groq_limit(text=DAILY_LIMIT_TEXT):
    return groq.RateLimitError(text, response=httpx.Response(429, request=REQ), body=None)


@pytest.fixture
def chain(monkeypatch, supabase):
    monkeypatch.setattr(analyzer, "GROQ_FALLBACK_MODEL", "backup-1")
    monkeypatch.setattr(analyzer, "GROQ_FALLBACK_MODELS", ["backup-2", "backup-1"])
    monkeypatch.setattr(analyzer, "GEMINI_API_KEY", "g")
    monkeypatch.setattr(analyzer, "GEMINI_MODEL", "gemini-x")


def rewrite():
    return asyncio.run(analyzer.rewrite_bullet("worked on site", None)).options


def test_order_and_duplicates(chain):
    assert [str(t) for t in analyzer.configured_targets()] == [
        "groq:main-model", "groq:backup-1", "groq:backup-2", "gemini:gemini-x"]


def test_falls_back_on_rate_limit_and_skips_broken_models(chain, models):
    models.failures = {
        "groq:main-model": groq_limit(),
        "groq:backup-1": groq.NotFoundError("no", response=httpx.Response(404, request=REQ), body=None),
    }
    assert rewrite() == ["Built a site", "Led a team", "Shipped a feature"]
    assert models.tried == ["groq:main-model", "groq:backup-1", "groq:backup-2"]


def test_everything_limited_gives_a_clear_wait_time(chain, models):
    models.failures = {t: groq_limit() for t in ["groq:main-model", "groq:backup-1", "groq:backup-2"]}
    models.failures["gemini:gemini-x"] = openai.RateLimitError(
        "quota", response=httpx.Response(429, request=REQ), body=None)
    with pytest.raises(AIServiceError) as err:
        rewrite()
    assert err.value.status_code == 429
    assert "for today" in err.value.message and "8 minutes" in err.value.message


def test_bad_api_key_stops_at_once(chain, models):
    models.failures["groq:main-model"] = groq.AuthenticationError(
        "bad", response=httpx.Response(401, request=REQ), body=None)
    with pytest.raises(AIServiceError):
        rewrite()
    assert models.tried == ["groq:main-model"]


def test_saved_order_is_used(chain, models, client):
    r = client.put("/admin/models", headers=auth(ADMIN_ID), json={
        "order": ["gemini:gemini-x", "groq:main-model"], "disabled": ["groq:backup-2"]})
    assert r.status_code == 200
    assert [m["id"] for m in r.json()["models"]] == [
        "gemini:gemini-x", "groq:main-model", "groq:backup-1", "groq:backup-2"]
    rewrite()
    assert models.tried[0] == "gemini:gemini-x"


@pytest.mark.parametrize(("saved", "expected"), [
    (None, ["groq:a", "groq:b", "groq:c"]),
    ({"order": ["groq:c"], "disabled": []}, ["groq:c", "groq:a", "groq:b"]),
    ({"order": ["groq:gone", "groq:b"], "disabled": ["groq:a"]}, ["groq:b", "groq:c"]),
    ({"order": [], "disabled": ["groq:a", "groq:b", "groq:c"]}, ["groq:a", "groq:b", "groq:c"]),
])
def test_apply_model_order(saved, expected):
    configured = [_Target("groq", m) for m in "abc"]
    assert [str(t) for t in apply_model_order(configured, saved)] == expected


@pytest.mark.parametrize(("exc", "status", "phrase"), [
    (groq_limit(), "limited", "Rate limited"),
    (openai.RateLimitError("429", response=httpx.Response(
        429, request=REQ, text='[{"error":{"message":"Quota exceeded, limit: 0, model: x"}}]'),
        body=None), "error", "no free quota"),
    (groq.NotFoundError("no", response=httpx.Response(404, request=REQ), body=None), "error",
     "Model not found"),
    (openai.AuthenticationError("bad", response=httpx.Response(401, request=REQ), body=None),
     "error", "API key rejected"),
    (asyncio.TimeoutError(), "error", "No answer within"),
])
def test_check_messages(exc, status, phrase):
    got_status, message = analyzer._check_problem(exc)
    assert got_status == status and phrase in message
