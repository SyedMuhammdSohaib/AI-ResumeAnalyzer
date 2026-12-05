"""The admin API: only confirmed admins get in, and admins can't lock themselves out."""
import pytest

from app.services import supabase_admin
from tests.conftest import ADMIN_ID, UNCONFIRMED_ID, USER_ID, auth

ADMIN_ROUTES = [
    ("get", "/admin/overview", None),
    ("get", f"/admin/users/{USER_ID}/history", None),
    ("post", f"/admin/users/{USER_ID}/block", {"blocked": True}),
    ("delete", f"/admin/users/{USER_ID}", None),
    ("get", "/admin/models", None),
    ("put", "/admin/models", {"order": [], "disabled": []}),
    ("post", "/admin/models/check", None),
]


def call(client, method, path, body, headers):
    return client.request(method, path, json=body, headers=headers)


@pytest.mark.parametrize(("method", "path", "body"), ADMIN_ROUTES)
def test_every_admin_route_needs_a_login(client, supabase, method, path, body):
    assert call(client, method, path, body, {}).status_code == 401
    assert call(client, method, path, body, {"Authorization": "Bearer junk"}).status_code == 401
    assert supabase.calls == []


@pytest.mark.parametrize(("method", "path", "body"), ADMIN_ROUTES)
def test_every_admin_route_refuses_non_admins(client, supabase, method, path, body):
    assert call(client, method, path, body, auth(USER_ID)).status_code == 403
    assert supabase.calls == []


@pytest.mark.parametrize(("method", "path", "body"), ADMIN_ROUTES)
def test_unconfirmed_signup_with_admin_email_is_refused(client, supabase, method, path, body):
    assert call(client, method, path, body, auth(UNCONFIRMED_ID)).status_code == 403
    assert supabase.calls == []


def test_admin_check(client):
    assert client.get("/admin/me", headers=auth(ADMIN_ID)).json() == {"admin": True}
    assert client.get("/admin/me", headers=auth(USER_ID)).json() == {"admin": False}
    assert client.get("/admin/me", headers=auth(UNCONFIRMED_ID)).json() == {"admin": False}
    assert client.get("/admin/me").json() == {"admin": False}


def test_overview(client):
    data = client.get("/admin/overview", headers=auth(ADMIN_ID)).json()
    assert data["stats"]["total_users"] == 3
    assert data["stats"]["total_results"] == 1
    assert len(data["stats"]["signups_by_day"]) == 30
    user = next(u for u in data["users"] if u["id"] == USER_ID)
    assert user["results"] == 1 and user["confirmed"] and not user["blocked"]


def test_block_and_delete(client, supabase):
    r = client.post(f"/admin/users/{USER_ID}/block", json={"blocked": True}, headers=auth(ADMIN_ID))
    assert r.status_code == 200
    users = client.get("/admin/overview", headers=auth(ADMIN_ID)).json()["users"]
    assert next(u for u in users if u["id"] == USER_ID)["blocked"]

    assert client.delete(f"/admin/users/{USER_ID}", headers=auth(ADMIN_ID)).status_code == 200
    assert USER_ID not in supabase.users
    assert supabase.history == []


def test_admin_cannot_block_or_delete_themselves(client, supabase):
    r = client.post(f"/admin/users/{ADMIN_ID}/block", json={"blocked": True}, headers=auth(ADMIN_ID))
    assert r.status_code == 400
    assert client.delete(f"/admin/users/{ADMIN_ID}", headers=auth(ADMIN_ID)).status_code == 400
    assert supabase.calls == []


@pytest.mark.parametrize("bad_id", ["not-a-uuid", "../../auth/v1/admin/users", "1 OR 1=1"])
def test_user_ids_must_be_uuids(client, supabase, bad_id):
    assert client.delete(f"/admin/users/{bad_id}", headers=auth(ADMIN_ID)).status_code in (404, 422)
    assert supabase.calls == []


def test_admin_api_says_when_not_set_up(client, monkeypatch):
    monkeypatch.setattr(supabase_admin, "SUPABASE_SERVICE_ROLE_KEY", None)
    r = client.get("/admin/overview", headers=auth(ADMIN_ID))
    assert r.status_code == 503
    assert client.get("/admin/me", headers=auth(ADMIN_ID)).json() == {"admin": False}


def test_model_order_is_validated(client):
    r = client.put("/admin/models", json={"order": ["groq:evil"]}, headers=auth(ADMIN_ID))
    assert r.status_code == 422
    r = client.put("/admin/models", json={"order": [], "disabled": ["groq:main-model"]},
                   headers=auth(ADMIN_ID))
    assert r.status_code == 422  # can't turn every model off


def test_model_order_save_needs_the_settings_table(client, supabase):
    supabase.settings_table_missing = True
    r = client.put("/admin/models", json={"order": ["groq:main-model"]}, headers=auth(ADMIN_ID))
    assert r.status_code == 503
    assert "settings.sql" in r.json()["detail"]
