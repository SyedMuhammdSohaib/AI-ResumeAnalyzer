"""Error reports to Sentry: on only with a DSN, and never with personal data."""
import json

import pytest
import sentry_sdk
from fastapi.testclient import TestClient
from sentry_sdk.transport import Transport

from app import main
from app.monitoring import init_sentry, scrub_breadcrumb, scrub_event, scrub_text
from conftest import USER_ID, auth, make_docx

FAKE_DSN = "https://public@sentry.example/1"
EMAIL = "ali.khan@example.com"
CV_LINE = "Senior Python developer at Secret Corp since 2019"
FILE_NAME = "Ali_Khan_CV.docx"


class KeepEvents(Transport):
    """Keeps what would be sent to Sentry, as JSON text, instead of sending it."""

    def __init__(self, options=None):
        super().__init__(options)
        self.sent: list[str] = []

    def capture_envelope(self, envelope):
        for item in envelope.items:
            if item.type == "event":
                self.sent.append(json.dumps(item.payload.json))


@pytest.fixture
def sentry():
    transport = KeepEvents()
    assert init_sentry(FAKE_DSN, transport=transport)
    yield transport
    sentry_sdk.get_client().close()
    sentry_sdk.init(dsn=None, default_integrations=False)


def test_off_without_a_dsn():
    assert init_sentry(None) is False
    assert init_sentry("") is False


def test_scrub_text_masks_personal_data_and_keys():
    assert scrub_text(f"Login failed for {EMAIL}") == "Login failed for [email]"
    assert scrub_text("Bad key gsk_abcdefghijklmnop") == "Bad key [key]"
    assert scrub_text("Bearer eyJhbGciOi.eyJzdWIiOi.c2lnbmF0dXJl") == "[key]"
    assert scrub_text(f"Could not read {FILE_NAME}") == "Could not read [file]"
    # A name with spaces is masked whole; a few words before it may go too, which is fine.
    masked = scrub_text("Could not read Ali Khan CV.pdf")
    assert "Ali" not in masked and "Khan" not in masked and masked.endswith("[file]")


def test_scrub_text_cuts_ai_answers_and_long_text():
    groq = f'json_validate_failed, "failed_generation": "{CV_LINE}"'
    assert CV_LINE not in scrub_text(groq)
    assert len(scrub_text("x" * 1000)) <= 161


def test_scrub_event_drops_request_user_and_variables():
    event = {
        "user": {"email": EMAIL, "id": USER_ID},
        "extra": {"resume": CV_LINE},
        "request": {
            "method": "POST",
            "url": f"https://api.example/analyze?email={EMAIL}",
            "headers": {"Authorization": "Bearer tok-123"},
            "cookies": {"sb": "x"},
            "data": {"job_description": CV_LINE},
        },
        "logentry": {
            "message": "AI request failed: %s",
            "params": [f"rejected {EMAIL}"],
            "formatted": f"AI request failed: rejected {EMAIL}",
        },
        "exception": {"values": [{
            "type": "ValueError",
            "value": f"bad {CV_LINE}",
            "stacktrace": {"frames": [{"function": "analyze", "vars": {"text": CV_LINE}}]},
        }]},
        "breadcrumbs": {"values": [
            {"message": f"Analyzing resume: {FILE_NAME}"},
            {"category": "httplib", "data": {
                "url": f"https://supabase.test/rest?email={EMAIL}", "method": "GET",
                "status_code": 200, "http.query": f"email={EMAIL}"}},
        ]},
    }
    sent = json.dumps(scrub_event(event))

    for secret in (EMAIL, CV_LINE, FILE_NAME, "tok-123", USER_ID, "cookies", "headers"):
        assert secret not in sent
    assert event["request"] == {"method": "POST", "url": "https://api.example/analyze"}
    assert event["logentry"] == {"message": "AI request failed: %s"}
    assert event["exception"]["values"][0]["value"] == "[removed]"
    assert event["breadcrumbs"]["values"][1]["data"] == {
        "url": "https://supabase.test/rest", "method": "GET", "status_code": 200}


def test_scrub_breadcrumb_keeps_only_safe_fields():
    crumb = scrub_breadcrumb({"message": f"hi {EMAIL}", "data": {"body": CV_LINE, "method": "POST"}})
    assert crumb == {"message": "hi [email]", "data": {"method": "POST"}}


def test_failed_ai_request_is_reported_without_personal_data(sentry, monkeypatch, supabase,
                                                              models):
    async def fail(resume_text, *args):
        # A provider error that repeats what it was sent, the worst case.
        raise RuntimeError(f"Groq rejected the request for {EMAIL}: failed_generation {resume_text}")

    monkeypatch.setattr(main, "analyze_resume", fail)
    client = TestClient(main.app)
    r = client.post(
        f"/analyze?email={EMAIL}",
        files={"file": (FILE_NAME, make_docx("Ali Khan", EMAIL, CV_LINE))},
        data={"job_description": "Backend role at Secret Corp"},
        headers=auth(USER_ID),
    )
    assert r.status_code == 502
    sentry_sdk.flush()

    assert len(sentry.sent) == 1
    sent = sentry.sent[0]
    assert "AI request failed" in sent
    for secret in (EMAIL, CV_LINE, FILE_NAME, "Ali Khan", "Secret Corp", f"tok-{USER_ID}",
                   USER_ID):
        assert secret not in sent, secret


def test_busy_ai_is_not_reported(sentry, monkeypatch, supabase, models):
    from app.services.analyzer import AIServiceError

    async def busy(*args):
        raise AIServiceError("Every AI model is busy right now.", 429)

    monkeypatch.setattr(main, "analyze_resume", busy)
    r = TestClient(main.app).post("/analyze", files={"file": ("cv.docx", make_docx("Ali"))})
    assert r.status_code == 429
    sentry_sdk.flush()
    assert sentry.sent == []


def test_unexpected_error_is_reported_without_personal_data(sentry, monkeypatch, supabase,
                                                             models):
    async def crash(resume_text, *args):
        raise ValueError(f"could not read {resume_text}")

    monkeypatch.setattr(main, "analyze_resume", crash)
    client = TestClient(main.app, raise_server_exceptions=False)
    r = client.post("/analyze", files={"file": (FILE_NAME, make_docx(EMAIL, CV_LINE))})
    assert r.status_code == 500
    sentry_sdk.flush()

    assert sentry.sent, "the crash should be reported"
    for sent in sentry.sent:
        assert "ValueError" in sent
        for secret in (EMAIL, CV_LINE, FILE_NAME):
            assert secret not in sent, secret
