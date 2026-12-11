"""General API behaviour."""
from app import main


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}


def test_render_cv_formats(client):
    md = "# Ali Khan\nali@example.com\n## Skills\n- Python – FastAPI “quotes”"
    pdf = client.post("/render-cv", json={"markdown": md, "format": "pdf"})
    assert pdf.status_code == 200 and pdf.content.startswith(b"%PDF")
    docx = client.post("/render-cv", json={"markdown": md, "format": "docx"})
    assert docx.status_code == 200 and docx.content.startswith(b"PK")
    assert client.post("/render-cv", json={"markdown": "", "format": "pdf"}).status_code == 422
    assert client.post("/render-cv", json={"markdown": md, "format": "exe"}).status_code == 422


def test_interview_count_is_bounded(client, docx_resume):
    for bad in ("0", "31", "abc"):
        r = client.post("/interview-questions", files={"file": ("cv.docx", docx_resume)},
                        data={"count": bad})
        assert r.status_code == 422


def test_cors_does_not_allow_credentials(client):
    r = client.options("/rewrite", headers={
        "Origin": "http://localhost:3000", "Access-Control-Request-Method": "POST"})
    assert r.headers.get("access-control-allow-origin") == "http://localhost:3000"
    assert "access-control-allow-credentials" not in r.headers
    other = client.options("/rewrite", headers={
        "Origin": "https://evil.example", "Access-Control-Request-Method": "POST"})
    assert other.headers.get("access-control-allow-origin") is None


def test_docs_are_off_on_vercel():
    # Settings are read at import, so start a fresh Python with VERCEL=1.
    import os
    import subprocess
    import sys

    check = (
        "from fastapi.testclient import TestClient; import app.main as m; "
        "c = TestClient(m.app); "
        "print(c.get('/docs').status_code, c.get('/openapi.json').status_code)"
    )
    env = {**os.environ, "VERCEL": "1"}
    out = subprocess.run([sys.executable, "-c", check], env=env, capture_output=True, text=True,
                         cwd=os.path.dirname(os.path.dirname(__file__)), check=True)
    assert out.stdout.split()[-2:] == ["404", "404"]
    assert main.app.docs_url == "/docs"  # still available locally
