"""Daily AI limits per person."""
import groq
import httpx

from tests.conftest import ADMIN_ID, USER_ID, auth

REQ = httpx.Request("POST", "https://api.groq.test")


def rewrite(client, headers=None, ip="203.0.113.1"):
    h = {"x-forwarded-for": ip, **(headers or {})}
    return client.post("/rewrite", json={"text": "worked on the website"}, headers=h)


def test_guest_limit(client):
    assert [rewrite(client).status_code for _ in range(3)] == [200, 200, 429]
    assert "Log in for 3 a day" in rewrite(client).json()["detail"]
    assert rewrite(client, ip="198.51.100.9").status_code == 200  # another visitor


def test_logged_in_limit_is_per_account(client):
    codes = [rewrite(client, auth(USER_ID), ip=f"203.0.113.{i}").status_code for i in range(4)]
    assert codes == [200, 200, 200, 429]
    assert "reset at midnight UTC" in rewrite(client, auth(USER_ID)).json()["detail"]


def test_admin_has_no_limit(client):
    assert {rewrite(client, auth(ADMIN_ID)).status_code for _ in range(10)} == {200}


def test_invalid_login_counts_as_guest(client):
    junk = {"Authorization": "Bearer junk"}
    assert [rewrite(client, junk, ip="192.0.2.7").status_code for _ in range(3)] == [200, 200, 429]


def test_failed_requests_do_not_use_the_limit(client, models, docx_resume):
    ip = {"x-forwarded-for": "192.0.2.50"}
    models.failures["groq:main-model"] = groq.AuthenticationError(
        "bad key", response=httpx.Response(401, request=REQ), body=None
    )
    assert {rewrite(client, ip="192.0.2.50").status_code for _ in range(4)} == {503}
    for _ in range(3):  # bad upload and invalid form input
        assert client.post("/analyze", files={"file": ("x.txt", b"hi")}, headers=ip).status_code == 415
        r = client.post("/interview-questions", files={"file": ("cv.docx", docx_resume)},
                        data={"count": "99"}, headers=ip)
        assert r.status_code == 422
    models.failures.clear()
    assert [rewrite(client, ip="192.0.2.50").status_code for _ in range(3)] == [200, 200, 429]


def test_render_cv_is_not_limited(client):
    for _ in range(5):
        r = client.post("/render-cv", json={"markdown": "# A\n## B\nc", "format": "pdf"},
                        headers={"x-forwarded-for": "203.0.113.1"})
        assert r.status_code == 200


def test_visitor_ip_is_never_stored(client, supabase):
    rewrite(client, ip="203.0.113.77")
    assert supabase.usage
    assert all("203.0.113.77" not in key for key in supabase.usage)


def test_vercel_ip_header_wins(client):
    # x-vercel-forwarded-for is set by Vercel; a different x-forwarded-for can't reset the count.
    for spoofed in ("1.1.1.1", "2.2.2.2", "3.3.3.3"):
        r = client.post("/rewrite", json={"text": "worked on the website"},
                        headers={"x-vercel-forwarded-for": "203.0.113.5",
                                 "x-forwarded-for": spoofed})
        last = r.status_code
    assert last == 429


def test_limits_are_skipped_until_usage_sql_is_run(client, supabase):
    supabase.usage_table_missing = True
    assert {rewrite(client).status_code for _ in range(5)} == {200}
