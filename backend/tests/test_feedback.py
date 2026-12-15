"""In-app feedback: ratings, "Was this helpful?" votes and the admin summary."""
from app import feedback as feedback_api
from app.admin import summarize_feedback
from conftest import ADMIN_ID, USER_ID, auth


def rate(client, headers=None, **body):
    return client.post(
        "/feedback/rating",
        json={"rating": 5, "platform": "android", **body},
        headers=headers or {},
    )


def vote(client, headers=None, **body):
    return client.post(
        "/feedback/helpful",
        json={"tool": "analysis", "helpful": True, "platform": "web", **body},
        headers=headers or {},
    )


def test_logged_in_user_rates_once_a_day(client, supabase):
    r = rate(client, auth(USER_ID), comment="  Very useful  ")
    assert r.status_code == 201 and r.json() == {"saved": True}
    row = supabase.feedback[0]
    assert row["person_key"] == f"user:{USER_ID}" and row["user_id"] == USER_ID
    assert row["comment"] == "Very useful" and row["rating"] == 5

    again = rate(client, auth(USER_ID), rating=1)
    assert again.status_code == 409
    assert "already rated" in again.json()["detail"]
    assert len(supabase.feedback) == 1


def test_guest_rates_by_ip_hash_not_ip(client, supabase):
    r = rate(client, {"x-forwarded-for": "203.0.113.7"}, comment="")
    assert r.status_code == 201
    row = supabase.feedback[0]
    assert row["user_id"] is None and row["comment"] is None
    assert row["person_key"].startswith("ip:") and "203.0.113.7" not in row["person_key"]
    # Same address again the same day: refused. Another address: fine.
    assert rate(client, {"x-forwarded-for": "203.0.113.7"}).status_code == 409
    assert rate(client, {"x-forwarded-for": "198.51.100.1"}).status_code == 201


def test_someone_cannot_rate_as_another_user(client, supabase):
    # A made-up token is not a login; it is treated as a guest, never as that user.
    r = rate(client, {"Authorization": "Bearer not-a-real-token"})
    assert r.status_code == 201
    assert supabase.feedback[0]["user_id"] is None


def test_rating_is_checked(client, supabase):
    for bad in ({"rating": 0}, {"rating": 6}, {"platform": "ios"},
                {"comment": "x" * 501}, {"rating": "five"}):
        assert rate(client, **bad).status_code == 422, bad
    assert supabase.feedback == []


def test_vote_stores_only_the_tool_and_thumb(client, supabase):
    r = vote(client, auth(USER_ID), tool="cover_letter", helpful=False,
             result="My CV says I am a senior engineer")
    assert r.status_code == 201
    row = supabase.feedback[0]
    assert row == {
        "kind": "helpful", "tool": "cover_letter", "helpful": False, "platform": "web",
        "user_id": USER_ID, "person_key": f"user:{USER_ID}",
        "day": row["day"], "created_at": row["created_at"],
    }
    assert vote(client, tool="unknown_tool").status_code == 422


def test_votes_are_limited_per_day(client, supabase, monkeypatch):
    monkeypatch.setattr(feedback_api, "MAX_VOTES_A_DAY", 3)
    codes = [vote(client).status_code for _ in range(4)]
    assert codes == [201, 201, 201, 429]


def test_feedback_without_setup(client, supabase, monkeypatch):
    supabase.feedback_table_missing = True
    r = rate(client)
    assert r.status_code == 503 and "feedback.sql" in r.json()["detail"]
    assert vote(client).status_code == 503

    from app.services import supabase_admin
    monkeypatch.setattr(supabase_admin, "configured", lambda: False)
    assert rate(client).status_code == 503


def test_admin_summary(client, supabase):
    rate(client, auth(USER_ID), rating=4, comment="Good")
    rate(client, {"x-forwarded-for": "203.0.113.7"}, rating=2)
    vote(client, tool="analysis", helpful=True)
    vote(client, tool="analysis", helpful=False)
    vote(client, auth(USER_ID), tool="roadmap", helpful=True)

    assert client.get("/admin/feedback", headers=auth(USER_ID)).status_code == 403
    r = client.get("/admin/feedback", headers=auth(ADMIN_ID))
    assert r.status_code == 200
    body = r.json()
    assert body["set_up"] is True
    assert body["average_rating"] == 3.0 and body["ratings"] == 2
    assert body["people"] == 3  # the user, the 203.0.113.7 guest and the testclient guest
    assert body["stars"] == {"1": 0, "2": 1, "3": 0, "4": 1, "5": 0}
    assert body["comments"] == [{
        "rating": 4, "comment": "Good", "platform": "android",
        "created_at": body["comments"][0]["created_at"], "account": True,
    }]
    tools = {t["tool"]: (t["up"], t["down"]) for t in body["tools"]}
    assert tools["analysis"] == (1, 1) and tools["roadmap"] == (1, 0)
    assert tools["cover_letter"] == (0, 0)
    # No emails or ids in what the admin sees.
    assert "user:" not in r.text and "@" not in r.text


def test_admin_summary_before_setup(client, supabase):
    supabase.feedback_table_missing = True
    body = client.get("/admin/feedback", headers=auth(ADMIN_ID)).json()
    assert body["set_up"] is False and body["ratings"] == 0 and body["tools"] == []


def test_summary_keeps_the_newest_20_comments():
    rows = [{"kind": "rating", "rating": 5, "comment": f"c{i}", "person_key": f"ip:{i}"}
            for i in range(25)]
    summary = summarize_feedback(rows)
    assert [c.comment for c in summary.comments] == [f"c{i}" for i in range(20)]
    assert summary.people == 25
