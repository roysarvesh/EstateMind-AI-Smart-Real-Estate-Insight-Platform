---
name: fastapi-react-ml-deploy
description: Deploys a machine-learning web app with a FastAPI backend (scikit-learn, joblib or Prophet models) and a Create React App frontend, putting the backend on Render and the frontend on Vercel. Use this skill whenever the user wants to deploy, host, publish or "put online" a FastAPI plus React project, a price-prediction or forecasting app, or a repo with a Models/ folder of pickled models, or when they hit errors such as CORS blocked, "Treating warnings as errors", ModuleNotFoundError for a pickled class, or Render out-of-memory crashes. Based on the EstateMind AI real estate platform (price prediction and Prophet regional forecasts).
---

# Deploy a FastAPI + React ML app (Render backend, Vercel frontend)

Vercel is the right home for the React frontend. The FastAPI backend should go on Render (or any host that runs a long-lived Python process), because scikit-learn, pandas and Prophet plus model files are heavy for serverless functions. Deploy the backend first, because the frontend needs its URL.

## 1. Audit the repository before changing anything

Read these and report what you find to the user:

- `backend/main.py` (or equivalent): how models are loaded, which paths are used, CORS settings, health endpoint.
- Any pickled or joblib model: which module defines its custom classes (for example a feature-engineering class). Pickles store the module path, so the app must start from the folder where that module can be imported.
- Frontend source: search for hardcoded `http://127.0.0.1`, `http://localhost`, and every `fetch(` or `axios` call.
- Dependency files: is there a `requirements.txt` at the repo root? Which scikit-learn version was the model saved with?
- Confirm the models folder is committed to git and is small enough for GitHub (under 100 MB per file).

Do not touch model files. Do not upgrade or unpin the scikit-learn version the model was trained with.

## 2. Prepare the code

### 2.1 Frontend: one configurable API address
Create `frontend/src/config.js`:

```js
const API_URL = (process.env.REACT_APP_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
export default API_URL;
```

Import it in each component and replace every hardcoded URL, for example:

```js
import API_URL from '../config';
fetch(`${API_URL}/predict_price`, { ... });
```

Add `frontend/.env.example` with `REACT_APP_API_URL=http://127.0.0.1:8000`.

### 2.2 Frontend: make the CI build pass
Vercel builds with `CI=true`, and Create React App then fails the build on any ESLint warning. Find and remove unused imports, unused variables and unused functions (`no-unused-vars`) and fix `react-hooks/exhaustive-deps` warnings. Run `npm run build` locally if possible and confirm it prints "Compiled successfully". Only use `CI=false npm run build` as a last-resort workaround.

### 2.3 Backend: requirements.txt in the repo root
Write only what the app imports, with the model's scikit-learn version pinned exactly. Example for a scikit-learn + Prophet app:

```
fastapi>=0.104
uvicorn[standard]>=0.24
pydantic>=2
joblib>=1.3
pandas>=2.2
numpy>=1.24
scikit-learn==<version the model was saved with>
prophet>=1.1.0
```

Prophet month-end frequency (`freq="ME"`) needs pandas 2.2 or newer. Pin Python to 3.11 with a `.python-version` file containing `3.11`.

### 2.4 Backend: CORS from an environment variable

```python
import os
_origins = [o.strip().rstrip("/") for o in os.getenv("FRONTEND_URL", "*").split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_origins or ["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

### 2.5 Backend: health endpoint
Make sure `GET /healthz` returns `{"status": "ok"}` without touching the models.

### 2.6 Optional: render.yaml in the repo root

```yaml
services:
  - type: web
    name: my-ml-api
    runtime: python
    plan: free            # change to starter if the service runs out of memory
    buildCommand: pip install -r requirements.txt
    startCommand: cd backend && uvicorn main:app --host 0.0.0.0 --port $PORT
    healthCheckPath: /healthz
    envVars:
      - key: PYTHON_VERSION
        value: 3.11.9
      - key: FRONTEND_URL
        sync: false
```

The `cd backend &&` part matters: it puts the backend folder on the import path so the pickled model can find its class, and the app's relative path to the models folder keeps working.

### 2.7 Housekeeping
Add a root `.gitignore` covering `__pycache__/`, `.venv/`, `.env`, `.env.local`, `node_modules/`, `frontend/build/`. Never commit secrets.

## 3. Deploy the backend on Render

1. Push the whole repository to GitHub (models folder included).
2. In Render choose New > Blueprint and select the repo, or New > Web Service with the build and start commands above.
3. Set `PYTHON_VERSION=3.11.9`. Leave `FRONTEND_URL` empty for now.
4. After the deploy finishes, copy the service URL.
5. Verify in a browser: `<url>/healthz`, then `<url>/available_regions` (or any simple GET route), then `<url>/docs`.

If the service crashes at startup with an out-of-memory error, move to a plan with at least 1 GB of RAM (Prophet plus scikit-learn can need 400 to 500 MB). Free plans usually sleep when idle, so warn the user that the first request after a pause is slow.

## 4. Deploy the frontend on Vercel

1. Vercel > Add New > Project > import the same repository.
2. Root Directory: `frontend`. Framework preset: Create React App. Build command `npm run build`, output directory `build`.
3. Environment variable: `REACT_APP_API_URL` = the Render URL, no trailing slash.
4. Deploy and copy the Vercel URL.

Create React App reads the variable at build time, so after any change to it, trigger a new deployment.

## 5. Connect the two and verify

1. In Render, set `FRONTEND_URL` to the exact Vercel URL (no trailing slash; several origins can be comma-separated) and redeploy the backend.
2. Open the Vercel site, run one prediction and one forecast.
3. Open the browser console and network tab and confirm there are no CORS errors and no requests going to 127.0.0.1.

## Troubleshooting

| Symptom | Likely cause and fix |
|---|---|
| Vercel build: "Treating warnings as errors because process.env.CI = true" | Unused imports or variables. Remove them (step 2.2). |
| Browser: request to 127.0.0.1 fails | A hardcoded URL was missed, or `REACT_APP_API_URL` was not set before the build. Set it and redeploy. |
| Browser: blocked by CORS policy | `FRONTEND_URL` does not match the Vercel URL exactly (check https, trailing slash). |
| Render log: ModuleNotFoundError for the model's module | The start command is not running from the folder that contains the module. Use `cd backend && uvicorn main:app ...`. |
| Render log: FileNotFoundError for a model file | The models folder was not committed, or the path in the code is relative to the wrong folder. |
| Render log: sklearn version or unpickling errors | `scikit-learn` in requirements.txt does not match the training version. Pin it exactly. |
| Render: killed or out of memory | Upgrade the instance size. |
| First request very slow | Free instance was asleep. Retry, or use a paid plan. |

## Rules for the agent

- Show the user a short plan and the list of files you will create or change before editing.
- Never print, request or commit API keys, tokens or passwords. Ask the user to enter secrets in the Render or Vercel dashboards themselves.
- Do not push to GitHub or deploy on the user's behalf without explicit confirmation.
- Report anything you could not verify (for example, if you could not run the frontend build).
