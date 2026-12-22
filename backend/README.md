# Backend: Cibus Card Optimizer API

Flask + PuLP (CBC). The HTTP contract is in `docs/API.md`.

## How to run (Windows, from the project folder)
```
cd backend
python -m venv .venv
.venv\Scripts\activate            # PowerShell: .venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py                     # → http://localhost:5001
```
Check that it works (in another terminal):
```
curl http://localhost:5001/health
curl http://localhost:5001/brands
curl -X POST http://localhost:5001/optimize -H "Content-Type: application/json" -d "{\"brand\":\"shufersal\",\"amount\":53.5}"
```
(In Git Bash, use single quotes around the JSON: `-d '{"brand":"shufersal","amount":53.5}'`.)

Stop the server with Ctrl+C.

## Tests
```
cd backend
.venv\Scripts\activate
pytest                            # everything, about 3–4 min (ella's brute force is 7,000 API calls)
pytest tests/test_solver.py       # almog's unit tests only, about 20 s
```

## Environment variables
All are optional; see `.env.example`. There are no secrets.

| Name | Default | Meaning |
|---|---|---|
| `PORT` | `5001` | Port for `python app.py` (Render sets it). |
| `HOST` | `127.0.0.1` | Bind address for `python app.py`. Use `0.0.0.0` to test from a phone on the same Wi-Fi. |
| `ALLOWED_ORIGINS` | `*` | Comma-separated CORS origins. Production: the Netlify URL only. |

## Files
| File | What |
|---|---|
| `app.py` | Flask app: `/health`, `/brands`, `/optimize`, validation, Hebrew errors |
| `solver.py` | `CardSolver`: the ILP (max used money, then fewest cards) |
| `brands.json` | The only place store data lives. Edit it to add or change a store; the server checks it at startup. |
| `tests/test_solver.py` | Unit tests (almog) |
| `tests/test_deploy.py` | CORS (M4 #7), gunicorn entry point, `render.yaml` checks (almog) |
| other files in `tests/` | ella's API and brute-force tests |

## Deploy (Render, M4)
Only after the CEO approves the GitHub push. Nothing here needs a secret.

1. The repo root has `render.yaml` (a Render Blueprint). In Render: **New → Blueprint →** pick the GitHub repo, then **Apply**. It creates the free web service `cibus-optimizer-api`:
   - region Frankfurt, root dir `backend`, Python 3.13.0 (`PYTHON_VERSION`)
   - build `pip install -r requirements.txt`
   - start `gunicorn app:app --bind 0.0.0.0:$PORT --workers 2 --threads 4 --timeout 30 ...`
   - health check `/health`; every push to the main branch redeploys
2. **CORS origin, the one line to change.** In `render.yaml` (repo root), under `envVars`, set `ALLOWED_ORIGINS` to the real Netlify URL. The default is `https://cibus-optimizer.netlify.app`. If that name is taken, change that `value:` line to the new name, for example `https://my-site.netlify.app` (https, no trailing slash, comma-separate several origins). You can also edit it in the Render dashboard (service → Environment), which takes effect on the next deploy. Only that origin gets CORS headers; any other origin, for example `https://example.com`, gets none (`tests/test_deploy.py`).
   - A trailing `/` and capital letters are fixed automatically, so a URL pasted from the address bar works.
   - A value that isn't `https://host` (for example with a path like `/app`) stops the server at startup with a clear error in the Render log.
   - If `ALLOWED_ORIGINS` is missing on Render, every origin is allowed and the log shows a warning `ALLOWED_ORIGINS is not set`.
3. After the first deploy, open `https://<service>.onrender.com/health`. It should return `{"success":true,"data":{"status":"ok"}}`. Then give that URL to alex for Netlify's `VITE_API_URL`.
4. The free instance sleeps after about 15 minutes idle. The first request after that takes about 30–50 s while it wakes; the frontend pings `/health` on load to hide most of it.

Why these settings:
- gunicorn binds `0.0.0.0:$PORT` itself. `HOST` and `PORT` defaults in `app.py` apply only to `python app.py` locally.
- 2 workers × 4 threads fits the 512 MB free instance. Each solve runs CBC as a short subprocess.
- CBC stops after 5 s of wall time, and then an exact DP answers. So gunicorn's 30 s timeout is never reached by a solve.

## Notes
- `pulp` is pinned to 3.3.2 because PuLP 4.x no longer ships the CBC solver binary. 3.3.2 bundles CBC for Windows, Linux (Render) and macOS.
- Production runs `gunicorn app:app` (M4). gunicorn doesn't run on Windows, so locally use `python app.py`.
