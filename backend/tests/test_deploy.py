# Deploy checks (owner: almog): CORS for M4 #7, the gunicorn entry point and render.yaml.
import re
from pathlib import Path

import pytest
from flask import Flask

import app as app_module
from app import create_app
from solver import CardSolver

NETLIFY = "https://cibus-optimizer.netlify.app"
RENDER_YAML = Path(__file__).resolve().parents[2] / "render.yaml"


def acao(resp):
    return resp.headers.get("Access-Control-Allow-Origin")


@pytest.fixture
def prod_client(monkeypatch):
    # same path as on Render: the origin comes from the ALLOWED_ORIGINS env var
    monkeypatch.setenv("ALLOWED_ORIGINS", NETLIFY)
    return create_app().test_client()


def test_allowed_origin_gets_cors_header(prod_client):
    assert acao(prod_client.get("/health", headers={"Origin": NETLIFY})) == NETLIFY
    r = prod_client.post("/optimize", json={"brand": "shufersal", "amount": 53}, headers={"Origin": NETLIFY})
    assert r.status_code == 200 and acao(r) == NETLIFY


def test_allowed_origin_gets_cors_header_on_errors(prod_client):
    for body, status in [({"brand": "shufersal"}, 400), ({"brand": "rami-levy", "amount": 53}, 404)]:
        r = prod_client.post("/optimize", json=body, headers={"Origin": NETLIFY})
        assert r.status_code == status and acao(r) == NETLIFY


@pytest.mark.parametrize("origin", [
    "https://example.com",                          # M4 #7
    "http://cibus-optimizer.netlify.app",           # http, not https
    "https://cibus-optimizer.netlify.app.evil.com",  # prefix look-alike
    "https://evil-cibus-optimizer.netlify.app",
    "https://cibus-optimizerXnetlifyYapp",          # '.' must not act as a regex wildcard
    "http://localhost:5173",
    "null",
])
def test_other_origins_get_no_cors_header(prod_client, origin):
    assert acao(prod_client.get("/health", headers={"Origin": origin})) is None
    r = prod_client.post("/optimize", json={"brand": "shufersal", "amount": 53}, headers={"Origin": origin})
    assert acao(r) is None
    r = prod_client.post("/optimize", json={"brand": "x"}, headers={"Origin": origin})
    assert acao(r) is None


def test_preflight(prod_client):
    pre = {"Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type"}
    ok = prod_client.options("/optimize", headers={"Origin": NETLIFY, **pre})
    assert ok.status_code == 200 and acao(ok) == NETLIFY
    assert ok.headers["Access-Control-Allow-Methods"] == "GET, OPTIONS, POST"
    assert ok.headers["Access-Control-Allow-Headers"].lower() == "content-type"
    bad = prod_client.options("/optimize", headers={"Origin": "https://example.com", **pre})
    assert acao(bad) is None


def test_several_origins_comma_separated(monkeypatch):
    monkeypatch.setenv("ALLOWED_ORIGINS", f"{NETLIFY}, http://localhost:5173")
    client = create_app().test_client()
    assert acao(client.get("/health", headers={"Origin": NETLIFY})) == NETLIFY
    assert acao(client.get("/health", headers={"Origin": "http://localhost:5173"})) == "http://localhost:5173"
    assert acao(client.get("/health", headers={"Origin": "https://example.com"})) is None


@pytest.mark.parametrize("configured", [
    NETLIFY + "/",                                  # pasted from the address bar (ella's Minor #1)
    NETLIFY + "//",
    "  " + NETLIFY + "/  ",
    "HTTPS://Cibus-Optimizer.Netlify.App",
])
def test_origin_value_is_normalized(configured):
    client = create_app(allowed_origins=configured).test_client()
    r = client.post("/optimize", json={"brand": "shufersal", "amount": 53}, headers={"Origin": NETLIFY})
    assert r.status_code == 200 and acao(r) == NETLIFY
    assert acao(client.get("/health", headers={"Origin": "https://example.com"})) is None


@pytest.mark.parametrize("configured", [
    NETLIFY + "/app", "cibus-optimizer.netlify.app", "ftp://cibus-optimizer.netlify.app",
    f"{NETLIFY}, not a url", "https://*.netlify.app",
])
def test_bad_origin_value_fails_at_startup(configured):
    with pytest.raises(ValueError):
        create_app(allowed_origins=configured)


def test_warns_on_render_when_origins_unset(monkeypatch, caplog):
    # ella's Minor #2: a lost env var on Render must not silently mean "*"
    monkeypatch.setenv("RENDER", "true")
    monkeypatch.delenv("ALLOWED_ORIGINS", raising=False)
    with caplog.at_level("WARNING"):
        create_app()
    assert any("ALLOWED_ORIGINS is not set" in r.getMessage() for r in caplog.records)

    caplog.clear()
    monkeypatch.setenv("ALLOWED_ORIGINS", NETLIFY)
    with caplog.at_level("WARNING"):
        create_app()
    assert not any("ALLOWED_ORIGINS" in r.getMessage() for r in caplog.records)


def test_no_warning_locally(monkeypatch, caplog):
    monkeypatch.delenv("RENDER", raising=False)
    monkeypatch.delenv("ALLOWED_ORIGINS", raising=False)
    with caplog.at_level("WARNING"):
        create_app()
    assert not any("ALLOWED_ORIGINS" in r.getMessage() for r in caplog.records)


def test_local_default_allows_any_origin(monkeypatch):
    monkeypatch.delenv("ALLOWED_ORIGINS", raising=False)
    client = create_app().test_client()
    assert acao(client.get("/health", headers={"Origin": "http://127.0.0.1:8765"})) is not None


def test_gunicorn_entry_point_exists():
    # `gunicorn app:app` imports the module and takes the module-level `app`
    assert isinstance(app_module.app, Flask)
    assert app_module.app.test_client().get("/health").status_code == 200


def _render_yaml() -> str:
    return RENDER_YAML.read_text(encoding="utf-8")


def test_render_yaml_service_settings():
    text = _render_yaml()
    for line in ["type: web", "name: cibus-optimizer-api", "runtime: python", "plan: free", "rootDir: backend",
                 "buildCommand: pip install -r requirements.txt", "healthCheckPath: /health", "autoDeploy: true",
                 "key: PYTHON_VERSION", "value: 3.13.0", "key: ALLOWED_ORIGINS", f"value: {NETLIFY}"]:
        assert re.search(rf"^\s*-?\s*{re.escape(line)}(\s|$)", text, re.M), line
    assert "*" not in re.search(r"key: ALLOWED_ORIGINS\s+value: (\S+)", text).group(1)


def test_render_start_command_binds_port_and_outlasts_solver():
    start = re.search(r"^\s*startCommand: (.+)$", _render_yaml(), re.M).group(1)
    assert start.startswith("gunicorn app:app ")
    assert "--bind 0.0.0.0:$PORT" in start
    timeout = int(re.search(r"--timeout (\d+)", start).group(1))
    assert timeout >= 4 * CardSolver().time_limit  # CBC's 5 s limit stays well under gunicorn's


def test_env_files_and_venv_are_gitignored():
    backend = Path(app_module.__file__).resolve().parent
    gitignore = (backend / ".gitignore").read_text(encoding="utf-8").split()
    for entry in [".venv/", "__pycache__/", ".pytest_cache/", ".env"]:
        assert entry in gitignore
